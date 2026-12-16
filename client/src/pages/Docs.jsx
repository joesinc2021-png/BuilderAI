import React, { useEffect } from 'react';
import { Link } from '../router.jsx';
import { Icon } from '../components/Icons.jsx';

const SECTIONS = [
  { id: 'start', title: 'Getting started', icon: 'rocket' },
  { id: 'create', title: 'Creating a project', icon: 'sparkles' },
  { id: 'types', title: 'Project types', icon: 'layers' },
  { id: 'editor', title: 'The editor', icon: 'code' },
  { id: 'ai', title: 'AI modes & providers', icon: 'key' },
  { id: 'publish', title: 'Publishing & sharing', icon: 'external' },
  { id: 'faq', title: 'FAQ', icon: 'book' },
];

function H2({ id, icon, children }) {
  return (
    <h2 id={id} style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '34px 0 12px', fontSize: 19, scrollMarginTop: 24 }}>
      {icon && (
        <span className="feature-icon" style={{ marginBottom: 0, width: 32, height: 32, borderRadius: 10, flex: 'none' }}>
          <Icon name={icon} size={15} />
        </span>
      )}
      {children}
    </h2>
  );
}

const TYPES = [
  { type: 'website', name: 'Website', text: 'Single-page or multi-section sites: business pages, portfolios, landing pages, community hubs. Responsive layout, navigation, forms and SEO metadata.' },
  { type: 'webapp', name: 'Web application', text: 'Interactive tools with state: task boards, stores with carts, dashboards, booking flows, saved progress.' },
  { type: 'game', name: 'Browser game', text: 'Playable games with menus, scoring, levels, pause/restart and sound settings. Good for arcade, puzzle, clicker and simple strategy ideas.' },
  { type: 'mobile', name: 'Mobile application', text: 'Touch-friendly Progressive Web Apps with mobile navigation, installable manifest and offline support. Designed so native packaging can be added later.' },
];

export default function Docs() {
  useEffect(() => {
    document.title = 'Documentation — BuilderAI';
  }, []);

  return (
    <div className="wrap" style={{ maxWidth: 1180 }}>
      <div className="page-head">
        <div>
          <span className="eyebrow">Documentation</span>
          <h1 style={{ margin: '6px 0 0', fontSize: 'clamp(24px, 3vw, 32px)' }}>Build with BuilderAI</h1>
          <p className="muted" style={{ margin: '6px 0 0', maxWidth: 620 }}>
            Everything you need to go from an idea to a published website, game or app.
          </p>
        </div>
        <Link to="/new" className="btn btn-primary">
          <Icon name="plus" size={16} /> New Project
        </Link>
      </div>

      <div className="row" style={{ alignItems: 'flex-start', gap: 20, flexWrap: 'wrap' }}>
        <nav className="card panel" aria-label="Documentation sections" style={{ flex: '0 0 230px', padding: 14, position: 'sticky', top: 18 }}>
          <div className="field-label" style={{ marginBottom: 8 }}>On this page</div>
          <div className="stack" style={{ gap: 2 }}>
            {SECTIONS.map((s) => (
              <a key={s.id} href={`#${s.id}`} className="btn btn-ghost btn-sm" style={{ justifyContent: 'flex-start', width: '100%' }}>
                <Icon name={s.icon} size={14} /> {s.title}
              </a>
            ))}
          </div>
        </nav>

        <article className="card prose grow" style={{ padding: '10px 28px 30px', minWidth: 280 }}>
          <H2 id="start" icon="rocket">Getting started</H2>
          <p>
            BuilderAI turns a plain-language description into a working project with real code. Create an account, open the dashboard and choose <b>New Project</b>. You describe what you want, BuilderAI writes the files, and you can immediately see the result in a live preview.
          </p>
          <ol>
            <li><b>Describe</b> your idea — a sentence or two is enough to begin.</li>
            <li><b>Generate</b> — BuilderAI plans the pages and features, writes the files, checks them and prepares the preview.</li>
            <li><b>Refine</b> — ask for changes in the chat, like “make the navigation smaller” or “add a shopping cart”.</li>
            <li><b>Edit</b> — open any file in the code editor when you want to change it by hand.</li>
            <li><b>Publish</b> — get a shareable link to the live project.</li>
          </ol>

          <H2 id="create" icon="sparkles">Creating a project</H2>
          <p>
            The new-project wizard walks you through four steps: choose a project type, describe the project, add optional settings (name, design style, colours, target devices, main features, preferred technology) and generate.
          </p>
          <p>
            The prompt box validates before anything is generated. Only the description (at least one sentence) is required — every other setting is optional. There are three other ways to start:
          </p>
          <ul>
            <li><b>A template</b> — a working starter from the template catalog you can open and customise.</li>
            <li><b>A blank project</b> — empty starter files you can build out through the chat or code editor.</li>
            <li><b>An AI-generated idea</b> — BuilderAI suggests a ready-to-build concept and places it into the wizard.</li>
          </ul>

          <H2 id="types" icon="layers">Project types</H2>
          <div className="grid-2" style={{ marginTop: 10 }}>
            {TYPES.map((t) => (
              <div key={t.type} className="panel" style={{ padding: 16 }}>
                <div className="row" style={{ gap: 8, marginBottom: 6 }}>
                  <Icon name={{ website: 'globe', webapp: 'layers', game: 'gamepad', mobile: 'phone' }[t.type]} size={16} />
                  <b>{t.name}</b>
                </div>
                <p className="small muted" style={{ margin: 0, lineHeight: 1.6 }}>{t.text}</p>
              </div>
            ))}
          </div>

          <H2 id="editor" icon="code">The editor</H2>
          <p>The editor has three panels side by side:</p>
          <ul>
            <li><b>Left — AI conversation.</b> Your prompt history, the generation progress and the input box. Ask for changes in plain language; BuilderAI understands the existing project and modifies only the files it needs to. You can start a new conversation at any time.</li>
            <li><b>Center — live preview.</b> Preview the running project in desktop, tablet and mobile widths, refresh it, or open it in a new tab. The preview updates after every AI change and every manual save.</li>
            <li><b>Right — files and code.</b> Browse the project files, open one in the code editor with syntax highlighting, and save your manual edits. Validation errors are shown before a save is accepted.</li>
          </ul>
          <p>
            The toolbar shows the project name and save status, undo and redo for your manual code edits, preview, publish and project settings. Every saved change and every AI edit creates a version, and you can restore an earlier version from the version history at any time.
          </p>

          <H2 id="ai" icon="key">AI modes &amp; providers</H2>
          <p>
            BuilderAI supports two AI modes, selectable from <b>AI Settings</b>:
          </p>
          <ul>
            <li><b>BuilderAI AI</b> — uses the AI provider configured by the platform owner. No API key is needed and there is no visible credit counter. Fair-use limits protect the service.</li>
            <li><b>Bring your own AI</b> — connect your own provider (OpenAI, Anthropic, Google Gemini, OpenRouter or any compatible endpoint). Enter an API key, test the connection, choose a model, and change or remove the connection whenever you like.</li>
          </ul>
          <p>
            API keys are encrypted on the server and are never sent to the browser, logs or generated websites. If no provider is configured, projects still build and preview using the <b>Local Starter Engine</b>, a built-in scaffold that handles colour, spacing, naming and simple section edits. Deeper changes require a connected AI provider.
          </p>

          <H2 id="publish" icon="external">Publishing &amp; sharing</H2>
          <p>
            Publishing takes a snapshot of the validated files in your project and gives it a public, shareable URL. The published copy is read-only for visitors and keeps working independently of your edits — visit <b>Publish</b> again to push changes, or unpublish to take the link offline. A project with validation errors cannot be published until they are fixed.
          </p>

          <H2 id="faq" icon="book">FAQ</H2>
          <p><b>Who can see my projects?</b><br />Only you. Every project, conversation and setting is private to your account, and there is no way to open another user’s project by changing a URL or project ID.</p>
          <p><b>Do I need coding experience?</b><br />No. The chat handles everything, but the files and code editor are always available if you want to look inside or make manual edits.</p>
          <p><b>Can I generate native Android or iOS apps?</b><br />BuilderAI generates installable Progressive Web Apps for mobile ideas. Native Android and iOS export is not part of version 1 — the architecture leaves room for it later, but it does not exist yet.</p>
          <p><b>What happens to my manual edits when the AI changes files?</b><br />BuilderAI only replaces the files it needs to change for a request. Your other edits stay intact, and each change is saved as a version you can restore.</p>
          <div className="row" style={{ flexWrap: 'wrap', marginTop: 16 }}>
            <Link to="/templates" className="btn">Browse templates</Link>
            <Link to="/ai-settings" className="btn">AI settings</Link>
            <Link to="/account" className="btn">Account settings</Link>
          </div>
        </article>
      </div>
    </div>
  );
}
