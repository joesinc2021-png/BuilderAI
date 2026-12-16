import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../App.jsx';
import { api, formatDate } from '../api.js';
import { Icon, GoogleIcon } from '../components/Icons.jsx';
import { Field, Modal, Spinner, useCopy, useToast } from '../components/ui.jsx';

function engineTone(engine) {
  if (!engine) return { label: 'Checking…', cls: 'badge-neutral', text: '' };
  if (engine.mode === 'platform') {
    return {
      label: 'BuilderAI AI',
      cls: 'badge-ok',
      text: 'Projects are generated and edited by the AI provider configured by the platform owner. No API key or credit counter — fair-use limits protect the service.',
    };
  }
  if (engine.mode === 'byok') {
    return {
      label: 'Bring your own AI',
      cls: 'badge-ok',
      text: `Projects are generated and edited with your connected provider (${engine.label || engine.provider}). Your key is used only for your own requests.`,
    };
  }
  if (engine.mode === 'invalid') {
    return {
      label: 'AI provider needs attention',
      cls: 'badge-warn',
      text: engine.configError || 'Your saved AI provider could not be used. Re-enter your API key below to reconnect.',
    };
  }
  return {
    label: 'Local Starter Engine',
    cls: 'badge-warn',
    text: 'No AI provider is connected yet. BuilderAI still builds working starter projects and handles simple colour, spacing, naming and section edits locally. Connect your own provider below for deeper AI changes.',
  };
}

export default function AISettings() {
  const { engine, setEngine, refresh, user } = useAuth();
  const toast = useToast();
  const copy = useCopy();
  const [loading, setLoading] = useState(true);
  const [providers, setProviders] = useState([]);
  const [config, setConfig] = useState({ connected: false });
  const [platformAvailable, setPlatformAvailable] = useState(false);
  const [quotaReached, setQuotaReached] = useState(false);

  const [providerId, setProviderId] = useState('openai');
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [model, setModel] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [models, setModels] = useState([]);
  const [busy, setBusy] = useState(''); // 'models' | 'test' | 'connect' | 'disconnect'
  const [testResult, setTestResult] = useState(null);
  const [error, setError] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api('/api/ai/status');
      setProviders(res.providers || []);
      setConfig(res.config || { connected: false });
      setPlatformAvailable(Boolean(res.platformAvailable));
      setQuotaReached(Boolean(res.quotaReached));
      if (res.engine) setEngine(res.engine);
    } catch (err) {
      toast(err.message || 'Could not load AI settings.', 'err');
    } finally {
      setLoading(false);
    }
  }, [toast, setEngine]);

  useEffect(() => {
    document.title = 'AI Settings — BuilderAI';
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const provider = useMemo(() => providers.find((p) => p.id === providerId) || null, [providers, providerId]);

  const pickProvider = (id) => {
    setProviderId(id);
    const p = providers.find((x) => x.id === id);
    setModel(p?.suggestedModels?.[0] || '');
    setBaseUrl('');
    setModels([]);
    setTestResult(null);
    setError(null);
    if (p?.requiresBaseUrl) setShowAdvanced(true);
  };

  const loadModels = async () => {
    setBusy('models');
    setError(null);
    try {
      const res = await api('/api/ai/models', {
        method: 'POST',
        body: { provider: providerId, apiKey: apiKey.trim() || undefined, baseUrl: baseUrl.trim() || undefined, useSaved: Boolean(config.connected && config.provider === providerId) },
      });
      const list = res.models || [];
      setModels(list);
      if (list.length && !list.includes(model)) setModel(list[0]);
      if (!list.length) setError({ message: 'The provider did not return any models. You can still type a model name manually.' });
    } catch (err) {
      setError({ message: err.message || 'Could not list models.', details: err.details });
    } finally {
      setBusy('');
    }
  };

  const testConnection = async () => {
    setBusy('test');
    setError(null);
    setTestResult(null);
    try {
      const res = await api('/api/ai/test', {
        method: 'POST',
        body: {
          provider: providerId,
          apiKey: apiKey.trim() || undefined,
          model: model.trim() || undefined,
          baseUrl: baseUrl.trim() || undefined,
          useSaved: Boolean(config.connected && config.provider === providerId && !apiKey.trim()),
        },
      });
      setTestResult(res);
      if (res.models?.length) setModels(res.models);
      if (res.model && !model) setModel(res.model);
      toast('Connection works — the provider replied.', 'ok');
    } catch (err) {
      setError({ message: err.message || 'The connection test failed.', details: err.details });
    } finally {
      setBusy('');
    }
  };

  const connect = async (e) => {
    e?.preventDefault?.();
    if (!apiKey.trim()) {
      setError({ message: 'Enter an API key to connect this provider.' });
      return;
    }
    setBusy('connect');
    setError(null);
    try {
      const res = await api('/api/ai/connect', {
        method: 'POST',
        body: { provider: providerId, apiKey: apiKey.trim(), model: model.trim() || undefined, baseUrl: baseUrl.trim() || undefined },
      });
      setConfig(res.config || { connected: false });
      if (res.engine) setEngine(res.engine);
      setApiKey('');
      setFormOpen(false);
      setTestResult(null);
      toast(`Connected to ${res.config?.providerLabel || provider?.label || 'your provider'}. Your projects now use it.`, 'ok');
    } catch (err) {
      setError({ message: err.message || 'Could not connect this provider.', details: err.details });
    } finally {
      setBusy('');
    }
  };

  const disconnect = async () => {
    setBusy('disconnect');
    setError(null);
    try {
      const res = await api('/api/ai/disconnect', { method: 'POST' });
      setConfig(res.config || { connected: false });
      if (res.engine) setEngine(res.engine);
      setConfirmDisconnect(false);
      setFormOpen(false);
      toast('Provider disconnected. BuilderAI will use the fallback engine available on this server.', 'ok');
    } catch (err) {
      toast(err.message || 'Could not disconnect the provider.', 'err');
    } finally {
      setBusy('');
    }
  };

  const tone = engineTone(engine);
  const active = engine?.mode || 'local';

  return (
    <div className="wrap" style={{ maxWidth: 1000 }}>
      <div className="page-head">
        <div>
          <span className="eyebrow">AI Settings</span>
          <h1 style={{ margin: '6px 0 0', fontSize: 'clamp(24px, 3vw, 32px)' }}>How BuilderAI generates your projects</h1>
          <p className="muted" style={{ margin: '6px 0 0', maxWidth: 640 }}>
            Use the AI service configured by the platform, or connect your own provider with your own API key.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="card skeleton" style={{ height: 140 }} />
      ) : (
        <>
          {/* Current engine */}
          <section className="card" style={{ padding: 22, marginBottom: 18 }}>
            <div className="row-between" style={{ gap: 12, flexWrap: 'wrap' }}>
              <div className="row" style={{ gap: 12 }}>
                <span className="feature-icon" style={{ marginBottom: 0, width: 42, height: 42, borderRadius: 12 }}>
                  <Icon name="bolt" size={20} />
                </span>
                <div>
                  <div className="field-label" style={{ marginBottom: 4 }}>Active engine</div>
                  <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
                    <b style={{ fontSize: 17 }}>{tone.label}</b>
                    {engine?.label && engine.mode !== 'local' && <span className="pill">{engine.label}</span>}
                  </div>
                </div>
              </div>
              <span className={`badge ${tone.cls}`}>
                <Icon name={active === 'local' || active === 'invalid' ? 'alert' : 'check'} size={12} />
                {active === 'local' ? 'Fallback engine' : active === 'platform' ? 'Platform AI' : active === 'byok' ? 'Your own AI' : 'Needs attention'}
              </span>
            </div>
            <p className="muted" style={{ margin: '14px 0 0', lineHeight: 1.6 }}>{tone.text}</p>
            {quotaReached && (
              <div className="form-error" style={{ marginTop: 12, marginBottom: 0 }} role="status">
                <Icon name="clock" size={14} /> You have reached today’s BuilderAI AI generation limit. It resets at midnight UTC, or connect your own provider below for unlimited use.
              </div>
            )}
          </section>

          <div className="grid-2" style={{ alignItems: 'stretch' }}>
            {/* Mode A */}
            <section className="card" style={{ padding: 22, display: 'flex', flexDirection: 'column' }}>
              <div className="row" style={{ gap: 10, marginBottom: 10 }}>
                <span className="feature-icon" style={{ marginBottom: 0, width: 36, height: 36, borderRadius: 11 }}>
                  <Icon name="sparkles" size={17} />
                </span>
                <div>
                  <div className="field-label" style={{ marginBottom: 2 }}>Mode A</div>
                  <b style={{ fontSize: 16.5 }}>BuilderAI AI</b>
                </div>
              </div>
              <p className="muted small grow" style={{ margin: '0 0 14px', lineHeight: 1.6 }}>
                The simplest experience: no key to manage and no credit counter. BuilderAI uses the AI provider configured on this server, with fair-use limits that keep the service healthy.
              </p>
              {active === 'platform' ? (
                <span className="badge badge-ok" style={{ alignSelf: 'flex-start' }}>
                  <Icon name="check" size={12} /> In use
                </span>
              ) : platformAvailable ? (
                <p className="field-hint" style={{ margin: 0 }}>
                  Platform AI is available on this server. Disconnect your own provider below to use BuilderAI AI.
                </p>
              ) : (
                <div className="panel" style={{ padding: 14 }}>
                  <p className="small" style={{ margin: 0, lineHeight: 1.55 }}>
                    <b>Platform AI is not configured on this server.</b> You can still build with the Local Starter Engine, or connect your own provider in Mode B.
                  </p>
                </div>
              )}
            </section>

            {/* Mode B */}
            <section className="card" style={{ padding: 22, display: 'flex', flexDirection: 'column' }}>
              <div className="row" style={{ gap: 10, marginBottom: 10 }}>
                <span className="feature-icon" style={{ marginBottom: 0, width: 36, height: 36, borderRadius: 11 }}>
                  <Icon name="key" size={17} />
                </span>
                <div>
                  <div className="field-label" style={{ marginBottom: 2 }}>Mode B</div>
                  <b style={{ fontSize: 16.5 }}>Bring your own AI</b>
                </div>
              </div>
              <p className="muted small" style={{ margin: '0 0 14px', lineHeight: 1.6 }}>
                Connect your own provider and model. Keys are encrypted on the server and never appear in the browser, logs or generated projects.
              </p>

              {!config.connected && config.needsReentry && (
                <div className="form-error" role="alert" style={{ marginBottom: 12 }}>
                  <Icon name="alert" size={14} /> {config.error || 'Your saved API key could not be used. Re-enter your key to reconnect.'}
                </div>
              )}

              {config.connected ? (
                <div className="panel" style={{ padding: 14 }}>
                  <div className="row-between" style={{ gap: 10, flexWrap: 'wrap' }}>
                    <div>
                      <div className="row" style={{ gap: 8 }}>
                        <b>{config.providerLabel || config.provider}</b>
                        {active === 'byok' && <span className="badge badge-ok">In use</span>}
                      </div>
                      <div className="small muted" style={{ marginTop: 4 }}>
                        Model: <span className="mono">{config.model || 'default'}</span>
                      </div>
                      <div className="small muted" style={{ marginTop: 2 }}>
                        Key: <span className="mono">{config.keyMasked}</span>
                        {config.connectedAt ? ` · connected ${formatDate(config.connectedAt)}` : ''}
                      </div>
                    </div>
                  </div>
                  {config.baseUrl && config.baseUrl !== 'https://api.openai.com/v1' && (
                    <div className="small muted" style={{ marginTop: 6 }}>
                      Endpoint: <span className="mono">{config.baseUrl}</span>
                    </div>
                  )}
                  <div className="row" style={{ gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => {
                        setFormOpen(true);
                        setProviderId(config.provider || providerId);
                        setModel(config.model || '');
                        setBaseUrl(config.baseUrl || '');
                        setTestResult(null);
                        setError(null);
                      }}
                    >
                      <Icon name="edit" size={14} /> Change connection
                    </button>
                    <button type="button" className="btn btn-sm btn-danger" onClick={() => setConfirmDisconnect(true)}>
                      <Icon name="trash" size={14} /> Remove connection
                    </button>
                  </div>
                </div>
              ) : (
                <p className="small muted" style={{ margin: '0 0 12px' }}>
                  No provider connected yet.
                </p>
              )}

              {!config.connected && !formOpen && (
                <button type="button" className="btn btn-primary" onClick={() => setFormOpen(true)} style={{ alignSelf: 'flex-start' }}>
                  <Icon name="key" size={15} /> Connect a provider
                </button>
              )}
            </section>
          </div>

          {/* Connection form */}
          {(formOpen || (!config.connected && formOpen)) && (
            <section className="card" style={{ padding: 22, marginTop: 18 }}>
              <div className="row-between" style={{ marginBottom: 16, gap: 10, flexWrap: 'wrap' }}>
                <h2 style={{ margin: 0, fontSize: 18 }}>{config.connected ? 'Change AI connection' : 'Connect your AI provider'}</h2>
                {config.connected && (
                  <button type="button" className="btn btn-sm btn-ghost" onClick={() => { setFormOpen(false); setError(null); setTestResult(null); }}>
                    <Icon name="x" size={14} /> Cancel
                  </button>
                )}
              </div>

              {error && (
                <div className="form-error" role="alert">
                  <Icon name="alert" size={15} />
                  <span>
                    {error.message}
                    {error.details?.length > 0 && (
                      <span className="small muted" style={{ display: 'block', marginTop: 4 }}>{error.details.join(' ')}</span>
                    )}
                  </span>
                </div>
              )}

              <form onSubmit={connect} style={{ display: 'grid', gap: 16 }}>
                <div>
                  <div className="field-label" style={{ marginBottom: 8 }}>Provider</div>
                  <div className="grid-3" role="radiogroup" aria-label="AI provider">
                    {providers.map((p) => {
                      const selected = providerId === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          className={`card card-tight card-hover`}
                          onClick={() => pickProvider(p.id)}
                          style={{
                            textAlign: 'left',
                            cursor: 'pointer',
                            font: 'inherit',
                            color: 'inherit',
                            padding: 14,
                            borderColor: selected ? 'var(--accent)' : 'var(--border)',
                            boxShadow: selected ? '0 0 0 1px var(--accent), 0 0 0 4px rgba(129,87,255,0.14)' : 'none',
                          }}
                        >
                          <div className="row-between" style={{ gap: 8 }}>
                            <b style={{ fontSize: 14.5 }}>{p.label}</b>
                            <span className="pill" style={{ textTransform: 'none', letterSpacing: 0 }}>
                              {p.requiresBaseUrl ? 'OpenAI-compatible' : 'Official API'}
                            </span>
                          </div>
                          <div className="small muted" style={{ marginTop: 4 }}>
                            Suggested: <span className="mono">{p.suggestedModels?.[0] || '—'}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid-2" style={{ gap: 16 }}>
                  <Field label="API key" hint="Stored encrypted on the server — never sent to your browser again." htmlFor="ai-key">
                    <div className="row" style={{ gap: 8 }}>
                      <input
                        id="ai-key"
                        className="input"
                        type={showKey ? 'text' : 'password'}
                        value={apiKey}
                        onChange={(e) => setApiKey(e.target.value)}
                        placeholder={provider?.keyHint || 'Paste your API key'}
                        autoComplete="off"
                        spellCheck={false}
                        disabled={busy === 'connect'}
                      />
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => setShowKey((v) => !v)}
                        aria-label={showKey ? 'Hide API key' : 'Show API key'}
                        title={showKey ? 'Hide API key' : 'Show API key'}
                      >
                        <Icon name="eye" size={16} />
                      </button>
                    </div>
                  </Field>

                  <Field label="Model" hint="Pick a suggested model, load the provider’s list, or type a model name." htmlFor="ai-model">
                    <div className="row" style={{ gap: 8 }}>
                      <input
                        id="ai-model"
                        className="input"
                        list="ai-model-list"
                        value={model}
                        onChange={(e) => setModel(e.target.value)}
                        placeholder={provider?.suggestedModels?.[0] || 'model-name'}
                        spellCheck={false}
                      />
                      <datalist id="ai-model-list">
                        {Array.from(new Set([...(models || []), ...(provider?.suggestedModels || [])])).map((m) => (
                          <option key={m} value={m} />
                        ))}
                      </datalist>
                      <button type="button" className="btn btn-sm" onClick={loadModels} disabled={busy === 'models'}>
                        {busy === 'models' ? <Spinner size={13} /> : <Icon name="refresh" size={14} />}
                        Load
                      </button>
                    </div>
                  </Field>
                </div>

                {provider?.suggestedModels?.length > 0 && (
                  <div className="cat-row" style={{ marginTop: -6 }}>
                    {(models.length ? models : provider.suggestedModels).slice(0, 8).map((m) => (
                      <button
                        key={m}
                        type="button"
                        className={`btn btn-sm ${model === m ? 'btn-primary' : 'btn-ghost'}`}
                        onClick={() => setModel(m)}
                        style={{ fontFamily: 'var(--font-mono, ui-monospace, monospace)', fontSize: 12 }}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                )}

                <div>
                  <button type="button" className="btn btn-sm btn-ghost" onClick={() => setShowAdvanced((v) => !v)}>
                    <Icon name={showAdvanced ? 'chevronDown' : 'chevronRight'} size={14} /> Custom endpoint (base URL)
                  </button>
                  {(showAdvanced || provider?.requiresBaseUrl) && (
                    <div style={{ marginTop: 10 }}>
                      <Field
                        label={provider?.requiresBaseUrl ? 'Base URL (required for this provider)' : 'Base URL (optional)'}
                        hint={provider?.requiresBaseUrl ? 'Must use HTTPS (HTTP is allowed only for localhost).' : `Leave blank to use ${provider?.baseUrl || 'the provider default'}.`}
                        htmlFor="ai-base"
                      >
                        <input
                          id="ai-base"
                          className="input"
                          type="url"
                          value={baseUrl}
                          onChange={(e) => setBaseUrl(e.target.value)}
                          placeholder={provider?.baseUrl || 'https://api.example.com/v1'}
                          spellCheck={false}
                        />
                      </Field>
                    </div>
                  )}
                </div>

                {provider?.consoleUrl && (
                  <p className="field-hint" style={{ margin: 0 }}>
                    Need a key?{' '}
                    <a href={provider.consoleUrl} target="_blank" rel="noreferrer">
                      Get an API key from {provider.label} <Icon name="external" size={11} />
                    </a>
                  </p>
                )}

                {testResult && (
                  <div className="panel" style={{ padding: 14 }}>
                    <div className="row" style={{ gap: 8, marginBottom: 6 }}>
                      <span className="badge badge-ok">
                        <Icon name="check" size={12} /> Connection works
                      </span>
                      <span className="pill">{testResult.model}</span>
                      {typeof testResult.latencyMs === 'number' && <span className="pill">{testResult.latencyMs} ms</span>}
                    </div>
                    {testResult.reply && (
                      <p className="small muted" style={{ margin: 0 }}>
                        Provider reply: “{String(testResult.reply).slice(0, 160)}”
                      </p>
                    )}
                  </div>
                )}

                <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
                  <button type="button" className="btn" onClick={testConnection} disabled={Boolean(busy)}>
                    {busy === 'test' ? <Spinner size={14} /> : <Icon name="shield" size={15} />}
                    {busy === 'test' ? 'Testing…' : 'Test connection'}
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={Boolean(busy) || !apiKey.trim()}>
                    {busy === 'connect' ? <Spinner size={14} /> : <Icon name="key" size={15} />}
                    {busy === 'connect' ? 'Verifying & saving…' : config.connected ? 'Verify & update connection' : 'Verify & connect'}
                  </button>
                  <span className="field-hint" style={{ alignSelf: 'center' }}>
                    The key is verified with a live request before it is saved.
                  </span>
                </div>
              </form>
            </section>
          )}

          <section className="card" style={{ padding: 20, marginTop: 18 }}>
            <div className="row" style={{ gap: 10, alignItems: 'flex-start' }}>
              <Icon name="shield" size={18} style={{ marginTop: 2, color: 'var(--accent-2)' }} />
              <div>
                <b style={{ fontSize: 15 }}>How your credentials are protected</b>
                <p className="small muted" style={{ margin: '6px 0 0', lineHeight: 1.6 }}>
                  API keys are encrypted with server-side AES-256-GCM before being stored and are decrypted only for the duration of an AI request. They are never included in front-end code, API responses, browser logs, conversations or generated projects. You can replace or remove your connection at any time.
                </p>
              </div>
            </div>
          </section>
        </>
      )}

      {confirmDisconnect && (
        <Modal
          title="Remove your AI connection?"
          onClose={() => !busy && setConfirmDisconnect(false)}
          footer={
            <>
              <button type="button" className="btn btn-ghost" onClick={() => setConfirmDisconnect(false)} disabled={busy === 'disconnect'}>
                Cancel
              </button>
              <button type="button" className="btn btn-danger" onClick={disconnect} disabled={busy === 'disconnect'}>
                {busy === 'disconnect' ? <Spinner size={14} /> : <Icon name="trash" size={14} />}
                {busy === 'disconnect' ? 'Removing…' : 'Remove connection'}
              </button>
            </>
          }
        >
          <p className="muted" style={{ margin: 0 }}>
            Your saved API key for <b>{config.providerLabel || config.provider}</b> will be deleted from the server. Projects will fall back to {platformAvailable ? 'BuilderAI AI' : 'the Local Starter Engine'} until you connect a provider again.
          </p>
        </Modal>
      )}
    </div>
  );
}
