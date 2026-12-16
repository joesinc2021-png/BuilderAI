import React, { useEffect } from 'react';
import { Link, useRouter } from '../router.jsx';
import { Logo } from '../components/Icons.jsx';

const SECTIONS = {
  terms: {
    label: 'Terms of service',
    intro: 'These terms describe the rules for using BuilderAI and the projects you create with it.',
    blocks: [
      ['Using the service', 'BuilderAI lets you describe an application idea and generates a working website, browser game or mobile-focused web application that you can preview, edit and publish. You must be old enough to form a binding contract in your jurisdiction to use the service, and you are responsible for keeping your sign-in credentials secure and for all activity under your account.'],
      ['Your content', 'You keep ownership of the prompts, ideas, code and other content you create with BuilderAI. You grant BuilderAI only the limited permission needed to store, process, display and serve your projects so that the features you use — preview, generation, publishing — can work.'],
      ['Acceptable use', 'You must not use BuilderAI to create or publish content that is unlawful, malicious, deceptive or infringing. That includes malware, phishing pages, scams, harassment, or material that violates the rights of others. You must not attempt to break the service’s security, reach other users’ private projects, bypass usage limits or interfere with the platform.'],
      ['AI-generated output', 'Generated code is produced automatically and can contain mistakes. You are responsible for reviewing a project before publishing it and for the way you use it. BuilderAI does not guarantee that generated output is error-free, secure for every purpose or suitable for regulated use cases.'],
      ['Third-party AI providers', 'If you connect your own AI provider, your use of that provider is governed by its own terms and pricing. You are responsible for any charges your provider bills you. BuilderAI stores your key encrypted and uses it only to perform the requests you ask for.'],
      ['Availability and changes', 'We aim to keep BuilderAI available and reliable, but the service is provided “as is” without warranties of uninterrupted or error-free operation. Features may change as the product evolves. We may suspend or terminate accounts that violate these terms.'],
      ['Termination', 'You can stop using BuilderAI and delete your account at any time from Account Settings, which removes your projects and published links. Sections that by their nature should survive termination — such as ownership, disclaimers and limitation of liability — survive.'],
      ['Limitation of liability', 'To the extent permitted by law, BuilderAI is not liable for indirect, incidental or consequential damages arising from your use of the service, including lost profits, data or business opportunities.'],
    ],
  },
  privacy: {
    label: 'Privacy policy',
    intro: 'This policy explains what information BuilderAI stores, why it is needed and how it is protected.',
    blocks: [
      ['What we store', 'Account information: your name, email address, an avatar colour and a hashed password (never the password itself). Project information: project names, types, settings, generated files, versions, conversations and published snapshots. Optional AI configuration: the provider name, model, endpoint and an encrypted API key if you connect your own provider. Session information: a secure cookie that keeps you signed in.'],
      ['How it is used', 'Your information is used only to run the product: authenticating you, keeping projects private to your account, generating and editing code with the AI engine you selected, saving versions and serving published projects. We do not sell personal information and we do not show advertising.'],
      ['Project privacy', 'Projects, files, versions and conversations are scoped to your account on the server. Another signed-in user cannot read or change your projects by guessing a URL or identifier. A project becomes public only after you explicitly publish it, and only as a read-only snapshot.'],
      ['API keys', 'Keys you connect are encrypted before being stored and are never sent back to the browser, written to logs, included in conversations or embedded in generated projects. You can replace or remove a connection at any time, which deletes the stored key.'],
      ['Cookies', 'BuilderAI uses a single essential session cookie to keep you signed in. It is HTTP-only and not readable by browser scripts. Signing out clears it. No advertising or cross-site tracking cookies are used.'],
      ['Data retention and deletion', 'Your data is kept while your account exists. Deleting your account removes your projects, sessions, reset requests and AI settings from the active service and takes your published links offline.'],
      ['Contact', 'Questions about this policy or your data can be sent to the address in the footer of the homepage.'],
    ],
  },
  cookies: {
    label: 'Cookie notice',
    intro: 'BuilderAI keeps its cookie use to the minimum needed to operate a signed-in application.',
    blocks: [
      ['Essential cookie', 'The only cookie BuilderAI sets is its session cookie (builderai_session). It is required to keep you signed in between page loads and to protect your account and private projects from unauthorized access. It is HTTP-only and not accessible to client-side scripts.'],
      ['What we do not use', 'BuilderAI does not set advertising cookies, cross-site tracking pixels or third-party analytics that profile you across websites. Publishing a project does not add cookies to your published site.'],
      ['Managing cookies', 'You can block or clear cookies in your browser, but you will not be able to stay signed in to BuilderAI while the session cookie is blocked. Signing out removes the session cookie.'],
    ],
  },
};

const ORDER = ['terms', 'privacy', 'cookies'];

export function LegalPage() {
  const { query } = useRouter();
  const raw = query.get('section');
  const key = SECTIONS[raw] ? raw : 'terms';
  const section = SECTIONS[key];

  useEffect(() => {
    document.title = `${section.label} — BuilderAI`;
  }, [section.label]);

  return (
    <div className="landing">
      <header className="nav" style={{ position: 'static' }}>
        <div className="nav-inner wrap" style={{ maxWidth: 1040 }}>
          <Link to="/" className="logo" aria-label="BuilderAI home">
            <Logo size={30} />
          </Link>
          <div className="nav-actions">
            <Link to="/" className="btn btn-ghost btn-sm">
              Back to home
            </Link>
            <Link to="/signup" className="btn btn-primary btn-sm">
              Get started
            </Link>
          </div>
        </div>
      </header>

      <main className="wrap" style={{ maxWidth: 1040, padding: '28px 20px 64px' }}>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginBottom: 18 }} role="tablist" aria-label="Legal documents">
          {ORDER.map((k) => (
            <Link key={k} to={`/legal?section=${k}`} className={`btn btn-sm ${key === k ? 'btn-primary' : 'btn-ghost'}`} role="tab" aria-selected={key === k}>
              {SECTIONS[k].label}
            </Link>
          ))}
        </div>

        <article className="card prose" style={{ padding: '28px 32px' }}>
          <span className="eyebrow">Legal</span>
          <h1 style={{ margin: '8px 0 10px', fontSize: 'clamp(24px, 3.4vw, 34px)' }}>{section.label}</h1>
          <p className="muted" style={{ margin: '0 0 8px', fontSize: 15.5 }}>{section.intro}</p>
          {section.blocks.map(([title, body]) => (
            <React.Fragment key={title}>
              <h2 style={{ fontSize: 18, margin: '26px 0 8px' }}>{title}</h2>
              <p style={{ lineHeight: 1.7 }}>{body}</p>
            </React.Fragment>
          ))}
          <p className="field-hint" style={{ marginTop: 26 }}>
            Last updated: version 1.0. This document is provided as product documentation for BuilderAI and is not legal advice.
          </p>
        </article>
      </main>
    </div>
  );
}

export default LegalPage;
