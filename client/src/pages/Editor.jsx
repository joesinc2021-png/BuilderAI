import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useRouter } from '../router.jsx';
import { api, streamSSE } from '../api.js';
import { Icon, Logo } from '../components/Icons.jsx';
import { Field, Modal, Spinner, StatusBadge, TypeBadge, useToast } from '../components/ui.jsx';
import CodeEditor from '../components/CodeEditor.jsx';

const DEVICES = [
  { id: 'desktop', label: 'Desktop preview', icon: 'monitor' },
  { id: 'tablet', label: 'Tablet preview', icon: 'tablet' },
  { id: 'mobile', label: 'Mobile preview', icon: 'phone' },
];

const EMPTY_SETTINGS = {
  name: '',
  designStyle: '',
  colors: '',
  devices: '',
  features: '',
  technology: '',
};

const SUGGESTIONS = [
  'Make the navigation smaller',
  'Add a login page',
  'Change the background to purple',
  'Make this work better on mobile',
];

const STYLE_OPTIONS = ['', 'Modern and minimal', 'Dark and futuristic', 'Bold and vibrant', 'Clean corporate', 'Playful and colourful'];
const DEVICE_OPTIONS = ['', 'Desktop and mobile (responsive)', 'Desktop first', 'Mobile first'];

function formatWhen(ts) {
  if (!ts) return '';
  try {
    return new Date(ts).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export default function Editor({ projectId }) {
  const { navigate } = useRouter();
  const toast = useToast();

  // ------------------------------------------------------------ project state
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [projectMeta, setProjectMeta] = useState(null);
  const [plan, setPlan] = useState(null);
  const [engine, setEngine] = useState(null);
  const [name, setName] = useState('');
  const [settings, setSettings] = useState(EMPTY_SETTINGS);

  // files + manual-edit history
  const [files, setFiles] = useState([]);
  const [savedFiles, setSavedFiles] = useState([]);
  const [activePath, setActivePath] = useState('');
  const [issues, setIssues] = useState({ errors: [], warnings: [], jsErrors: [] });
  const [previewIssues, setPreviewIssues] = useState([]);
  const [saving, setSaving] = useState(false);
  const filesRef = useRef([]);
  const savedRef = useRef([]);
  const histRef = useRef({ past: [], future: [], lastPush: 0 });
  const [histTick, setHistTick] = useState(0);

  // chat
  const [conversations, setConversations] = useState([]);
  const [activeConvId, setActiveConvId] = useState(null);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState(null);
  const abortRef = useRef(null);
  const chatListRef = useRef(null);

  // preview
  const [device, setDevice] = useState('desktop');
  const [nonce, setNonce] = useState(1);
  const [previewPath, setPreviewPath] = useState('index.html');

  // layout
  const [chatOpen, setChatOpen] = useState(true);
  const [codeOpen, setCodeOpen] = useState(true);
  const [chatWidth, setChatWidth] = useState(356);
  const [codeWidth, setCodeWidth] = useState(480);
  const [rightTab, setRightTab] = useState('code'); // 'code' | 'info'
  const [fileAction, setFileAction] = useState(null); // null | 'new' | 'rename'
  const [fileActionValue, setFileActionValue] = useState('');
  const [collapsedDirs, setCollapsedDirs] = useState(() => new Set());
  const [clearing, setClearing] = useState(false);

  // drawers / modals
  const [drawer, setDrawer] = useState(null); // null | 'settings' | 'versions'
  const [settingsDraft, setSettingsDraft] = useState(EMPTY_SETTINGS);
  const [savingSettings, setSavingSettings] = useState(false);
  const [versions, setVersions] = useState([]);
  const [restoring, setRestoring] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [publishResult, setPublishResult] = useState(null);
  const [pubOpen, setPubOpen] = useState(false);

  const resetHistory = useCallback(() => {
    histRef.current = { past: [], future: [], lastPush: 0 };
    setHistTick((t) => t + 1);
  }, []);

  const adoptServerFiles = useCallback(
    (nextFiles) => {
      const f = Array.isArray(nextFiles) ? nextFiles : [];
      filesRef.current = f;
      savedRef.current = f;
      setFiles(f);
      setSavedFiles(f);
      setActivePath((prev) => (f.some((x) => x.path === prev) ? prev : f[0]?.path || ''));
      resetHistory();
      setIssues({ errors: [], warnings: [], jsErrors: [] });
      setPreviewIssues([]);
      setPreviewPath('index.html');
      setNonce((n) => n + 1);
    },
    [resetHistory]
  );

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await api(`/api/projects/${projectId}`);
      const p = res.project || {};
      setProjectMeta(p);
      setPlan(p.plan || null);
      setEngine(res.engine || null);
      setName(p.name || '');
      setSettings({ ...EMPTY_SETTINGS, ...(p.settings || {}) });
      setVersions(p.versions || []);
      setConversations(p.conversations || []);
      setActiveConvId(p.conversations?.[0]?.id || null);
      adoptServerFiles(p.files || []);
      setBusy(false);
      setStage(null);
    } catch (err) {
      setLoadError(err?.status === 404 ? 'This project does not exist or you do not have access to it.' : err?.message || 'Could not load the project.');
    } finally {
      setLoading(false);
    }
  }, [projectId, adoptServerFiles]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    document.title = projectMeta?.name ? `${projectMeta.name} — BuilderAI editor` : 'Project editor — BuilderAI';
  }, [projectMeta?.name]);

  // ------------------------------------------------------------------ dirty
  const dirtyMap = useMemo(() => {
    const savedByPath = new Map(savedFiles.map((f) => [f.path, f.content]));
    const currentByPath = new Map(files.map((f) => [f.path, f.content]));
    const set = new Set();
    for (const f of files) {
      if (savedByPath.get(f.path) !== f.content) set.add(f.path);
    }
    // Deletions also count as unsaved changes until the server confirms them.
    for (const f of savedFiles) {
      if (!currentByPath.has(f.path)) set.add(f.path);
    }
    return set;
  }, [files, savedFiles]);
  const dirty = dirtyMap.size > 0;
  const activeFile = useMemo(() => files.find((f) => f.path === activePath) || null, [files, activePath]);

  useEffect(() => {
    if (!dirty) return undefined;
    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  // ----------------------------------------------------------- manual edits
  const editFile = (path, content) => {
    const prev = filesRef.current;
    const target = prev.find((f) => f.path === path);
    if (!target || target.content === content) return;
    const h = histRef.current;
    const now = Date.now();
    if (now - h.lastPush > 800) {
      h.past.push(prev);
      if (h.past.length > 80) h.past.shift();
      h.future = [];
      h.lastPush = now;
    }
    const next = prev.map((f) => (f.path === path ? { ...f, content } : f));
    filesRef.current = next;
    setFiles(next);
    setHistTick((t) => t + 1);
  };

  const revertFile = () => {
    if (!activeFile) return;
    const saved = savedRef.current.find((f) => f.path === activeFile.path);
    if (!saved || saved.content === activeFile.content) return;
    editFile(activeFile.path, saved.content);
  };

  const applyFilesChange = (next) => {
    const h = histRef.current;
    h.past.push(filesRef.current);
    if (h.past.length > 80) h.past.shift();
    h.future = [];
    h.lastPush = 0;
    filesRef.current = next;
    setFiles(next);
    setHistTick((t) => t + 1);
  };

  const cleanFilePath = (raw) => String(raw || '').trim().replace(/^\.\//, '');
  const isValidFilePath = (p) => p.length > 0 && p.length <= 160 && /^[A-Za-z0-9._-]+(\/[A-Za-z0-9._-]+)*$/.test(p) && !p.includes('..');

  const starterFor = (path) => {
    const ext = path.split('.').pop()?.toLowerCase();
    if (ext === 'html' || ext === 'htm') {
      return '<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n  <title>New page</title>\n</head>\n<body>\n\n</body>\n</html>\n';
    }
    if (ext === 'css') return '/* New stylesheet */\n';
    if (ext === 'js' || ext === 'mjs') return '// New script\n';
    if (ext === 'json' || ext === 'webmanifest') return '{}\n';
    return 'New file\n';
  };

  const createFile = (rawPath) => {
    const path = cleanFilePath(rawPath);
    if (!isValidFilePath(path)) {
      toast('Use a file name like about.html or assets/app.js (letters, numbers, ., _ and - only).', 'err');
      return;
    }
    if (filesRef.current.some((f) => f.path === path)) {
      toast('A file with that name already exists.', 'err');
      return;
    }
    if (filesRef.current.length >= 24) {
      toast('Projects can hold at most 24 files.', 'err');
      return;
    }
    const next = [...filesRef.current, { path, content: starterFor(path) }].sort((a, b) => a.path.localeCompare(b.path));
    applyFilesChange(next);
    setActivePath(path);
    setFileAction(null);
    setFileActionValue('');
    toast('File created. Save changes to keep it.', 'ok');
  };

  const startRename = (path) => {
    setFileAction('rename');
    setFileActionValue(path);
  };

  const renameFile = (oldPath, rawPath) => {
    const path = cleanFilePath(rawPath);
    if (!isValidFilePath(path)) {
      toast('Use a valid file path like about.html or assets/app.js.', 'err');
      return;
    }
    if (path === oldPath) {
      setFileAction(null);
      return;
    }
    if (filesRef.current.some((f) => f.path === path)) {
      toast('A file with that name already exists.', 'err');
      return;
    }
    const next = filesRef.current
      .map((f) => (f.path === oldPath ? { ...f, path } : f))
      .sort((a, b) => a.path.localeCompare(b.path));
    applyFilesChange(next);
    if (activePath === oldPath) setActivePath(path);
    setFileAction(null);
    setFileActionValue('');
    toast('File renamed. Save changes to keep it, and update any links that pointed to the old name.', 'ok');
  };

  const deleteFile = (path) => {
    if (filesRef.current.length <= 1) {
      toast('A project needs at least one file.', 'err');
      return;
    }
    const next = filesRef.current.filter((f) => f.path !== path);
    applyFilesChange(next);
    if (activePath === path) setActivePath(next[0]?.path || '');
    setFileAction(null);
    setFileActionValue('');
    toast('File deleted. Save changes to keep it, or restore an earlier version later.', 'ok');
  };

  const fileTree = useMemo(() => {
    const root = { dirs: new Map(), files: [] };
    for (const f of files) {
      const parts = f.path.split('/');
      const leaf = parts.pop();
      let node = root;
      let dirPath = '';
      for (const part of parts) {
        dirPath = dirPath ? `${dirPath}/${part}` : part;
        if (!node.dirs.has(part)) node.dirs.set(part, { name: part, path: dirPath, dirs: new Map(), files: [] });
        node = node.dirs.get(part);
      }
      node.files.push({ ...f, leaf });
    }
    const rows = [];
    const walk = (node, depth) => {
      const dirs = [...node.dirs.values()].sort((a, b) => a.name.localeCompare(b.name));
      for (const dir of dirs) {
        const collapsed = collapsedDirs.has(dir.path);
        rows.push({ type: 'dir', path: dir.path, name: dir.name, depth, collapsed, count: countFiles(dir) });
        if (!collapsed) walk(dir, depth + 1);
      }
      for (const f of [...node.files].sort((a, b) => a.leaf.localeCompare(b.leaf))) {
        rows.push({ type: 'file', ...f, depth });
      }
    };
    const countFiles = (dir) => {
      let total = dir.files.length;
      for (const child of dir.dirs.values()) total += countFiles(child);
      return total;
    };
    walk(root, 0);
    return rows;
  }, [files, collapsedDirs]);

  const toggleDir = (dirPath) => {
    setCollapsedDirs((prev) => {
      const next = new Set(prev);
      if (next.has(dirPath)) next.delete(dirPath);
      else next.add(dirPath);
      return next;
    });
  };

  const undo = () => {
    const h = histRef.current;
    if (!h.past.length) return;
    const prev = h.past.pop();
    h.future.push(filesRef.current);
    h.lastPush = 0;
    filesRef.current = prev;
    setFiles(prev);
    setHistTick((t) => t + 1);
  };

  const redo = () => {
    const h = histRef.current;
    if (!h.future.length) return;
    const next = h.future.pop();
    h.past.push(filesRef.current);
    h.lastPush = 0;
    filesRef.current = next;
    setFiles(next);
    setHistTick((t) => t + 1);
  };

  const canUndo = histRef.current.past.length > 0;
  const canRedo = histRef.current.future.length > 0;
  void histTick; // re-render marker for history button states

  const saveFiles = async ({ silent = false } = {}) => {
    if (saving) return false;
    try {
      setSaving(true);
      const payload = filesRef.current.map((f) => ({ path: f.path, content: f.content }));
      const res = await api(`/api/projects/${projectId}/files`, { method: 'PUT', body: { files: payload } });
      const kept = res.files || payload;
      filesRef.current = kept;
      savedRef.current = kept;
      setFiles(kept);
      setSavedFiles(kept);
      setActivePath((prev) => (kept.some((x) => x.path === prev) ? prev : kept[0]?.path || ''));
      resetHistory();
      setIssues({ errors: res.errors || [], warnings: res.warnings || [], jsErrors: res.jsErrors || [] });
      setVersions(res.versions || []);
      if (res.project) setProjectMeta((prev) => ({ ...prev, ...res.project }));
      setPreviewIssues([]);
      setNonce((n) => n + 1);
      if (!silent) toast('Changes saved.', 'ok');
      return true;
    } catch (err) {
      if (!silent) toast(err?.message || 'Could not save changes.', 'err');
      setIssues((prev) => ({
        errors: [...(prev.errors || []), err?.message || 'Save failed.'].slice(-6),
        warnings: prev.warnings || [],
        jsErrors: prev.jsErrors || [],
      }));
      setRightTab('code');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const saveFilesRef = useRef(saveFiles);
  saveFilesRef.current = saveFiles;

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (dirtyMap.size > 0) saveFilesRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dirtyMap]);

  // ------------------------------------------------------------------- chat
  const activeConv = useMemo(
    () => conversations.find((c) => c.id === activeConvId) || conversations[0] || null,
    [conversations, activeConvId]
  );
  const messages = activeConv?.messages || [];
  const fallbackEngineLabel = engine?.label || 'BuilderAI';

  useEffect(() => {
    const el = chatListRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length, busy, activeConv?.id]);

  const appendMessage = (convId, msg) => {
    setConversations((prev) => {
      const key = convId || 'pending';
      const idx = prev.findIndex((c) => c.id === key);
      if (idx === -1) {
        return [{ id: key, title: 'Conversation', messages: [msg] }, ...prev];
      }
      const copy = prev.slice();
      copy[idx] = { ...copy[idx], messages: [...copy[idx].messages, msg] };
      return copy;
    });
  };

  const refreshFromServer = async (targetConvId) => {
    try {
      const fresh = await api(`/api/projects/${projectId}`);
      const p = fresh.project || {};
      setConversations(p.conversations || []);
      if (targetConvId) setActiveConvId(targetConvId);
      setVersions(p.versions || []);
      setPlan(p.plan || null);
      setProjectMeta((prev) => ({ ...prev, ...p }));
      const freshFiles = p.files || [];
      if (JSON.stringify(freshFiles) !== JSON.stringify(savedRef.current)) {
        adoptServerFiles(freshFiles);
      }
    } catch {
      /* keep local state if the refresh fails */
    }
  };

  const send = async (overrideText) => {
    const fromRetry = typeof overrideText === 'string';
    const text = (fromRetry ? overrideText : draft).trim();
    if (busy || !text) return;
    if (text.length < 3) {
      toast('Describe the change you want to make.', 'err');
      return;
    }
    if (dirty && !(await saveFiles({ silent: true }))) return;

    if (!fromRetry) setDraft('');
    setBusy(true);
    setStage({ label: 'Understanding your request…' });
    const convKey = activeConv?.id || activeConvId || 'pending';
    appendMessage(convKey, { id: `local-${Date.now()}`, role: 'user', kind: 'edit', content: text, at: Date.now() });

    const ctrl = new AbortController();
    abortRef.current = ctrl;
    let result = null;
    let thrown = null;
    try {
      await streamSSE(`/api/projects/${projectId}/chat`, {
        body: { message: text, conversationId: activeConvId || undefined },
        signal: ctrl.signal,
        onEvent: (ev) => {
          if (ev.type === 'progress') setStage({ label: ev.label || 'Working on your changes…' });
          else if (ev.type === 'done' || ev.type === 'error') result = ev;
        },
      });
    } catch (err) {
      thrown = err;
    }

    abortRef.current = null;
    if (result?.type === 'done') {
      if (result.project) setProjectMeta((prev) => ({ ...prev, ...result.project }));
      if (result.versions) setVersions(result.versions);
      adoptServerFiles(result.files || []);
      // Show the server's authoritative messages for this conversation.
      if (result.message) {
        setConversations((prev) => {
          const key = result.conversationId || convKey;
          const idx = prev.findIndex((c) => c.id === key);
          if (idx === -1) return [{ id: key, title: 'Conversation', messages: [result.message] }, ...prev];
          const copy = prev.slice();
          copy[idx] = { ...copy[idx], messages: [...copy[idx].messages, result.message] };
          return copy;
        });
      }
      if (result.conversationId) setActiveConvId(result.conversationId);
      await refreshFromServer(result.conversationId || convKey);
    } else if (result?.type === 'error') {
      if (result.message) appendMessage(result.conversationId || convKey, result.message);
      await refreshFromServer(result.conversationId || convKey);
      toast(result.error || 'The change could not be applied.', 'err');
    } else if (thrown && thrown.name === 'AbortError') {
      toast('Request cancelled.', 'info');
      await refreshFromServer(activeConvId || convKey);
    } else {
      appendMessage(convKey, {
        id: `local-err-${Date.now()}`,
        role: 'assistant',
        kind: 'error',
        error: true,
        engineLabel: fallbackEngineLabel,
        content: thrown?.message || 'The request could not be sent. Check your connection and try again.',
        details: thrown?.details || [],
      });
      if (thrown?.message) toast(thrown.message, 'err');
    }
    setBusy(false);
    setStage(null);
  };

  const retryAt = (index) => {
    if (busy) return;
    const list = activeConv?.messages || [];
    for (let i = index - 1; i >= 0; i--) {
      if (list[i]?.role === 'user' && list[i].content) {
        send(list[i].content);
        return;
      }
    }
    toast('Could not find the prompt to retry.', 'err');
  };

  const clearConversation = async () => {
    if (busy || clearing || !activeConv) return;
    if (!window.confirm('Clear all messages in this conversation? Your project files will stay unchanged.')) return;
    setClearing(true);
    try {
      const res = await api(`/api/projects/${projectId}/conversations/clear`, {
        method: 'POST',
        body: { conversationId: activeConv.id },
      });
      if (Array.isArray(res.conversations)) setConversations(res.conversations);
      setActiveConvId(res.conversation?.id || activeConv.id);
      toast('Conversation cleared. Your project files were not changed.', 'ok');
    } catch (err) {
      toast(err?.message || 'Could not clear the conversation.', 'err');
    } finally {
      setClearing(false);
    }
  };

  const stop = () => {
    abortRef.current?.abort();
  };

  const newConversation = async () => {
    if (busy) return;
    try {
      const res = await api(`/api/projects/${projectId}/conversations`, { method: 'POST', body: { title: 'New conversation' } });
      if (Array.isArray(res.conversations) && res.conversations[0] && Array.isArray(res.conversations[0].messages)) {
        setConversations(res.conversations);
        setActiveConvId(res.conversation.id);
      } else {
        const fresh = await api(`/api/projects/${projectId}`);
        setConversations(fresh.project.conversations || []);
        setActiveConvId(res.conversation.id);
      }
    } catch (err) {
      toast(err?.message || 'Could not start a new conversation.', 'err');
    }
  };

  // ----------------------------------------------------------------- preview
  const previewBase = projectMeta?.previewUrl ? projectMeta.previewUrl.replace(/index\.html(?:\?.*)?$/, '') : '';
  const rawPreviewSrc = previewBase ? `${previewBase}${previewPath}${previewPath.includes('?') ? '&' : '?'}v=${nonce}` : '';
  const previewFrameBase = previewBase ? previewBase.replace(/\/preview\//, '/preview-frame/') : '';
  const previewSrc = previewFrameBase ? `${previewFrameBase}${previewPath}${previewPath.includes('?') ? '&' : '?'}v=${nonce}` : '';

  useEffect(() => {
    const onMessage = (ev) => {
      const d = ev?.data;
      if (!d || typeof d !== 'object' || d.source !== 'builderai-preview') return;
      if (d.type === 'navigate') {
        const raw = String(d.message || '');
        const clean = raw.split('#')[0].replace(/^\/+/, '');
        if (!clean || clean.length > 240 || clean.includes('..') || clean.includes('\\') || /^[a-z][a-z0-9+.-]*:/i.test(clean)) return;
        setPreviewIssues([]);
        setPreviewPath(clean);
        setNonce((n) => n + 1);
        return;
      }
      if (d.type === 'runtime-error' || d.type === 'console-error' || d.type === 'unhandled-rejection') {
        const text = String(d.message || 'Preview error').slice(0, 240);
        setPreviewIssues((list) => {
          if (list.some((x) => x.message === text)) return list;
          return [...list.slice(-7), { message: text, lineno: d.lineno }];
        });
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const reloadPreview = () => {
    setPreviewIssues([]);
    setPreviewPath('index.html');
    setNonce((n) => n + 1);
  };

  const openPreviewTab = () => {
    if (!rawPreviewSrc) return;
    window.open(rawPreviewSrc, '_blank', 'noopener,noreferrer');
  };

  // ------------------------------------------------------------ issue list
  const issueItems = useMemo(() => {
    const out = [];
    for (const e of issues.errors || []) {
      const text = typeof e === 'string' ? e : e?.message || JSON.stringify(e);
      out.push({ text, path: typeof e === 'object' ? e?.path : undefined, kind: 'error' });
    }
    for (const e of issues.jsErrors || []) {
      out.push({ text: `${e.path ? `${e.path}: ` : ''}${e.message}`, path: e.path, kind: 'error' });
    }
    for (const p of previewIssues) {
      out.push({ text: `Preview: ${p.message}${p.lineno ? ` (line ${p.lineno})` : ''}`, kind: 'error' });
    }
    for (const w of issues.warnings || []) {
      const text = typeof w === 'string' ? w : w?.message || JSON.stringify(w);
      out.push({ text, path: typeof w === 'object' ? w?.path : undefined, kind: 'warn' });
    }
    return out.slice(0, 12);
  }, [issues, previewIssues]);

  const openFile = (path) => {
    if (!path) return;
    if (!filesRef.current.some((f) => f.path === path)) {
      toast('That file is no longer part of this project.', 'info');
      return;
    }
    setActivePath(path);
    setRightTab('code');
    setCodeOpen(true);
  };

  // -------------------------------------------------------------- toolbar ops
  const nameRef = useRef('');
  nameRef.current = name;
  const saveName = async () => {
    const clean = name.trim();
    if (!clean) {
      setName(projectMeta?.name || '');
      return;
    }
    if (clean === projectMeta?.name) {
      setName(clean);
      return;
    }
    try {
      const res = await api(`/api/projects/${projectId}`, { method: 'PATCH', body: { name: clean } });
      setProjectMeta((prev) => ({ ...prev, ...res.project }));
      setName(res.project?.name || clean);
    } catch (err) {
      toast(err?.message || 'Could not rename the project.', 'err');
      setName(projectMeta?.name || '');
    }
  };

  const openSettings = () => {
    setSettingsDraft({ ...EMPTY_SETTINGS, ...settings });
    setDrawer('settings');
  };

  const saveSettings = async () => {
    if (savingSettings) return;
    setSavingSettings(true);
    try {
      const res = await api(`/api/projects/${projectId}`, { method: 'PATCH', body: { settings: settingsDraft } });
      setSettings({ ...EMPTY_SETTINGS, ...settingsDraft });
      setProjectMeta((prev) => ({ ...prev, ...res.project }));
      setDrawer(null);
      toast('Project settings saved.', 'ok');
    } catch (err) {
      toast(err?.message || 'Could not save settings.', 'err');
    } finally {
      setSavingSettings(false);
    }
  };

  const restoreVersion = async (version) => {
    if (restoring) return;
    if (dirty && !window.confirm('Restoring this version will replace your unsaved changes. Continue?')) return;
    setRestoring(version.id);
    try {
      const res = await api(`/api/projects/${projectId}/versions/${version.id}/restore`, { method: 'POST', body: {} });
      adoptServerFiles(res.files || []);
      setVersions(res.versions || []);
      if (res.project) setProjectMeta((prev) => ({ ...prev, ...res.project }));
      toast(`Restored version ${version.n}.`, 'ok');
    } catch (err) {
      toast(err?.message || 'Could not restore that version.', 'err');
    } finally {
      setRestoring('');
    }
  };

  const publish = async () => {
    if (publishing) return;
    if (dirty) {
      const ok = await saveFiles({ silent: true });
      if (!ok) return;
    }
    setPublishing(true);
    try {
      const res = await api(`/api/projects/${projectId}/publish`, { method: 'POST', body: {} });
      if (res.project) setProjectMeta((prev) => ({ ...prev, ...res.project }));
      const url = res.url || res.project?.publicUrl || '';
      setPublishResult({ url, fullUrl: /^https?:/i.test(url) ? url : `${window.location.origin}${url}` });
      setPubOpen(true);
    } catch (err) {
      if (Array.isArray(err?.details) && err.details.length) {
        setIssues((prev) => ({ ...prev, errors: err.details }));
      }
      setRightTab('code');
      setCodeOpen(true);
      toast(err?.message || 'The project could not be published.', 'err');
    } finally {
      setPublishing(false);
    }
  };

  const unpublish = async () => {
    try {
      const res = await api(`/api/projects/${projectId}/unpublish`, { method: 'POST', body: {} });
      if (res.project) setProjectMeta((prev) => ({ ...prev, ...res.project }));
      setPubOpen(false);
      setPublishResult(null);
      toast('Project unpublished. Its public link no longer works.', 'ok');
    } catch (err) {
      toast(err?.message || 'Could not unpublish the project.', 'err');
    }
  };

  const copyLink = async () => {
    const url = publishResult?.fullUrl || '';
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      toast('Link copied to your clipboard.', 'ok');
    } catch {
      toast('Could not copy automatically — select the link and copy it.', 'err');
    }
  };

  // ---------------------------------------------------------------- resizing
  const startResize = (which) => (e) => {
    e.preventDefault();
    const startX = e.clientX;
    const startChat = chatWidth;
    const startCode = codeWidth;
    const maxChat = Math.min(560, window.innerWidth * 0.42);
    const maxCode = Math.min(760, window.innerWidth * 0.56);
    const move = (ev) => {
      if (which === 'chat') setChatWidth(Math.round(Math.max(260, Math.min(maxChat, startChat + (ev.clientX - startX)))));
      else setCodeWidth(Math.round(Math.max(300, Math.min(maxCode, startCode - (ev.clientX - startX)))));
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  // ------------------------------------------------------------------ render
  if (loading) {
    return (
      <div className="loading-page" style={{ flexDirection: 'column', gap: 12 }}>
        <Spinner size={22} />
        <span>Opening your project…</span>
      </div>
    );
  }

  if (loadError || !projectMeta) {
    return (
      <div className="loading-page" style={{ flexDirection: 'column', gap: 14, padding: 24, textAlign: 'center' }}>
        <Icon name="alert" size={26} />
        <strong style={{ color: '#f7f8ff' }}>{loadError || 'Project not found.'}</strong>
        <div className="row">
          <Link className="btn btn-primary btn-sm" to="/projects">
            Back to My Projects
          </Link>
          <button type="button" className="btn btn-sm" onClick={load}>
            Try again
          </button>
        </div>
      </div>
    );
  }

  const published = projectMeta.status === 'published' || Boolean(projectMeta.publicUrl);
  const summaryPieces = [
    ['Type', <TypeBadge key="t" type={projectMeta.type} />],
    ['Status', <StatusBadge key="s" project={projectMeta} />],
    ['Engine', engine?.label || projectMeta.engine?.label || 'Starter engine'],
  ];

  return (
    <div className="editor">
      {/* ---------------------------------------------------------- toolbar */}
      <div className="editor-bar">
        <Link to="/dashboard" className="btn btn-ghost btn-sm" aria-label="Back to dashboard" title="Back to dashboard" style={{ paddingInline: 8 }}>
          <Logo size={28} />
        </Link>
        <input
          className="editor-name"
          aria-label="Project name"
          value={name}
          maxLength={60}
          onChange={(e) => setName(e.target.value)}
          onBlur={saveName}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur();
            if (e.key === 'Escape') {
              setName(projectMeta.name || '');
              e.currentTarget.blur();
            }
          }}
        />
        <span className="row" style={{ gap: 6, fontSize: 12.5, color: 'var(--muted)', whiteSpace: 'nowrap' }} aria-live="polite">
          <span style={{ width: 7, height: 7, borderRadius: '50%', background: saving ? '#4b9dff' : dirty ? '#f4c95d' : '#2fd18b', flex: 'none' }} />
          {saving ? 'Saving…' : dirty ? 'Unsaved changes' : 'All changes saved'}
        </span>

        <div style={{ flex: 1, minWidth: 6 }} />

        {!chatOpen && (
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => setChatOpen(true)} title="Show AI chat" aria-label="Show AI chat">
            <Icon name="chat" size={15} />
          </button>
        )}
        {!codeOpen && (
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => setCodeOpen(true)} title="Show code" aria-label="Show code">
            <Icon name="code" size={15} />
          </button>
        )}
        <button type="button" className="btn btn-sm btn-ghost" onClick={undo} disabled={!canUndo} title="Undo code edit" aria-label="Undo code edit">
          <Icon name="undo" size={15} />
        </button>
        <button type="button" className="btn btn-sm btn-ghost" onClick={redo} disabled={!canRedo} title="Redo code edit" aria-label="Redo code edit">
          <Icon name="redo" size={15} />
        </button>
        <button type="button" className="btn btn-sm" onClick={reloadPreview} title="Refresh preview" aria-label="Refresh preview">
          <Icon name="refresh" size={15} />
          <span className="hide-sm">Preview</span>
        </button>
        <button type="button" className="btn btn-sm" onClick={() => setDrawer('versions')} title="Version history" aria-label="Version history">
          <Icon name="history" size={15} />
          <span className="hide-sm">Versions</span>
        </button>
        <button type="button" className="btn btn-sm btn-primary" onClick={publish} disabled={publishing} title={published ? 'Update published site' : 'Publish project'} aria-label="Publish project">
          {publishing ? <span className="spinner" style={{ borderTopColor: '#fff' }} /> : <Icon name="rocket" size={15} />}
          <span>{published ? 'Update' : 'Publish'}</span>
        </button>
        <button type="button" className="btn btn-sm" onClick={openSettings} title="Project settings" aria-label="Project settings">
          <Icon name="settings" size={15} />
        </button>
      </div>

      {/* ------------------------------------------------------------- body */}
      <div className="editor-body">
        {/* left: AI conversation */}
        {chatOpen && (
          <>
            <aside className="pane pane-chat" style={{ width: chatWidth }} aria-label="AI conversation">
              <div className="pane-head">
                <Icon name="chat" size={15} />
                <span>AI conversation</span>
                <div style={{ flex: 1 }} />
                {conversations.length > 1 && (
                  <select
                    className="input"
                    aria-label="Switch conversation"
                    value={activeConv?.id || ''}
                    onChange={(e) => setActiveConvId(e.target.value)}
                    style={{ width: 104, padding: '4px 8px', fontSize: 12, height: 28 }}
                  >
                    {conversations.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title || 'Conversation'}
                      </option>
                    ))}
                  </select>
                )}
                {activeConv && messages.length > 0 && (
                  <button
                    type="button"
                    className="btn btn-sm btn-ghost"
                    onClick={clearConversation}
                    disabled={busy || clearing}
                    title="Clear conversation messages"
                    aria-label="Clear conversation"
                    style={{ paddingInline: 6, fontSize: 12 }}
                  >
                    {clearing ? 'Clearing…' : 'Clear'}
                  </button>
                )}
                <button type="button" className="btn btn-sm btn-ghost" onClick={newConversation} disabled={busy} title="New conversation" aria-label="New conversation">
                  <Icon name="plus" size={15} />
                </button>
                <button type="button" className="btn btn-sm btn-ghost" onClick={() => setChatOpen(false)} title="Hide chat" aria-label="Hide chat">
                  <Icon name="x" size={14} />
                </button>
              </div>

              <div className="pane-scroll" ref={chatListRef}>
                <div className="chat-list">
                  {messages.length === 0 && !busy && (
                    <div style={{ padding: '6px 2px' }}>
                      <strong style={{ display: 'block', marginBottom: 6 }}>What should we change?</strong>
                      <p className="muted" style={{ fontSize: 13.5, marginTop: 0 }}>
                        Tell BuilderAI what to add, remove or restyle. It only touches the files it needs to.
                      </p>
                      <div className="row wrap" style={{ gap: 6, marginTop: 10 }}>
                        {SUGGESTIONS.map((s) => (
                          <button key={s} type="button" className="btn btn-sm" onClick={() => setDraft(s)} disabled={busy}>
                            {s}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {messages.map((m, i) => (
                    <div key={m.id || `${m.role}-${i}`} className={`msg ${m.role === 'user' ? 'msg-user' : m.error ? 'msg-error' : 'msg-assistant'}`}>
                      <div className="msg-meta">
                        <span>{m.role === 'user' ? 'You' : m.engineLabel || fallbackEngineLabel}</span>
                        {m.at && <span style={{ marginLeft: 'auto' }}>{formatWhen(m.at)}</span>}
                      </div>
                      <pre>{m.content}</pre>
                      {Array.isArray(m.details) && m.details.length > 0 && (
                        <ul style={{ margin: '8px 0 0', paddingLeft: 18, fontSize: 13 }}>
                          {m.details.slice(0, 6).map((d, j) => (
                            <li key={j}>{typeof d === 'string' ? d : d?.message || JSON.stringify(d)}</li>
                          ))}
                        </ul>
                      )}
                      {m.error && (
                        <div className="row wrap" style={{ gap: 6, marginTop: 9 }}>
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={() => retryAt(i)}
                            disabled={busy}
                            title="Retry this request"
                            aria-label="Retry failed request"
                          >
                            <Icon name="refresh" size={13} /> Retry
                          </button>
                        </div>
                      )}
                      {Array.isArray(m.changed) && m.changed.length > 0 && (
                        <ul className="changed-list" aria-label="Changed files">
                          {m.changed.map((p) => (
                            <li key={p}>
                              <button
                                type="button"
                                onClick={() => openFile(p)}
                                style={{ background: 'none', border: 0, color: 'inherit', font: 'inherit', padding: 0, cursor: 'pointer' }}
                                title={`Open ${p}`}
                              >
                                {p}
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}

                  {busy && (
                    <div className="msg msg-assistant" aria-live="polite">
                      <div className="msg-meta">
                        <span>{fallbackEngineLabel}</span>
                      </div>
                      <div className="row" style={{ gap: 9 }}>
                        <span className="typing" aria-hidden="true">
                          <i />
                          <i />
                          <i />
                        </span>
                        <span style={{ fontSize: 13, color: 'var(--muted)' }}>{stage?.label || 'Working on your changes…'}</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="chat-composer">
                <textarea
                  className="textarea chat-input"
                  aria-label="Message BuilderAI"
                  placeholder="Describe what to change… e.g. “Add a login page”"
                  maxLength={2000}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      send();
                    }
                  }}
                />
                <div className="row-between">
                  <span className="field-hint">Enter to send · Shift+Enter for a new line</span>
                  {busy ? (
                    <button type="button" className="btn btn-sm" onClick={stop}>
                      Stop
                    </button>
                  ) : (
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => send()} disabled={!draft.trim()}>
                      <Icon name="send" size={14} /> Send
                    </button>
                  )}
                </div>
              </div>
            </aside>
            <div
              className="resizer"
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize chat panel"
              style={{ touchAction: 'none' }}
              onPointerDown={startResize('chat')}
            />
          </>
        )}

        {/* center: live preview */}
        <section className="pane pane-center" aria-label="Live preview">
          <div className="pane-head">
            <Icon name="eye" size={15} />
            <span>Live preview</span>
            <div style={{ flex: 1 }} />
            <div className="row" style={{ gap: 2 }} role="group" aria-label="Preview size">
              {DEVICES.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  className="btn btn-sm btn-ghost"
                  aria-pressed={device === d.id}
                  aria-label={d.label}
                  title={d.label}
                  style={device === d.id ? { color: '#fff', background: 'rgba(129,87,255,0.18)' } : undefined}
                  onClick={() => setDevice(d.id)}
                >
                  <Icon name={d.icon} size={15} />
                </button>
              ))}
            </div>
            <button type="button" className="btn btn-sm btn-ghost" onClick={reloadPreview} title="Refresh preview" aria-label="Refresh preview">
              <Icon name="refresh" size={15} />
            </button>
            <button type="button" className="btn btn-sm btn-ghost" onClick={openPreviewTab} title="Open preview in a new tab" aria-label="Open preview in a new tab" disabled={!previewSrc}>
              <Icon name="external" size={15} />
            </button>
          </div>

          {previewIssues.length > 0 && (
            <div className="preview-issues" role="alert" aria-label="Preview errors">
              <div className="row-between" style={{ gap: 8 }}>
                <strong>Preview reported {previewIssues.length} error{previewIssues.length === 1 ? '' : 's'}</strong>
                <div className="row" style={{ gap: 4 }}>
                  <button type="button" className="btn btn-sm btn-ghost" onClick={reloadPreview} style={{ paddingInline: 7 }}>
                    Reload
                  </button>
                  <button type="button" className="btn btn-sm btn-ghost" onClick={() => setPreviewIssues([])} style={{ paddingInline: 7 }}>
                    Dismiss
                  </button>
                </div>
              </div>
              <ul>
                {previewIssues.slice(-4).map((p, idx) => (
                  <li key={idx}>
                    {p.message}
                    {p.lineno ? ` (line ${p.lineno})` : ''}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="preview-stage" style={device === 'desktop' ? { alignItems: 'stretch' } : undefined}>
            {previewSrc ? (
              <div className={`device-frame device-${device}`}>
                <iframe
                  key={`${nonce}-${previewPath}`}
                  src={previewSrc}
                  title="Generated application preview"
                  sandbox="allow-scripts allow-same-origin allow-forms allow-modals allow-popups allow-downloads allow-pointer-lock"
                />
              </div>
            ) : (
              <div className="muted" style={{ padding: 28 }}>Preparing your preview…</div>
            )}
          </div>
        </section>

        {/* right: files, code editor, component info */}
        {codeOpen && (
          <>
            <div
              className="resizer"
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize code panel"
              style={{ touchAction: 'none' }}
              onPointerDown={startResize('code')}
            />
            <aside className="pane pane-code" style={{ width: codeWidth }} aria-label="Project files and code">
              <div className="pane-head">
                <Icon name={rightTab === 'code' ? 'code' : 'book'} size={15} />
                <span>{rightTab === 'code' ? 'Files & code' : 'Project information'}</span>
                <div style={{ flex: 1 }} />
                <button
                  type="button"
                  className="btn btn-sm btn-ghost"
                  onClick={() => setRightTab((t) => (t === 'code' ? 'info' : 'code'))}
                  title={rightTab === 'code' ? 'Show project information' : 'Show files and code'}
                  aria-label={rightTab === 'code' ? 'Show project information' : 'Show files and code'}
                >
                  <Icon name={rightTab === 'code' ? 'book' : 'code'} size={15} />
                </button>
                <button type="button" className="btn btn-sm btn-ghost" onClick={() => setCodeOpen(false)} title="Hide code panel" aria-label="Hide code panel">
                  <Icon name="x" size={14} />
                </button>
              </div>

              {rightTab === 'code' ? (
                <>
                  <div className="file-tree-toolbar">
                    <span className="file-tree-label">Project files</span>
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      onClick={() => { setFileAction('new'); setFileActionValue(''); }}
                      title="Create a new file"
                    >
                      <Icon name="plus" size={14} /> New file
                    </button>
                  </div>
                  {fileAction && (
                    <form
                      className="file-action-row"
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (fileAction === 'new') createFile(fileActionValue);
                        else renameFile(activePath, fileActionValue);
                      }}
                    >
                      <input
                        autoFocus
                        value={fileActionValue}
                        onChange={(e) => setFileActionValue(e.target.value)}
                        placeholder={fileAction === 'new' ? 'e.g. about.html or assets/app.js' : 'New file path'}
                        aria-label={fileAction === 'new' ? 'New file path' : 'Rename file to'}
                      />
                      <button type="submit" className="btn btn-sm btn-primary">{fileAction === 'new' ? 'Create' : 'Rename'}</button>
                      <button type="button" className="btn btn-sm btn-ghost" onClick={() => { setFileAction(null); setFileActionValue(''); }}>Cancel</button>
                    </form>
                  )}
                  <div className="file-tree" role="tree" aria-label="Project files">
                    {fileTree.map((row) => {
                      if (row.type === 'dir') {
                        return (
                          <button
                            key={`dir:${row.path}`}
                            type="button"
                            className="file-folder"
                            style={{ paddingLeft: 8 + row.depth * 14 }}
                            onClick={() => toggleDir(row.path)}
                            aria-expanded={!row.collapsed}
                            title={`${row.collapsed ? 'Expand' : 'Collapse'} ${row.path}/`}
                          >
                            <span aria-hidden="true" style={{ width: 10 }}>{row.collapsed ? '▸' : '▾'}</span>
                            <span className="file-leaf">{row.name}/</span>
                            <span style={{ marginLeft: 'auto', opacity: 0.65 }}>{row.count}</span>
                          </button>
                        );
                      }
                      const f = row;
                      return (
                        <div key={f.path} className={`file-row ${f.path === activePath ? 'active' : ''}`} style={{ marginLeft: row.depth * 14 }}>
                          <button
                            type="button"
                            role="treeitem"
                            aria-selected={f.path === activePath}
                            className="file-link"
                            onClick={() => openFile(f.path)}
                            title={f.path}
                          >
                            <Icon name="code" size={13} />
                            <span className="file-leaf">{f.leaf}</span>
                            {dirtyMap.has(f.path) && <span className="dot" title="Unsaved changes" />}
                          </button>
                          {f.path === activePath && (
                            <span className="file-row-actions">
                              <button type="button" className="file-mini" onClick={() => startRename(f.path)} title="Rename file">Rename</button>
                              <button type="button" className="file-mini file-mini-danger" onClick={() => deleteFile(f.path)} title="Delete file">Delete</button>
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div className="code-editor">
                    {activeFile ? (
                      <CodeEditor
                        key={activeFile.path}
                        value={activeFile.content}
                        path={activeFile.path}
                        onChange={(v) => editFile(activeFile.path, v)}
                      />
                    ) : (
                      <div className="muted" style={{ padding: 18, fontSize: 13.5 }}>
                        This project has no editable files yet.
                      </div>
                    )}
                  </div>

                  {issueItems.length > 0 && (
                    <ul className="issue-list" aria-label="Project issues">
                      {issueItems.map((it, i) => (
                        <li
                          key={i}
                          style={{
                            cursor: it.path ? 'pointer' : 'default',
                            color: it.kind === 'warn' ? '#f4d38a' : undefined,
                            listStyle: 'none',
                          }}
                          onClick={() => it.path && openFile(it.path)}
                        >
                          {it.kind === 'warn' ? 'Warning: ' : 'Error: '}
                          {it.text}
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="code-actions">
                    <button type="button" className="btn btn-sm btn-primary" onClick={() => saveFiles()} disabled={!dirty || saving}>
                      <Icon name="save" size={15} /> {saving ? 'Saving…' : 'Save changes'}
                    </button>
                    <button type="button" className="btn btn-sm" onClick={revertFile} disabled={!activeFile || !dirtyMap.has(activeFile.path)}>
                      Revert file
                    </button>
                    <div style={{ flex: 1 }} />
                    <span className="preview-note">{activeFile ? activeFile.path : ''}</span>
                  </div>
                </>
              ) : (
                <div className="pane-scroll" style={{ padding: 16 }}>
                  <div className="kv" style={{ marginBottom: 16 }}>
                    {summaryPieces.map(([k, v]) => (
                      <React.Fragment key={k}>
                        <dt>{k}</dt>
                        <dd>{v}</dd>
                      </React.Fragment>
                    ))}
                    <dt>Last modified</dt>
                    <dd>{formatWhen(projectMeta.updatedAt)}</dd>
                    <dt>Files</dt>
                    <dd>{files.length}</dd>
                  </div>

                  {projectMeta.summary && (
                    <>
                      <h3 style={{ fontSize: 14, marginBottom: 6 }}>Summary</h3>
                      <p className="muted" style={{ fontSize: 13.5, marginTop: 0, lineHeight: 1.6 }}>
                        {projectMeta.summary}
                      </p>
                    </>
                  )}

                  {Array.isArray(projectMeta.pages) && projectMeta.pages.length > 0 && (
                    <>
                      <h3 style={{ fontSize: 14, marginBottom: 6 }}>Pages</h3>
                      <div className="row wrap" style={{ gap: 6, marginBottom: 14 }}>
                        {projectMeta.pages.map((pg) => (
                          <span key={typeof pg === 'string' ? pg : pg.path || pg.name} className="badge badge-neutral">
                            {typeof pg === 'string' ? pg : pg.name || pg.path}
                          </span>
                        ))}
                      </div>
                    </>
                  )}

                  {Array.isArray(projectMeta.features) && projectMeta.features.length > 0 && (
                    <>
                      <h3 style={{ fontSize: 14, marginBottom: 6 }}>Features</h3>
                      <ul style={{ margin: '0 0 14px', paddingLeft: 18, fontSize: 13.5, color: '#c3c9dc' }}>
                        {projectMeta.features.map((ft, i) => (
                          <li key={i}>{typeof ft === 'string' ? ft : ft?.name || JSON.stringify(ft)}</li>
                        ))}
                      </ul>
                    </>
                  )}

                  {plan && (
                    <>
                      <h3 style={{ fontSize: 14, marginBottom: 6 }}>Build plan</h3>
                      {plan.summary && (
                        <p className="muted" style={{ fontSize: 13.5, marginTop: 0 }}>
                          {plan.summary}
                        </p>
                      )}
                      {Array.isArray(plan.steps) && plan.steps.length > 0 && (
                        <ol style={{ margin: '0 0 14px', paddingLeft: 18, fontSize: 13.5, color: '#c3c9dc' }}>
                          {plan.steps.map((s, i) => (
                            <li key={i}>{typeof s === 'string' ? s : s?.title || s?.label || JSON.stringify(s)}</li>
                          ))}
                        </ol>
                      )}
                    </>
                  )}

                  {projectMeta.prompt && (
                    <>
                      <h3 style={{ fontSize: 14, marginBottom: 6 }}>Original idea</h3>
                      <p className="muted" style={{ fontSize: 13.5, marginTop: 0, whiteSpace: 'pre-wrap' }}>
                        {projectMeta.prompt}
                      </p>
                    </>
                  )}
                </div>
              )}
            </aside>
          </>
        )}
      </div>

      {/* ------------------------------------------------------- settings drawer */}
      {drawer === 'settings' && (
        <>
          <div style={{ position: 'fixed', inset: 0, zIndex: 55, background: 'rgba(4,6,14,0.4)' }} onClick={() => setDrawer(null)} />
          <aside className="drawer" role="dialog" aria-label="Project settings" aria-modal="true">
            <div className="drawer-head">
              <strong>Project settings</strong>
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => setDrawer(null)} aria-label="Close project settings">
                <Icon name="x" size={15} />
              </button>
            </div>
            <div className="drawer-body">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <Field label="Project name" hint="Shown on your dashboard and in the published URL." htmlFor="ed-name">
                  <input id="ed-name" className="input" maxLength={60} value={settingsDraft.name} onChange={(e) => setSettingsDraft((s) => ({ ...s, name: e.target.value }))} />
                </Field>
                <Field label="Design style" htmlFor="ed-style">
                  <select id="ed-style" className="select" value={settingsDraft.designStyle} onChange={(e) => setSettingsDraft((s) => ({ ...s, designStyle: e.target.value }))}>
                    {STYLE_OPTIONS.map((o) => (
                      <option key={o} value={o}>
                        {o || 'No preference'}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Preferred colours" hint="Used as guidance for AI edits." htmlFor="ed-colors">
                  <input id="ed-colors" className="input" value={settingsDraft.colors} onChange={(e) => setSettingsDraft((s) => ({ ...s, colors: e.target.value }))} />
                </Field>
                <Field label="Target devices" htmlFor="ed-devices">
                  <select id="ed-devices" className="select" value={settingsDraft.devices} onChange={(e) => setSettingsDraft((s) => ({ ...s, devices: e.target.value }))}>
                    {DEVICE_OPTIONS.map((o) => (
                      <option key={o} value={o}>
                        {o || 'No preference'}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Main features" htmlFor="ed-features">
                  <input id="ed-features" className="input" value={settingsDraft.features} onChange={(e) => setSettingsDraft((s) => ({ ...s, features: e.target.value }))} />
                </Field>
                <Field label="Preferred technology" htmlFor="ed-tech">
                  <input id="ed-tech" className="input" value={settingsDraft.technology} onChange={(e) => setSettingsDraft((s) => ({ ...s, technology: e.target.value }))} />
                </Field>
                <div className="row" style={{ marginTop: 4 }}>
                  <button type="button" className="btn btn-primary" onClick={saveSettings} disabled={savingSettings}>
                    {savingSettings ? 'Saving…' : 'Save settings'}
                  </button>
                  <button type="button" className="btn" onClick={() => setDrawer(null)}>
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          </aside>
        </>
      )}

      {/* ------------------------------------------------------- versions drawer */}
      {drawer === 'versions' && (
        <>
          <div style={{ position: 'fixed', inset: 0, zIndex: 55, background: 'rgba(4,6,14,0.4)' }} onClick={() => setDrawer(null)} />
          <aside className="drawer" role="dialog" aria-label="Version history" aria-modal="true">
            <div className="drawer-head">
              <strong>Version history</strong>
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => setDrawer(null)} aria-label="Close version history">
                <Icon name="x" size={15} />
              </button>
            </div>
            <div className="drawer-body">
              <p className="muted" style={{ fontSize: 13, marginTop: 0 }}>
                Every save, AI edit and publish stores a snapshot you can restore.
              </p>
              {versions.length === 0 && <div className="muted">No versions yet.</div>}
              {versions.map((v) => (
                <div className="list-row" key={v.id}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <strong>
                      v{v.n} · {v.label}
                    </strong>
                    <div className="muted" style={{ fontSize: 12.5, marginTop: 2 }}>
                      {v.message || '—'}
                    </div>
                    <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>
                      {formatWhen(v.createdAt)} · {v.fileCount} files
                    </div>
                  </div>
                  <button type="button" className="btn btn-sm" onClick={() => restoreVersion(v)} disabled={restoring === v.id}>
                    {restoring === v.id ? 'Restoring…' : 'Restore'}
                  </button>
                </div>
              ))}
            </div>
          </aside>
        </>
      )}

      {/* ------------------------------------------------------- publish modal */}
      {pubOpen && publishResult && (
        <Modal title="Your project is published" onClose={() => setPubOpen(false)}>
          <p className="muted" style={{ marginTop: 0 }}>
            Anyone with this link can open your project:
          </p>
          <div
            className="mono"
            style={{
              padding: '10px 12px',
              borderRadius: 10,
              border: '1px solid var(--border)',
              background: '#0b0f1e',
              fontSize: 13,
              wordBreak: 'break-all',
              userSelect: 'all',
            }}
          >
            {publishResult.fullUrl}
          </div>
          <div className="row wrap" style={{ marginTop: 16 }}>
            <button type="button" className="btn btn-primary btn-sm" onClick={copyLink}>
              <Icon name="copy" size={14} /> Copy link
            </button>
            <a className="btn btn-sm" href={publishResult.fullUrl} target="_blank" rel="noreferrer">
              <Icon name="external" size={14} /> Open in new tab
            </a>
            <button type="button" className="btn btn-sm" onClick={unpublish}>
              Unpublish
            </button>
          </div>
          <p className="field-hint" style={{ marginTop: 14 }}>
            Made more changes? Close this and press {published ? 'Update' : 'Publish'} again to push them live.
          </p>
        </Modal>
      )}
    </div>
  );
}
