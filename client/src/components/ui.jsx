import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from './Icons.jsx';
import { TYPE_META } from '../api.js';

// ------------------------------------------------------------------ toasts

const ToastContext = createContext(() => {});
let toastSeq = 0;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const toast = useCallback((message, kind = 'info') => {
    if (!message) return;
    const id = ++toastSeq;
    setToasts((list) => [...list.slice(-3), { id, message, kind }]);
    setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), kind === 'err' ? 6500 : 4200);
  }, []);
  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="toast-wrap" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.kind === 'err' ? 'err' : t.kind === 'ok' ? 'ok' : ''}`}>
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}

// ------------------------------------------------------------------ modal

export function Modal({ title, onClose, children, footer, width }) {
  const ref = useRef(null);
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === ref.current) onClose?.();
      }}
      ref={ref}
    >
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} style={width ? { width } : undefined}>
        <div className="row-between" style={{ marginBottom: 14 }}>
          <h3 style={{ margin: 0, fontSize: 18 }}>{title}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Close dialog">
            <Icon name="x" size={17} />
          </button>
        </div>
        {children}
        {footer && <div className="row" style={{ justifyContent: 'flex-end', marginTop: 20 }}>{footer}</div>}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ small pieces

export function Spinner({ size = 16 }) {
  return <span className="spinner" style={{ width: size, height: size }} aria-hidden="true" />;
}

export function Avatar({ user, size = 32 }) {
  const initials = (user?.name || user?.email || '?')
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0].toUpperCase())
    .join('');
  return (
    <span
      className="avatar"
      style={{ width: size, height: size, background: user?.avatarColor || '#8157FF', fontSize: Math.max(11, size * 0.4) }}
      aria-hidden="true"
    >
      {initials || '?'}
    </span>
  );
}

const THUMB_TINTS = [
  ['#8157FF', '#4B9DFF'],
  ['#4B9DFF', '#2FD18B'],
  ['#E879F9', '#8157FF'],
  ['#FF7A59', '#E879F9'],
  ['#2FD18B', '#4B9DFF'],
  ['#FFC857', '#FF7A59'],
];

function tintFor(str) {
  let h = 0;
  for (let i = 0; i < String(str).length; i++) h = (h * 31 + String(str).charCodeAt(i)) >>> 0;
  return THUMB_TINTS[h % THUMB_TINTS.length];
}

/** Deterministic generative thumbnail for a project (no external images). */
export function ProjectThumb({ project }) {
  const [a, b] = tintFor(project.id || project.name || '');
  const icon = TYPE_META[project.type]?.icon || 'globe';
  const seed = (project.id || '').charCodeAt(0) || 7;
  return (
    <div className="proj-thumb" style={{ background: `linear-gradient(140deg, ${a}22, #0c1020 62%)` }}>
      <svg className="proj-thumb-art" viewBox="0 0 320 140" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id={`t-${project.id}`} x1="0" y1="0" x2="1" y2="1">
            <stop stopColor={a} stopOpacity="0.55" />
            <stop offset="1" stopColor={b} stopOpacity="0.1" />
          </linearGradient>
        </defs>
        <circle cx={40 + (seed % 5) * 22} cy="24" r="46" fill={`url(#t-${project.id})`} />
        <circle cx="268" cy="112" r="58" fill={b} opacity="0.14" />
        <path d="M0 118 Q80 84 160 112 T320 96 V140 H0 Z" fill={a} opacity="0.16" />
      </svg>
      <span style={{ position: 'relative', color: '#e8e2ff', display: 'grid', placeItems: 'center', width: 44, height: 44, borderRadius: 14, background: 'rgba(9,11,20,0.55)', border: '1px solid rgba(255,255,255,0.10)' }}>
        <Icon name={icon} size={22} />
      </span>
    </div>
  );
}

export function TypeBadge({ type }) {
  const meta = TYPE_META[type] || { label: type, icon: 'globe' };
  return (
    <span className="badge badge-neutral" style={{ textTransform: 'none', letterSpacing: 0, fontWeight: 550 }}>
      <Icon name={meta.icon} size={12} />
      {meta.label}
    </span>
  );
}

export function StatusBadge({ project }) {
  if (project.status === 'published') {
    return <span className="badge badge-ok">{project.hasUnpublishedChanges ? 'Published · changes pending' : 'Published'}</span>;
  }
  return <span className="badge badge-neutral">Draft</span>;
}

export function Field({ label, hint, children, htmlFor }) {
  return (
    <div className="field">
      {label && (
        <label className="field-label" htmlFor={htmlFor}>
          {label}
        </label>
      )}
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </div>
  );
}

/** Closes a popover menu when clicking outside. */
export function useOutsideClose(onClose) {
  const ref = useRef(null);
  useEffect(() => {
    const onDown = (e) => {
      if (ref.current && !ref.current.contains(e.target)) onClose();
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [onClose]);
  return ref;
}

export function useCopy() {
  const toast = useToast();
  return useCallback(
    async (text, label = 'Copied to clipboard') => {
      try {
        await navigator.clipboard.writeText(text);
        toast(label, 'ok');
      } catch {
        toast('Could not copy automatically — select and copy the link manually.', 'err');
      }
    },
    [toast]
  );
}

export function useDebouncedValue(value, delay = 400) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return v;
}

export function useMemoizedStyle() {
  return useMemo(() => ({}), []);
}
