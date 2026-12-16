import React, { useEffect, useState } from 'react';
import { Link, useRouter } from '../router.jsx';
import { useAuth } from '../App.jsx';
import { api } from '../api.js';
import { Icon, Logo, LogoMark, GoogleIcon } from '../components/Icons.jsx';

export function safeNext(raw) {
  if (!raw) return null;
  let value = String(raw);
  // Signup links may carry a "next" query value; keep it local-only.
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return null;
  if (value.startsWith('/login') || value.startsWith('/signup') || value.startsWith('/reset') || value.startsWith('/forgot')) return null;
  return value;
}

function AuthLayout({ title, subtitle, children, sideTitle, sideText }) {
  return (
    <div className="auth-page">
      <div className="auth-card-wrap">
        <div className="auth-card">
          <Link to="/" style={{ textDecoration: 'none', display: 'inline-block', marginBottom: 26 }}>
            <Logo size={32} />
          </Link>
          <h1>{title}</h1>
          {subtitle && <p className="muted" style={{ marginBottom: 22 }}>{subtitle}</p>}
          {children}
        </div>
      </div>
      <aside className="auth-aside">
        <LogoMark size={44} />
        <h2 style={{ marginTop: 20 }}>{sideTitle}</h2>
        <p style={{ color: '#bcc2d6', fontSize: 16, maxWidth: 430 }}>{sideText}</p>
        <ul className="stack" style={{ listStyle: 'none', padding: 0, marginTop: 22, gap: 12 }}>
          {[
            ['sparkles', 'Describe an idea and get a working project'],
            ['monitor', 'Live preview with desktop, tablet and mobile frames'],
            ['code', 'Real code editor and version history'],
            ['rocket', 'One-click publishing to a shareable URL'],
          ].map(([icon, text]) => (
            <li key={text} className="row" style={{ color: '#cfd4e6', fontSize: 14.5 }}>
              <span className="feature-icon" style={{ width: 30, height: 30, marginBottom: 0, borderRadius: 9 }}>
                <Icon name={icon} size={15} />
              </span>
              {text}
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}

function OAuthNotice({ oauth }) {
  if (!oauth) return null;
  const map = {
    unavailable: 'Google sign-in is not configured on this server. Use your email and password instead.',
    state: 'Google sign-in could not be verified (expired request). Please try again.',
    token: 'Google sign-in failed while exchanging the authorization code. Please try again.',
    profile: 'We could not read your Google profile. Please try again.',
    email: 'Your Google account email is not verified, so it cannot be used to sign in.',
    network: 'Google sign-in could not reach Google. Please try again.',
  };
  return <div className="form-error" style={{ marginBottom: 14 }}>{map[oauth] || 'Google sign-in failed. Please try again.'}</div>;
}

function GoogleButton({ next }) {
  const { config } = useAuth();
  const available = Boolean(config?.googleAuth);
  if (!available) return null;
  return (
    <>
      <button
        type="button"
        className="btn oauth-btn"
        style={{ marginBottom: 4 }}
        onClick={() => {
          const url = next ? `/api/auth/google?next=${encodeURIComponent(next)}` : '/api/auth/google';
          window.location.href = url;
        }}
      >
        <GoogleIcon size={18} /> Continue with Google
      </button>
      <div className="or-row">or use email</div>
    </>
  );
}

// ------------------------------------------------------------------ sign in

export function SignIn() {
  const { setUser, setEngine } = useAuth();
  const { navigate, query } = useRouter();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const oauth = query.get('oauth');
  const next = safeNext(query.get('next'));

  useEffect(() => {
    document.title = 'Sign in — BuilderAI';
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.email.trim() || !form.password) {
      setError('Enter your email and password to continue.');
      return;
    }
    setBusy(true);
    try {
      const res = await api('/api/auth/signin', { method: 'POST', body: form });
      setUser(res.user);
      setEngine(res.engine);
      navigate(next || '/dashboard', { replace: true });
    } catch (err) {
      setError(err.message || 'Could not sign in.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to open your dashboard, projects and live previews."
      sideTitle="Pick up where you left off"
      sideText="Your projects, AI conversations and versions are saved to your account — continue building from any device."
    >
      <OAuthNotice oauth={oauth} />
      <GoogleButton next={next} />
      <form className="stack" onSubmit={submit} noValidate>
        {error && <div className="form-error" role="alert">{error}</div>}
        <div className="field">
          <label className="field-label" htmlFor="signin-email">Email</label>
          <input
            id="signin-email"
            className="input"
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="you@example.com"
            required
          />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="signin-password">Password</label>
          <input
            id="signin-password"
            className="input"
            type="password"
            autoComplete="current-password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            placeholder="Your password"
            required
          />
        </div>
        <div className="row-between">
          <Link to="/forgot" className="small">Forgot password?</Link>
        </div>
        <button className="btn btn-primary btn-lg" type="submit" disabled={busy} style={{ width: '100%', marginTop: 4 }}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
      <p className="small muted" style={{ marginTop: 20, textAlign: 'center' }}>
        New to BuilderAI? <Link to={next ? `/signup?next=${encodeURIComponent(next)}` : '/signup'}>Create an account</Link>
      </p>
    </AuthLayout>
  );
}

// ------------------------------------------------------------------ sign up

export function SignUp() {
  const { setUser, setEngine } = useAuth();
  const { navigate, query } = useRouter();
  const next = safeNext(query.get('next'));
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Carry landing prompt / template / type through signup to the project wizard.
  const carry = new URLSearchParams();
  for (const key of ['prompt', 'type', 'template', 'next']) {
    if (query.get(key)) carry.set(key, query.get(key));
  }
  const forwardQuery = carry.toString();

  useEffect(() => {
    document.title = 'Create your account — BuilderAI';
    if (next) {
      // next may hold prompt and type from the landing page
      const [path, search] = next.split('?');
      if (path === '/new' && search) {
        const p = new URLSearchParams(search);
        for (const key of ['prompt', 'type', 'template']) {
          if (p.get(key) && !carry.get(key)) carry.set(key, p.get(key));
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.email.trim()) return setError('Enter your email address.');
    if (form.password.length < 8) return setError('Password must be at least 8 characters long.');
    if (!/[A-Za-z]/.test(form.password) || !/[0-9]/.test(form.password)) {
      return setError('Password must include at least one letter and one number.');
    }
    if (form.password !== form.confirm) return setError('The passwords do not match.');
    setBusy(true);
    try {
      const res = await api('/api/auth/signup', {
        method: 'POST',
        body: { name: form.name.trim(), email: form.email.trim(), password: form.password },
      });
      setUser(res.user);
      setEngine(res.engine);
      const q = forwardQuery ? `?${forwardQuery}` : '';
      navigate(next || `/dashboard${q}`, { replace: true });
    } catch (err) {
      setError(err.message || 'Could not create your account.');
    } finally {
      setBusy(false);
    }
  };

  const loginLink = `/login?next=${encodeURIComponent(next || '/dashboard')}`;

  return (
    <AuthLayout
      title="Create your BuilderAI account"
      subtitle="Start building websites, games and apps from a simple description."
      sideTitle="Turn ideas into working apps"
      sideText="Describe what you imagine. BuilderAI plans it, writes it, previews it and lets you keep building in plain language."
    >
      <OAuthNotice oauth={query.get('oauth')} />
      <GoogleButton next={next} />
      <form className="stack" onSubmit={submit} noValidate>
        {error && <div className="form-error" role="alert">{error}</div>}
        <div className="field">
          <label className="field-label" htmlFor="signup-name">Name</label>
          <input
            id="signup-name"
            className="input"
            autoComplete="name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Your name"
            maxLength={80}
          />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="signup-email">Email</label>
          <input
            id="signup-email"
            className="input"
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="you@example.com"
            required
          />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="signup-password">Password</label>
          <input
            id="signup-password"
            className="input"
            type="password"
            autoComplete="new-password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            placeholder="At least 8 characters, letters and numbers"
            required
          />
          <span className="field-hint">Use at least 8 characters with a letter and a number.</span>
        </div>
        <div className="field">
          <label className="field-label" htmlFor="signup-confirm">Confirm password</label>
          <input
            id="signup-confirm"
            className="input"
            type="password"
            autoComplete="new-password"
            value={form.confirm}
            onChange={(e) => setForm({ ...form, confirm: e.target.value })}
            placeholder="Repeat your password"
            required
          />
        </div>
        <button className="btn btn-primary btn-lg" type="submit" disabled={busy} style={{ width: '100%', marginTop: 4 }}>
          {busy ? 'Creating account…' : 'Create account'}
        </button>
      </form>
      <p className="small muted" style={{ marginTop: 20, textAlign: 'center' }}>
        Already have an account? <Link to={loginLink}>Sign in</Link>
      </p>
    </AuthLayout>
  );
}

// ------------------------------------------------------------------ forgot password

export function ForgotPassword() {
  const { navigate } = useRouter();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    document.title = 'Reset your password — BuilderAI';
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim()) return setError('Enter the email address for your account.');
    setBusy(true);
    try {
      const res = await api('/api/auth/forgot', { method: 'POST', body: { email: email.trim() } });
      setResult(res);
    } catch (err) {
      setError(err.message || 'Could not request a reset code.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      title="Reset your password"
      sideTitle="Locked out? We can help."
      sideText="Request a 6-digit reset code for your account email, then choose a new password. Codes expire after 30 minutes."
    >
      {result ? (
        <div className="stack">
          <div className="form-success">{result.message}</div>
          {result.mailConfigured === false && (
            <p className="small muted">
              Email delivery is not configured on this server, so the administrator can find the code in the server log. If you run BuilderAI yourself, configure SMTP settings to deliver codes by email.
            </p>
          )}
          <div className="row" style={{ gap: 10 }}>
            <button
              className="btn btn-primary"
              type="button"
              onClick={() => navigate(`/reset?email=${encodeURIComponent(email.trim())}`)}
            >
              Enter the reset code <Icon name="arrowRight" size={16} />
            </button>
            <button className="btn btn-ghost" type="button" onClick={() => setResult(null)}>
              Use a different email
            </button>
          </div>
        </div>
      ) : (
        <form className="stack" onSubmit={submit} noValidate>
          {error && <div className="form-error" role="alert">{error}</div>}
          <div className="field">
            <label className="field-label" htmlFor="forgot-email">Email</label>
            <input
              id="forgot-email"
              className="input"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
            />
          </div>
          <button className="btn btn-primary btn-lg" type="submit" disabled={busy} style={{ width: '100%' }}>
            {busy ? 'Sending request…' : 'Send reset code'}
          </button>
        </form>
      )}
      <p className="small muted" style={{ marginTop: 20, textAlign: 'center' }}>
        Remembered it? <Link to="/login">Back to sign in</Link>
      </p>
    </AuthLayout>
  );
}

// ------------------------------------------------------------------ reset password

export function ResetPassword() {
  const { setUser, setEngine } = useAuth();
  const { navigate, query } = useRouter();
  const [form, setForm] = useState({ email: query.get('email') || '', code: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    document.title = 'Choose a new password — BuilderAI';
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.email.trim()) return setError('Enter your account email.');
    if (!/^\d{6}$/.test(form.code.trim())) return setError('Enter the 6-digit reset code.');
    if (form.password.length < 8) return setError('Password must be at least 8 characters long.');
    if (!/[A-Za-z]/.test(form.password) || !/[0-9]/.test(form.password)) {
      return setError('Password must include at least one letter and one number.');
    }
    if (form.password !== form.confirm) return setError('The passwords do not match.');
    setBusy(true);
    try {
      const res = await api('/api/auth/reset', {
        method: 'POST',
        body: { email: form.email.trim(), code: form.code.trim(), password: form.password },
      });
      setUser(res.user);
      setEngine(res.engine);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.message || 'Could not reset your password.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      title="Choose a new password"
      subtitle="Enter the 6-digit code from your reset request and your new password."
      sideTitle="Get back to building"
      sideText="After resetting your password you’ll be signed in automatically and can reopen your projects."
    >
      <form className="stack" onSubmit={submit} noValidate>
        {error && <div className="form-error" role="alert">{error}</div>}
        <div className="field">
          <label className="field-label" htmlFor="reset-email">Email</label>
          <input
            id="reset-email"
            className="input"
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="you@example.com"
            required
          />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="reset-code">6-digit reset code</label>
          <input
            id="reset-code"
            className="input mono"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value.replace(/\D/g, '') })}
            placeholder="123456"
            required
          />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="reset-password">New password</label>
          <input
            id="reset-password"
            className="input"
            type="password"
            autoComplete="new-password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            placeholder="At least 8 characters, letters and numbers"
            required
          />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="reset-confirm">Confirm new password</label>
          <input
            id="reset-confirm"
            className="input"
            type="password"
            autoComplete="new-password"
            value={form.confirm}
            onChange={(e) => setForm({ ...form, confirm: e.target.value })}
            placeholder="Repeat your new password"
            required
          />
        </div>
        <button className="btn btn-primary btn-lg" type="submit" disabled={busy} style={{ width: '100%', marginTop: 4 }}>
          {busy ? 'Updating password…' : 'Update password & sign in'}
        </button>
      </form>
      <p className="small muted" style={{ marginTop: 20, textAlign: 'center' }}>
        Need a code? <Link to="/forgot">Request a new one</Link> · <Link to="/login">Back to sign in</Link>
      </p>
    </AuthLayout>
  );
}
