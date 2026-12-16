import React, { useCallback, useEffect, useState } from 'react';
import { Link, useRouter } from '../router.jsx';
import { api, TYPE_META } from '../api.js';
import { Icon } from '../components/Icons.jsx';
import { Modal, ProjectThumb, Spinner, useToast } from '../components/ui.jsx';

const PALETTES = [
  ['#8157ff', '#4b9dff'],
  ['#4b9dff', '#2fd18b'],
  ['#ff8f6b', '#8157ff'],
  ['#2fd18b', '#4b9dff'],
  ['#f4c95d', '#ff8f6b'],
  ['#c084fc', '#f472b6'],
];

function TemplateArt({ index, type }) {
  const [a, b] = PALETTES[index % PALETTES.length];
  const icon = TYPE_META[type]?.icon || 'template';
  return (
    <div
      style={{
        position: 'relative',
        aspectRatio: '16 / 8.4',
        borderRadius: 14,
        overflow: 'hidden',
        background: `radial-gradient(120% 120% at 12% 0%, ${a}52 0%, transparent 55%), radial-gradient(90% 100% at 100% 100%, ${b}3d 0%, transparent 60%), #0c1020`,
        border: '1px solid rgba(132,112,226,0.2)',
        display: 'grid',
        placeItems: 'center',
      }}
    >
      <svg viewBox="0 0 320 160" preserveAspectRatio="none" aria-hidden="true" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0.6 }}>
        <rect x="18" y="18" width="284" height="20" rx="6" fill="rgba(255,255,255,0.07)" />
        <rect x="18" y="48" width="120" height="12" rx="4" fill="rgba(255,255,255,0.14)" />
        <rect x="18" y="68" width="88" height="8" rx="4" fill="rgba(255,255,255,0.08)" />
        <rect x="18" y="92" width="74" height="46" rx="8" fill={`${a}55`} />
        <rect x="102" y="92" width="74" height="46" rx="8" fill="rgba(255,255,255,0.06)" />
        <rect x="186" y="92" width="74" height="46" rx="8" fill={`${b}40`} />
        <rect x="154" y="48" width="148" height="28" rx="8" fill="rgba(255,255,255,0.07)" />
      </svg>
      <span
        className="feature-icon"
        style={{ position: 'relative', width: 46, height: 46, borderRadius: 13, marginBottom: 0, background: 'rgba(9,11,20,0.6)' }}
      >
        <Icon name={icon} size={22} />
      </span>
    </div>
  );
}

export default function Templates() {
  const { navigate } = useRouter();
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [templates, setTemplates] = useState([]);
  const [category, setCategory] = useState('All');
  const [busyId, setBusyId] = useState(null);
  const [preview, setPreview] = useState(null);

  const load = useCallback(async () => {
    try {
      const res = await api('/api/templates');
      setTemplates(res.templates || []);
    } catch (err) {
      toast(err.message || 'Could not load templates.', 'err');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    document.title = 'Templates — BuilderAI';
    load();
  }, [load]);

  const categories = ['All', ...Array.from(new Set(templates.map((t) => t.category).filter(Boolean)))];
  const visible = category === 'All' ? templates : templates.filter((t) => t.category === category);

  const useTemplate = async (template) => {
    setBusyId(template.id);
    try {
      const res = await api('/api/projects/from-template', {
        method: 'POST',
        body: { templateId: template.id },
      });
      const id = res.project?.id;
      if (!id) throw new Error('The template could not be opened.');
      toast(`Started “${template.name}”.`, 'ok');
      navigate(`/editor/${id}`);
    } catch (err) {
      toast(err.message || 'Could not start from this template.', 'err');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="wrap" style={{ maxWidth: 1180 }}>
      <div className="page-head">
        <div>
          <span className="eyebrow">Templates</span>
          <h1 style={{ margin: '6px 0 0', fontSize: 'clamp(24px, 3vw, 32px)' }}>Start from a working starter</h1>
          <p className="muted" style={{ margin: '6px 0 0', maxWidth: 620 }}>
            Each template is a real, editable project — open one, then keep customising it with the AI chat or the code editor.
          </p>
        </div>
        <Link to="/new" className="btn btn-primary btn-lg">
          <Icon name="sparkles" size={17} /> Describe my own idea
        </Link>
      </div>

      {categories.length > 2 && (
        <div className="cat-row" style={{ marginBottom: 20 }} role="tablist" aria-label="Template categories">
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              role="tab"
              aria-selected={category === c}
              className={`btn btn-sm ${category === c ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => setCategory(c)}
            >
              {c}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div className="grid-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="card skeleton" style={{ height: 300 }} />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <div className="card empty-state">
          <h2 style={{ margin: '0 0 8px', fontSize: 20 }}>No templates here yet</h2>
          <p className="muted" style={{ margin: '0 0 18px' }}>Describe your idea and BuilderAI will build it from scratch.</p>
          <Link to="/new" className="btn btn-primary">
            <Icon name="sparkles" size={16} /> Start a new project
          </Link>
        </div>
      ) : (
        <div className="grid-3">
          {visible.map((t, i) => (
            <article key={t.id} className="card card-hover" style={{ padding: 14, display: 'flex', flexDirection: 'column' }}>
              <TemplateArt index={i} type={t.type} />
              <div className="row" style={{ gap: 8, margin: '14px 0 8px', flexWrap: 'wrap' }}>
                <span className="badge badge-neutral" style={{ textTransform: 'none', letterSpacing: 0 }}>
                  <Icon name={TYPE_META[t.type]?.icon || 'template'} size={12} /> {TYPE_META[t.type]?.label || t.type}
                </span>
                {t.category && <span className="pill">{t.category}</span>}
              </div>
              <h3 style={{ margin: '0 0 6px', fontSize: 17.5 }}>{t.name}</h3>
              <p className="muted small grow" style={{ margin: '0 0 14px', lineHeight: 1.55 }}>{t.description}</p>
              <div className="row" style={{ gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => useTemplate(t)}
                  disabled={busyId === t.id}
                >
                  {busyId === t.id ? <Spinner size={13} /> : <Icon name="sparkles" size={14} />}
                  {busyId === t.id ? 'Starting…' : 'Use template'}
                </button>
                <button type="button" className="btn btn-sm btn-ghost" onClick={() => setPreview(t)}>
                  Details
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {preview && (
        <Modal
          title={preview.name}
          onClose={() => setPreview(null)}
          footer={
            <>
              <button type="button" className="btn btn-ghost" onClick={() => setPreview(null)}>
                Close
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  const t = preview;
                  setPreview(null);
                  useTemplate(t);
                }}
                disabled={busyId === preview.id}
              >
                {busyId === preview.id ? <Spinner size={14} /> : <Icon name="sparkles" size={15} />}
                Use this template
              </button>
            </>
          }
        >
          <div className="row" style={{ gap: 8, marginBottom: 12 }}>
            <span className="badge badge-neutral" style={{ textTransform: 'none', letterSpacing: 0 }}>
              <Icon name={TYPE_META[preview.type]?.icon || 'template'} size={12} /> {TYPE_META[preview.type]?.label || preview.type}
            </span>
            {preview.category && <span className="pill">{preview.category}</span>}
          </div>
          <p className="muted" style={{ marginTop: 0 }}>{preview.description}</p>
          <div className="panel" style={{ padding: 14 }}>
            <div className="field-label" style={{ marginBottom: 6 }}>Starting prompt</div>
            <p className="small" style={{ margin: 0, lineHeight: 1.6 }}>{preview.prompt}</p>
          </div>
          <p className="field-hint" style={{ marginTop: 12 }}>
            Using a template creates a new private project with working code you can preview immediately and keep editing.
          </p>
        </Modal>
      )}
    </div>
  );
}
