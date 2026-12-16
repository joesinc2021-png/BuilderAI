import React, { useEffect, useRef, useState } from 'react';
import { Link, useRouter } from '../router.jsx';
import { api, streamSSE } from '../api.js';
import { Icon, Logo } from '../components/Icons.jsx';
import { Field, useToast } from '../components/ui.jsx';
import { useAuth } from '../App.jsx';

const TYPE_OPTIONS = [
  { id: 'website', label: 'Website', icon: 'globe', desc: 'Business sites, portfolios, landing pages and content sites.' },
  { id: 'webapp', label: 'Web application', icon: 'layers', desc: 'Dashboards, stores, social apps, productivity and booking tools.' },
  { id: 'game', label: 'Browser game', icon: 'gamepad', desc: 'Arcade, puzzle, clicker, idle and classic browser games.' },
  { id: 'mobile', label: 'Mobile application', icon: 'phone', desc: 'Touch-friendly mobile apps and installable Progressive Web Apps.' },
];

const STEPS = ['Type', 'Describe', 'Settings', 'Generate'];

const EXAMPLES = [
  'Build a modern multiplayer game with a lobby, player profiles, coins and a shop.',
  'Create a portfolio website for a freelance photographer with a gallery and contact form.',
  'Build a small online store with products, a shopping cart and checkout.',
  'Create a budgeting dashboard that tracks income, expenses and monthly savings.',
];

const STYLE_OPTIONS = [
  { value: '', label: 'No preference' },
  { value: 'Modern and minimal', label: 'Modern and minimal' },
  { value: 'Dark and futuristic', label: 'Dark and futuristic' },
  { value: 'Bold and vibrant', label: 'Bold and vibrant' },
  { value: 'Clean corporate', label: 'Clean corporate' },
  { value: 'Playful and colourful', label: 'Playful and colourful' },
];

const DEVICE_OPTIONS = [
  { value: '', label: 'No preference' },
  { value: 'Desktop and mobile (responsive)', label: 'Desktop and mobile (responsive)' },
  { value: 'Desktop first', label: 'Desktop first' },
  { value: 'Mobile first', label: 'Mobile first' },
];

const EMPTY_SETTINGS = {
  name: '',
  designStyle: '',
  colors: '',
  devices: '',
  features: '',
  technology: '',
};

export default function NewProject() {
  const { query, navigate } = useRouter();
  const toast = useToast();
  const { engine } = useAuth();

  const [step, setStep] = useState(0);
  const [type, setType] = useState('');
  const [prompt, setPrompt] = useState('');
  const [settings, setSettings] = useState(EMPTY_SETTINGS);
  const [templateId, setTemplateId] = useState('');
  const [templateName, setTemplateName] = useState('');
  const [error, setError] = useState('');
  const [formShake, setFormShake] = useState(0);
  const [generating, setGenerating] = useState(false);
  const [progress, setProgress] = useState([]);
  const [genError, setGenError] = useState(null);
  const abortRef = useRef(null);
  const resultRef = useRef(null);
  const promptRef = useRef(null);

  // Prefill from query string (landing page prompt box / template links).
  useEffect(() => {
    const qType = query.get('type') || '';
    const qPrompt = query.get('prompt') || '';
    const qTemplate = query.get('template') || '';
    if (TYPE_OPTIONS.some((t) => t.id === qType)) setType(qType);
    if (qPrompt) setPrompt(qPrompt);
    if (qTemplate) {
      setTemplateId(qTemplate);
      api('/api/templates')
        .then((res) => {
          const t = (res.templates || []).find((x) => x.id === qTemplate);
          if (!t) return;
          setTemplateName(t.name);
          setType((cur) => cur || t.type);
          setPrompt((cur) => cur || t.prompt);
          setSettings((cur) => ({ ...cur, name: cur.name || t.name }));
        })
        .catch(() => {});
    }
  }, []);

  useEffect(() => {
    document.title = 'New project — BuilderAI';
  }, []);

  useEffect(() => {
    if (step === 1 && promptRef.current) promptRef.current.focus();
  }, [step]);

  useEffect(
    () => () => {
      abortRef.current?.abort();
    },
    []
  );

  const promptError = !prompt.trim()
    ? 'Describe what you want to build.'
    : prompt.trim().length < 12
      ? 'Add a little more detail — at least a short sentence (12 characters).'
      : prompt.length > 4000
        ? 'That description is too long. Keep it under 4000 characters.'
        : '';

  const typeError = !type ? 'Choose what you want to build first.' : '';
  const nameError = settings.name && settings.name.trim().length > 60 ? 'Project name must be 60 characters or fewer.' : '';

  const canContinueFromDescribe = !promptError;

  const validate = () => {
    if (typeError) return typeError;
    if (promptError) return promptError;
    if (nameError) return nameError;
    return '';
  };

  const next = () => {
    setError('');
    if (step === 0 && typeError) {
      setError(typeError);
      setFormShake((n) => n + 1);
      return;
    }
    if (step === 1 && promptError) {
      setError(promptError);
      setFormShake((n) => n + 1);
      return;
    }
    if (step === 2 && nameError) {
      setError(nameError);
      return;
    }
    setStep((s) => Math.min(3, s + 1));
  };

  const back = () => {
    setError('');
    setGenError(null);
    setStep((s) => Math.max(0, s - 1));
  };

  const generate = async () => {
    const invalid = validate();
    if (invalid) {
      setError(invalid);
      return;
    }
    setError('');
    setGenError(null);
    setProgress([]);
    resultRef.current = null;
    setGenerating(true);
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      await streamSSE('/api/projects/generate', {
        body: {
          type,
          prompt: prompt.trim(),
          settings: {
            ...settings,
            name: settings.name.trim(),
            template: templateId || undefined,
          },
        },
        signal: ctrl.signal,
        onEvent: (ev) => {
          if (ev.type === 'progress') {
            setProgress((list) => [...list.slice(-12), { stage: ev.stage || 'working', label: ev.label || 'Working…', detail: ev.detail || '' }]);
          } else if (ev.type === 'error') {
            resultRef.current = { kind: 'error', error: ev.error || 'Generation failed.', details: ev.details || [], code: ev.code || '' };
          } else if (ev.type === 'done') {
            resultRef.current = { kind: 'done', ...ev };
          }
        },
      });
      const result = resultRef.current;
      if (!result) {
        setGenError({ error: 'The connection closed before generation finished. Please try again.', details: [] });
      } else if (result.kind === 'done') {
        if (result.notice) toast(result.notice, 'ok');
        if (result.engine?.label && result.engine.mode === 'local') toast('Built with the local starter engine.', 'ok');
        navigate(`/editor/${result.projectId}`);
        return;
      } else {
        setGenError({ error: result.error, details: result.details || [], code: result.code || '' });
      }
    } catch (err) {
      if (err?.name === 'AbortError') {
        setGenError(null);
        toast('Generation cancelled.', 'info');
      } else {
        setGenError({ error: err?.message || 'Generation failed.', details: err?.details || [], code: err?.code || '' });
      }
    }
    setGenerating(false);
  };

  const cancelGeneration = () => {
    abortRef.current?.abort();
  };

  const engineNote = engine
    ? engine.mode === 'local'
      ? 'No AI provider is connected, so BuilderAI will build this project with its built-in starter engine. You can connect your own AI provider in AI Settings at any time.'
      : `BuilderAI will generate this project with ${engine.label}.`
    : '';

  const summarySettings = [
    ['Design style', settings.designStyle],
    ['Preferred colours', settings.colors],
    ['Target devices', settings.devices],
    ['Main features', settings.features],
    ['Preferred technology', settings.technology],
    ['Template', templateName],
  ].filter(([, v]) => v);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <header className="editor-bar" style={{ background: 'rgba(13,17,31,0.8)' }}>
        <Link to="/dashboard" style={{ textDecoration: 'none' }} aria-label="BuilderAI dashboard">
          <Logo size={30} />
        </Link>
        <span className="muted" style={{ marginLeft: 6 }}>New project</span>
        <div style={{ flex: 1 }} />
        <Link to="/dashboard" className="btn btn-ghost btn-sm">
          Cancel
        </Link>
      </header>

      <div style={{ flex: 1, width: '100%', maxWidth: 920, margin: '0 auto', padding: '34px 20px 56px' }}>
        <div className="steps" aria-label="Project creation steps">
          {STEPS.map((label, i) => (
            <span key={label} className={`step-pill ${i === step ? 'active' : i < step ? 'done' : ''}`}>
              {i < step ? <Icon name="check" size={14} /> : <span className="mono">{i + 1}</span>}
              {label}
            </span>
          ))}
        </div>

        {/* Step 1 — project type */}
        {step === 0 && (
          <div>
            <h1 style={{ fontSize: 28, marginBottom: 6 }}>What would you like to build?</h1>
            <p className="muted" style={{ marginBottom: 22 }}>Choose a starting point. You can refine everything later.</p>
            <div className="type-grid" role="radiogroup" aria-label="Project type">
              {TYPE_OPTIONS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={type === t.id}
                  className={`type-card ${type === t.id ? 'selected' : ''}`}
                  onClick={() => {
                    setType(t.id);
                    setError('');
                  }}
                >
                  <span className="feature-icon" style={{ marginBottom: 4 }}>
                    <Icon name={t.icon} size={20} />
                  </span>
                  <h3>{t.label}</h3>
                  <p>{t.desc}</p>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Step 2 — describe */}
        {step === 1 && (
          <div>
            <h1 style={{ fontSize: 28, marginBottom: 6 }}>Describe your idea</h1>
            <p className="muted" style={{ marginBottom: 18 }}>
              Write it the way you would explain it to a designer. The more you describe, the better the result.
            </p>
            <Field label="What should BuilderAI create?" htmlFor="project-prompt">
              <textarea
                id="project-prompt"
                ref={promptRef}
                className="textarea"
                style={{ minHeight: 170, fontSize: 15 }}
                maxLength={4000}
                placeholder="Describe the application you want BuilderAI to create..."
                value={prompt}
                onChange={(e) => {
                  setPrompt(e.target.value);
                  setError('');
                }}
              />
            </Field>
            <div className="row-between" style={{ marginTop: 6 }}>
              <span className="field-hint">{promptError && prompt.length > 0 ? promptError : 'Tip: mention pages, features, and the feeling you want.'}</span>
              <span className="field-hint mono">{prompt.length} / 4000</span>
            </div>
            <div style={{ marginTop: 18 }}>
              <div className="field-hint" style={{ marginBottom: 8 }}>Need inspiration? Try an example:</div>
              <div className="row wrap">
                {EXAMPLES.map((ex) => (
                  <button key={ex} type="button" className="btn btn-sm" onClick={() => { setPrompt(ex); setError(''); }}>
                    {ex.length > 58 ? `${ex.slice(0, 58)}…` : ex}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Step 3 — optional settings */}
        {step === 2 && (
          <div>
            <h1 style={{ fontSize: 28, marginBottom: 6 }}>Project settings</h1>
            <p className="muted" style={{ marginBottom: 20 }}>All of these are optional — skip anything you do not care about.</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 16 }}>
              <Field label="Project name" hint="Max 60 characters. Defaults to a name suggested by BuilderAI." htmlFor="np-name">
                <input
                  id="np-name"
                  className="input"
                  maxLength={60}
                  placeholder="My new project"
                  value={settings.name}
                  onChange={(e) => setSettings((s) => ({ ...s, name: e.target.value }))}
                />
              </Field>
              <Field label="Design style" htmlFor="np-style">
                <select
                  id="np-style"
                  className="select"
                  value={settings.designStyle}
                  onChange={(e) => setSettings((s) => ({ ...s, designStyle: e.target.value }))}
                >
                  {STYLE_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Preferred colours" hint="For example: deep purple, soft blue and off-white." htmlFor="np-colors">
                <input
                  id="np-colors"
                  className="input"
                  placeholder="Deep navy with warm gold accents"
                  value={settings.colors}
                  onChange={(e) => setSettings((s) => ({ ...s, colors: e.target.value }))}
                />
              </Field>
              <Field label="Target devices" htmlFor="np-devices">
                <select
                  id="np-devices"
                  className="select"
                  value={settings.devices}
                  onChange={(e) => setSettings((s) => ({ ...s, devices: e.target.value }))}
                >
                  {DEVICE_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Main features" hint="Separate with commas — e.g. login, shopping cart, leaderboard." htmlFor="np-features">
                <input
                  id="np-features"
                  className="input"
                  placeholder="Login, shopping cart, leaderboard"
                  value={settings.features}
                  onChange={(e) => setSettings((s) => ({ ...s, features: e.target.value }))}
                />
              </Field>
              <Field label="Preferred technology" hint="Only if you have a preference. Leave blank to let BuilderAI choose." htmlFor="np-tech">
                <input
                  id="np-tech"
                  className="input"
                  placeholder="Plain HTML, CSS and JavaScript"
                  value={settings.technology}
                  onChange={(e) => setSettings((s) => ({ ...s, technology: e.target.value }))}
                />
              </Field>
            </div>
          </div>
        )}

        {/* Step 4 — generate */}
        {step === 3 && (
          <div>
            <h1 style={{ fontSize: 28, marginBottom: 6 }}>Ready to build</h1>
            <p className="muted" style={{ marginBottom: 20 }}>Review your idea, then let BuilderAI create your project.</p>
            <div className="card" style={{ marginBottom: 16 }}>
              <div className="row-between" style={{ marginBottom: 10 }}>
                <span className="badge badge-neutral">
                  <Icon name={TYPE_OPTIONS.find((t) => t.id === type)?.icon} size={13} />{' '}
                  {TYPE_OPTIONS.find((t) => t.id === type)?.label}
                </span>
                {settings.name && <strong>{settings.name}</strong>}
              </div>
              <p style={{ margin: 0, whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>{prompt.trim()}</p>
              {summarySettings.length > 0 && (
                <dl className="kv" style={{ marginTop: 14, marginBottom: 0 }}>
                  {summarySettings.map(([k, v]) => (
                    <React.Fragment key={k}>
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                    </React.Fragment>
                  ))}
                </dl>
              )}
            </div>

            {engineNote && (
              <div className="alert" style={{ marginBottom: 16 }}>
                <Icon name="sparkles" size={16} />
                <span>{engineNote}</span>
              </div>
            )}

            {genError && (
              <div className="form-error" style={{ marginBottom: 16 }} role="alert">
                <strong>{genError.error}</strong>
                {genError.details?.length > 0 && (
                  <ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>
                    {genError.details.map((d, i) => (
                      <li key={i}>{typeof d === 'string' ? d : d.message || JSON.stringify(d)}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {progress.length > 0 && (
              <div className="progress-steps" style={{ marginBottom: 18 }} aria-live="polite">
                {progress.map((p, i) => {
                  const active = generating && i === progress.length - 1;
                  const done = i < progress.length - 1 || !generating;
                  return (
                    <div key={i} className={`progress-step ${active ? 'active' : !active && done ? 'done' : ''}`}>
                      {active ? <span className="spinner" aria-hidden="true" /> : done ? <Icon name="check" size={16} /> : <span className="spinner" />}
                      <span>
                        {p.label}
                        {p.detail && <span className="muted" style={{ display: 'block', fontSize: 12.5 }}>{String(p.detail).slice(0, 300)}</span>}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
            {generating && progress.length === 0 && (
              <div className="progress-steps" style={{ marginBottom: 18 }} aria-live="polite">
                <div className="progress-step active">Understanding your idea</div>
                <div className="progress-step">Planning your application</div>
                <div className="progress-step">Creating components</div>
                <div className="progress-step">Writing application code</div>
                <div className="progress-step">Checking the project</div>
                <div className="progress-step">Preparing your preview</div>
              </div>
            )}

            <div className="row wrap">
              {!generating ? (
                <button type="button" className="btn btn-primary btn-lg" onClick={generate}>
                  <Icon name="sparkles" size={17} /> Build with AI
                </button>
              ) : (
                <button type="button" className="btn btn-lg" onClick={cancelGeneration}>
                  <Icon name="x" size={16} /> Cancel generation
                </button>
              )}
            </div>
          </div>
        )}

        {error && (
          <div key={formShake} className="form-error" style={{ marginTop: 18 }} role="alert">
            {error}
          </div>
        )}

        {step < 3 && (
          <div className="row-between" style={{ marginTop: 28 }}>
            {step > 0 ? (
              <button type="button" className="btn" onClick={back}>
                Back
              </button>
            ) : (
              <span />
            )}
            <div className="row">
              {step === 1 && !canContinueFromDescribe && prompt.length === 0 && (
                <span className="field-hint">Describe your idea to continue</span>
              )}
              <button type="button" className="btn btn-primary" onClick={next} disabled={step === 1 && !canContinueFromDescribe}>
                Continue <Icon name="chevron-right" size={16} />
              </button>
            </div>
          </div>
        )}
        {step === 3 && !generating && !genError && (
          <div className="row" style={{ marginTop: 16 }}>
            <button type="button" className="btn" onClick={back}>
              Back
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
