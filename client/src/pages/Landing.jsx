import React, { useEffect, useState } from 'react';
import { Link, useRouter } from '../router.jsx';
import { useAuth } from '../App.jsx';
import { api, TYPE_META } from '../api.js';
import { Icon, Logo, LogoMark } from '../components/Icons.jsx';

const CATEGORIES = [
  { id: 'website', label: 'Website', icon: 'globe' },
  { id: 'game', label: 'Browser game', icon: 'gamepad' },
  { id: 'mobile', label: 'Mobile app', icon: 'phone' },
];

const EXAMPLE_PROMPT = 'Build me a modern multiplayer game with a lobby, player profiles, coins and a shop.';

const FAQS = [
  {
    q: 'What does BuilderAI actually create?',
    a: 'Real, working web projects: HTML, CSS and JavaScript files that run in the live preview and can be published to a public URL. Websites, web applications, browser games and installable mobile-style Progressive Web Apps are all built from the same engine.',
  },
  {
    q: 'Do I need any programming experience?',
    a: 'No. Describe what you want in plain language and BuilderAI plans the pages, writes the files, checks them and opens a live preview. If you want to go deeper, the code editor is open and every file can be edited by hand.',
  },
  {
    q: 'How do I keep editing my project?',
    a: 'Talk to the project in the editor. Requests like “make the navigation smaller”, “add a login page” or “add a shopping cart” are applied to the existing files, and each change becomes a version you can restore.',
  },
  {
    q: 'What is BuilderAI AI mode versus Bring Your Own AI?',
    a: 'BuilderAI AI uses the AI provider the platform owner configured, so you can start immediately. Bring Your Own AI lets you connect your own provider key in AI Settings — it is encrypted on the server, never shown in the browser again, and never appears in generated projects.',
  },
  {
    q: 'Can I publish what I build?',
    a: 'Yes. Publishing checks the project, stores a snapshot and gives you a shareable link. Projects stay private until you choose to publish, and only your account can open or edit them in the dashboard.',
  },
  {
    q: 'Will generated mobile apps run natively on phones?',
    a: 'BuilderAI generates responsive, installable Progressive Web Apps with a manifest, touch-friendly navigation and offline support. Native Android and iOS export is not available in version 1, so we don’t claim it.',
  },
];

export default function Landing() {
  const { user } = useAuth();
  const { navigate } = useRouter();
  const [prompt, setPrompt] = useState('');
  const [type, setType] = useState('website');
  const [templates, setTemplates] = useState([]);
  const [navOpen, setNavOpen] = useState(false);

  useEffect(() => {
    document.title = 'BuilderAI — Your ideas. Built with AI.';
    api('/api/templates')
      .then((res) => setTemplates(res.templates || []))
      .catch(() => {});
  }, []);

  const start = (value = prompt) => {
    const q = value.trim();
    const params = new URLSearchParams();
    params.set('type', type);
    if (q) params.set('prompt', q);
    navigate(user ? `/new?${params.toString()}` : `/signup?${params.toString()}`);
  };

  const startTemplate = (t) => {
    const params = new URLSearchParams();
    params.set('template', t.id);
    params.set('type', t.type);
    navigate(user ? `/new?${params.toString()}` : `/signup?${params.toString()}`);
  };

  const closeNav = () => setNavOpen(false);

  return (
    <div className="landing">
      <header className="nav">
        <div className="land-wrap nav-inner">
          <Link to="/" style={{ textDecoration: 'none' }}>
            <Logo size={32} />
          </Link>
          <nav className={`nav-links ${navOpen ? 'open' : ''}`} aria-label="Landing navigation">
            <a href="#features" onClick={closeNav}>Features</a>
            <a href="#how-it-works" onClick={closeNav}>How it works</a>
            <a href="#templates" onClick={closeNav}>Templates</a>
            <a href="#pricing" onClick={closeNav}>Pricing</a>
            <a href="#faq" onClick={closeNav}>FAQ</a>
          </nav>
          <div className="nav-actions">
            {user ? (
              <>
                <Link to="/dashboard" className="btn btn-sm btn-primary">
                  Open dashboard
                </Link>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-sm btn-ghost">
                  Sign in
                </Link>
                <Link to="/signup" className="btn btn-sm btn-primary">
                  Get started
                </Link>
              </>
            )}
            <button
              className="btn btn-sm btn-ghost nav-burger"
              style={{ display: 'none' }}
              onClick={() => setNavOpen((v) => !v)}
              aria-label="Toggle menu"
            >
              <Icon name="menu" size={18} />
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* ------------------------------------------------------------ hero */}
        <section className="hero">
          <div className="land-wrap hero-grid">
            <div>
              <span className="eyebrow">
                <Icon name="bolt" size={14} /> AI application builder
              </span>
              <h1>
                Your ideas. <em>Built with AI.</em>
              </h1>
              <p className="hero-sub">
                Describe what you imagine. BuilderAI turns your ideas into real websites, games and applications.
              </p>

              <div className="prompt-box">
                <label htmlFor="hero-prompt" className="field-label" style={{ display: 'block', padding: '0 4px 6px' }}>
                  What do you want to build?
                </label>
                <textarea
                  id="hero-prompt"
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder={EXAMPLE_PROMPT}
                  maxLength={4000}
                  rows={4}
                />
                <div className="prompt-foot">
                  <button type="button" className="btn btn-sm btn-ghost" onClick={() => setPrompt(EXAMPLE_PROMPT)}>
                    <Icon name="sparkles" size={15} /> Try the example
                  </button>
                  <button type="button" className="btn btn-primary btn-lg" onClick={() => start()}>
                    Build with AI <Icon name="arrowRight" size={17} />
                  </button>
                </div>
              </div>

              <div className="cat-row" role="group" aria-label="Creation categories">
                {CATEGORIES.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className={`cat-chip ${type === c.id ? 'selected' : ''}`}
                    onClick={() => setType(c.id)}
                    aria-pressed={type === c.id}
                  >
                    <Icon name={c.icon} size={17} /> {c.label}
                  </button>
                ))}
              </div>
              <p className="small muted" style={{ marginTop: 12 }}>
                Free to try. Your projects stay private until you publish them.
              </p>
            </div>

            <div className="editor-mock" aria-label="Preview of the BuilderAI editor">
              <div className="mock-bar">
                <span className="mock-dot" />
                <span className="mock-dot" />
                <span className="mock-dot" />
                <span className="small muted" style={{ marginLeft: 8 }}>
                  BuilderAI Editor — Arcade Reflex
                </span>
              </div>
              <div className="mock-body">
                <div className="mock-col">
                  <div className="mock-bubble me">Make the player faster and add coins to collect.</div>
                  <div className="mock-bubble">
                    Updated <b>game.js</b>: speed boost, coin pickups and score display.
                  </div>
                  <div className="mock-bubble me">Add a mute button to the menu.</div>
                  <div className="mock-bubble">Added sound toggle and restart control.</div>
                </div>
                <div className="mock-col">
                  <div className="mock-preview">
                    <span className="mock-play">
                      <Icon name="play" size={18} />
                    </span>
                    <span className="mock-preview-title">Live preview</span>
                    <span className="small muted">Desktop · Tablet · Mobile</span>
                    <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
                      <span className="pill">Score 120</span>
                      <span className="pill">Level 3</span>
                    </div>
                  </div>
                </div>
                <div className="mock-col mock-code">
                  <span className="small muted mono">index.html</span>
                  <div className="mock-line acc w60" />
                  <div className="mock-line w90" />
                  <div className="mock-line k" />
                  <div className="mock-line w80" />
                  <div className="mock-line s" />
                  <div className="mock-line w60" />
                  <div className="mock-line w90" />
                  <div className="mock-line w40" />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ------------------------------------------------------------ features */}
        <section className="section" id="features">
          <div className="land-wrap">
            <div className="section-head">
              <h2>Everything you need to go from idea to live app</h2>
              <p>BuilderAI is a complete workspace — planning, generation, live preview, code editing and publishing in one place.</p>
            </div>
            <div className="grid-3">
              <div className="card card-hover">
                <div className="feature-icon"><Icon name="sparkles" size={20} /></div>
                <h3>AI-powered editing</h3>
                <p className="muted">Request changes in plain language. BuilderAI reads your existing files and updates only what needs to change instead of regenerating everything.</p>
              </div>
              <div className="card card-hover">
                <div className="feature-icon"><Icon name="monitor" size={20} /></div>
                <h3>Live previews</h3>
                <p className="muted">Every project opens in a live preview with desktop, tablet and mobile frames. Refresh, open in a new tab and watch changes land instantly.</p>
              </div>
              <div className="card card-hover">
                <div className="feature-icon"><Icon name="code" size={20} /></div>
                <h3>Real code editor</h3>
                <p className="muted">Syntax highlighting, file navigation, save and error indicators. You own the generated code — inspect it, edit it and keep working.</p>
              </div>
              <div className="card card-hover">
                <div className="feature-icon"><Icon name="rocket" size={20} /></div>
                <h3>Publishing</h3>
                <p className="muted">Publish with one click to get a shareable URL. Projects are validated before going live, and you can unpublish at any time.</p>
              </div>
              <div className="card card-hover">
                <div className="feature-icon"><Icon name="key" size={20} /></div>
                <h3>AI provider flexibility</h3>
                <p className="muted">Use BuilderAI AI out of the box, or connect your own supported provider key. Keys are encrypted on the server and never exposed to the browser.</p>
              </div>
              <div className="card card-hover">
                <div className="feature-icon"><Icon name="history" size={20} /></div>
                <h3>Versions &amp; history</h3>
                <p className="muted">Every AI edit, manual save and restore creates a version snapshot, so you can roll back to any point in a project’s life.</p>
              </div>
            </div>
          </div>
        </section>

        {/* ------------------------------------------------------------ how it works */}
        <section className="section" id="how-it-works" style={{ paddingTop: 12 }}>
          <div className="land-wrap">
            <div className="section-head">
              <h2>How BuilderAI works</h2>
              <p>Six steps from a sentence to a running application.</p>
            </div>
            <div className="grid-3">
              {[
                ['01', 'Describe your idea', 'Type what you want in the prompt box — a sentence or a paragraph, it all works.'],
                ['02', 'AI plans the app', 'The engine identifies the project type, required pages, components and features.'],
                ['03', 'Code is generated', 'Project files are written, validated and repaired if anything is missing or malformed.'],
                ['04', 'Preview it live', 'The app opens in a live preview. Switch between desktop, tablet and mobile frames.'],
                ['05', 'Refine by chatting', 'Ask for changes conversationally — or open the code editor and edit files directly.'],
                ['06', 'Publish & share', 'Publish to a shareable URL whenever you’re ready. Re-publish after future changes.'],
              ].map(([n, title, text]) => (
                <div className="card card-hover" key={n}>
                  <div className="step-num">STEP {n}</div>
                  <h3 style={{ marginTop: 8 }}>{title}</h3>
                  <p className="muted" style={{ marginBottom: 0 }}>{text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ------------------------------------------------------------ what you can build */}
        <section className="section" style={{ paddingTop: 12 }}>
          <div className="land-wrap">
            <div className="section-head">
              <h2>What you can create</h2>
              <p>Four project types, one editor. Pick the one that fits your idea.</p>
            </div>
            <div className="grid-4">
              {[
                ['website', 'Websites', 'Business sites, portfolios, landing pages and community hubs — responsive, accessible and SEO-ready.'],
                ['webapp', 'Web applications', 'Online stores, social networks, dashboards, booking tools and productivity apps with persistent data.'],
                ['game', 'Browser games', 'Arcade, puzzle, idle and clicker games with menus, scoring, levels, sound settings and restart.'],
                ['mobile', 'Mobile apps', 'Installable Progressive Web Apps with mobile navigation, touch interactions, offline support and app icons.'],
              ].map(([t, title, text]) => (
                <div className="card card-hover" key={t}>
                  <div className="feature-icon"><Icon name={TYPE_META[t].icon} size={20} /></div>
                  <h3>{title}</h3>
                  <p className="muted" style={{ marginBottom: 0 }}>{text}</p>
                </div>
              ))}
            </div>
            <p className="small muted" style={{ marginTop: 16 }}>
              Note: BuilderAI v1 generates responsive Progressive Web Apps for mobile. Native Android and iOS export is not available yet.
            </p>
          </div>
        </section>

        {/* ------------------------------------------------------------ editing + preview */}
        <section className="section" style={{ paddingTop: 12 }}>
          <div className="land-wrap grid-2">
            <div className="card">
              <span className="badge">AI-powered editing</span>
              <h3 style={{ fontSize: 24, marginTop: 14 }}>Change it by talking to it</h3>
              <p className="muted">
                Ask for what you want in your own words. BuilderAI keeps the context of your project and modifies the files that need to change.
              </p>
              <div className="stack gap-6" style={{ marginTop: 14 }}>
                {[
                  'Make the navigation smaller.',
                  'Add a login page.',
                  'Change the background to purple.',
                  'Add a player inventory.',
                  'Create a shopping cart.',
                  'Make this work on mobile.',
                ].map((s) => (
                  <div key={s} className="list-row card-tight" style={{ padding: '9px 12px', fontSize: 14 }}>
                    <Icon name="chat" size={15} style={{ color: '#b9a6ff' }} /> {s}
                  </div>
                ))}
              </div>
            </div>
            <div className="card">
              <span className="badge badge-neutral">Live previews</span>
              <h3 style={{ fontSize: 24, marginTop: 14 }}>See it running as it’s built</h3>
              <p className="muted">
                Every generated project runs in a sandboxed preview right inside the editor. Switch device sizes, refresh, or pop the preview out into its own tab.
              </p>
              <ul className="stack" style={{ listStyle: 'none', padding: 0, marginTop: 14, gap: 10 }}>
                {[
                  ['monitor', 'Desktop, tablet and mobile preview frames'],
                  ['refresh', 'Refresh the preview after any change'],
                  ['external', 'Open the preview in a new tab'],
                  ['shield', 'Preview runs isolated from your BuilderAI session'],
                ].map(([icon, text]) => (
                  <li key={text} className="row">
                    <span className="feature-icon" style={{ width: 30, height: 30, marginBottom: 0, borderRadius: 9 }}>
                      <Icon name={icon} size={15} />
                    </span>
                    <span className="muted">{text}</span>
                  </li>
                ))}
              </ul>
              <div className="panel card-tight" style={{ marginTop: 16, padding: 12 }}>
                <div className="row small muted">
                  <Icon name="sparkles" size={14} /> Publishing &amp; AI provider flexibility are built in — publish a snapshot, or connect your own provider key.
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ------------------------------------------------------------ templates */}
        <section className="section" id="templates" style={{ paddingTop: 12 }}>
          <div className="land-wrap">
            <div className="section-head">
              <h2>Start from a template</h2>
              <p>Real, working starters you can open, preview and customise immediately.</p>
            </div>
            <div className="grid-3">
              {templates.length === 0
                ? [1, 2, 3].map((i) => <div key={i} className="card skeleton" style={{ height: 190 }} />)
                : templates.slice(0, 6).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className="card card-hover"
                      style={{ textAlign: 'left', cursor: 'pointer', color: 'inherit', font: 'inherit' }}
                      onClick={() => startTemplate(t)}
                    >
                      <div className="row-between" style={{ marginBottom: 10 }}>
                        <span className="badge badge-neutral" style={{ textTransform: 'none', letterSpacing: 0 }}>
                          <Icon name={TYPE_META[t.type]?.icon || 'globe'} size={12} /> {t.category}
                        </span>
                        <Icon name="arrowRight" size={16} style={{ color: '#b9a6ff' }} />
                      </div>
                      <h3 style={{ marginBottom: 6 }}>{t.name}</h3>
                      <p className="muted small" style={{ margin: 0 }}>{t.description}</p>
                    </button>
                  ))}
            </div>
          </div>
        </section>

        {/* ------------------------------------------------------------ pricing */}
        <section className="section" id="pricing" style={{ paddingTop: 12 }}>
          <div className="land-wrap">
            <div className="section-head">
              <h2>Simple, honest pricing</h2>
              <p>Create an account and start building. No hidden credit counter, no invented plans.</p>
            </div>
            <div className="grid-3">
              <div className="card">
                <span className="badge">BuilderAI AI</span>
                <h3 style={{ fontSize: 22, marginTop: 14 }}>Included</h3>
                <p className="muted">
                  Uses the AI provider configured for this BuilderAI deployment. No credit counter to watch — just sensible daily usage limits to keep the service healthy.
                </p>
                <Link to="/signup" className="btn btn-primary" style={{ width: '100%' }}>
                  Get started free
                </Link>
              </div>
              <div className="card" style={{ borderColor: 'var(--border-strong)' }}>
                <span className="badge badge-ok">Bring Your Own AI</span>
                <h3 style={{ fontSize: 22, marginTop: 14 }}>Your provider, your key</h3>
                <p className="muted">
                  Connect a supported AI provider with your own API key in AI Settings. Keys are encrypted at rest, verified before saving, and never visible in the browser again.
                </p>
                <Link to={user ? '/ai-settings' : '/signup'} className="btn" style={{ width: '100%' }}>
                  {user ? 'Open AI Settings' : 'Create an account'}
                </Link>
              </div>
              <div className="card">
                <span className="badge badge-neutral">Publishing</span>
                <h3 style={{ fontSize: 22, marginTop: 14 }}>Shareable URLs</h3>
                <p className="muted">
                  Publish any project to a public URL from the editor. Projects remain private in your dashboard until you publish, and you can unpublish at any time.
                </p>
                <Link to="/signup" className="btn" style={{ width: '100%' }}>
                  Start building
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* ------------------------------------------------------------ faq */}
        <section className="section" id="faq" style={{ paddingTop: 12 }}>
          <div className="land-wrap" style={{ maxWidth: 860 }}>
            <div className="section-head">
              <h2>Frequently asked questions</h2>
            </div>
            {FAQS.map((f) => (
              <details className="faq" key={f.q}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* ------------------------------------------------------------ final cta */}
        <section className="section" style={{ paddingTop: 12 }}>
          <div className="land-wrap">
            <div
              className="card"
              style={{
                textAlign: 'center',
                padding: '46px 24px',
                background: 'radial-gradient(600px 260px at 50% 0%, rgba(129,87,255,0.28), transparent 70%), linear-gradient(180deg, #151b31, #101526)',
              }}
            >
              <LogoMark size={44} />
              <h2 style={{ fontSize: 'clamp(24px, 3.2vw, 34px)', marginTop: 14 }}>Your ideas. Built with AI.</h2>
              <p className="muted" style={{ maxWidth: 520, margin: '0 auto 20px' }}>
                Start with a prompt, a template or a blank project. BuilderAI handles the scaffolding and lets you refine everything in plain language.
              </p>
              <Link to={user ? '/new' : '/signup'} className="btn btn-primary btn-lg">
                {user ? 'Start a new project' : 'Create your account'} <Icon name="arrowRight" size={17} />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="land-wrap">
          <div className="footer-cols">
            <div>
              <Logo size={28} />
              <p className="small" style={{ marginTop: 12, maxWidth: 280 }}>
                Describe what you imagine. BuilderAI turns your ideas into real websites, games and applications.
              </p>
            </div>
            <div>
              <h4>Product</h4>
              <a href="#features">Features</a>
              <a href="#how-it-works">How it works</a>
              <a href="#templates">Templates</a>
              <a href="#pricing">Pricing</a>
            </div>
            <div>
              <h4>Resources</h4>
              <Link to={user ? '/docs' : '/signup?next=/docs'}>Documentation</Link>
              <Link to={user ? '/docs#support' : '/signup?next=/docs%23support'}>Support</Link>
              <Link to={user ? '/ai-settings' : '/signup'}>AI provider setup</Link>
            </div>
            <div>
              <h4>Legal</h4>
              <Link to="/legal?section=terms">Terms of service</Link>
              <Link to="/legal?section=privacy">Privacy policy</Link>
              <Link to="/legal?section=cookies">Cookie notice</Link>
            </div>
          </div>
          <div className="small" style={{ marginTop: 34, paddingTop: 18, borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
            <span>© {new Date().getFullYear()} BuilderAI — AI application builder.</span>
            <span>BuilderAI runs an AI provider configured by the platform owner, or one you connect your own key to.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
