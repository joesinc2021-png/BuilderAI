import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { RouterProvider, useRouter, matchPath } from './router.jsx';
import { api } from './api.js';
import { ToastProvider } from './components/ui.jsx';
import { LogoMark } from './components/Icons.jsx';
import Landing from './pages/Landing.jsx';
import { SignIn, SignUp, ForgotPassword, ResetPassword } from './pages/AuthPages.jsx';
import AppShell from './components/AppShell.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Projects from './pages/Projects.jsx';
import Templates from './pages/Templates.jsx';
import AISettings from './pages/AISettings.jsx';
import Docs from './pages/Docs.jsx';
import Account from './pages/Account.jsx';
import NewProject from './pages/NewProject.jsx';
import Editor from './pages/Editor.jsx';
import Legal from './pages/Legal.jsx';

const AuthContext = createContext(null);

export function useAuth() {
  return useContext(AuthContext);
}

function AuthProvider({ children }) {
  const [state, setState] = useState({ user: null, config: null, engine: null, ready: false });

  const refresh = useCallback(async () => {
    try {
      const data = await api('/api/config');
      setState((s) => ({ ...s, user: data.user, config: data, ready: true }));
      if (data.user) {
        try {
          const me = await api('/api/auth/me');
          setState((s) => ({ ...s, user: me.user, engine: me.engine }));
        } catch {
          /* session ended mid-flight */
        }
      }
      return data;
    } catch {
      setState((s) => ({ ...s, ready: true }));
      return null;
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const value = {
    user: state.user,
    config: state.config,
    engine: state.engine,
    ready: state.ready,
    refresh,
    setUser: (user) => setState((s) => ({ ...s, user })),
    setEngine: (engine) => setState((s) => ({ ...s, engine })),
    signOut: async () => {
      try {
        await api('/api/auth/signout', { method: 'POST' });
      } catch {
        /* ignore network error on sign-out */
      }
      setState((s) => ({ ...s, user: null, engine: null }));
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

function RequireAuth({ children }) {
  const { user, ready } = useAuth();
  const { path, search, navigate } = useRouter();
  useEffect(() => {
    if (ready && !user) {
      const next = encodeURIComponent(path + search);
      navigate(`/login?next=${next}`, { replace: true });
    }
  }, [ready, user, path, search, navigate]);
  if (!ready || !user) {
    return (
      <div className="loading-page">
        <div className="row gap-6">
          <LogoMark size={30} />
          <span>Loading BuilderAI…</span>
        </div>
      </div>
    );
  }
  return children;
}

function Redirect({ to }) {
  const { navigate } = useRouter();
  useEffect(() => {
    navigate(to, { replace: true });
  }, [navigate, to]);
  return null;
}

const SHELL_ROUTES = [
  { path: '/dashboard', page: <Dashboard /> },
  { path: '/projects', page: <Projects /> },
  { path: '/templates', page: <Templates /> },
  { path: '/ai-settings', page: <AISettings /> },
  { path: '/docs', page: <Docs /> },
  { path: '/account', page: <Account /> },
];

function Routes() {
  const { path } = useRouter();
  const { user, ready } = useAuth();

  useEffect(() => {
    document.title = 'BuilderAI — Your ideas. Built with AI.';
  }, []);

  if (path === '/' || path === '') return <Landing />;

  if (path === '/login' || path === '/signin') {
    if (ready && user) return <Redirect to="/dashboard" />;
    return <SignIn />;
  }
  if (path === '/signup' || path === '/register') {
    if (ready && user) return <Redirect to="/dashboard" />;
    return <SignUp />;
  }
  if (path === '/forgot') return <ForgotPassword />;
  if (path === '/reset') return <ResetPassword />;
  if (path === '/legal') return <Legal />;

  if (path === '/app' || path === '/home') return <Redirect to="/dashboard" />;
  if (path === '/settings' || path === '/ai') return <Redirect to="/ai-settings" />;
  if (path === '/new') {
    return (
      <RequireAuth>
        <NewProject />
      </RequireAuth>
    );
  }
  const editorMatch = matchPath(path, '/editor/:id');
  if (editorMatch) {
    return (
      <RequireAuth>
        <Editor projectId={editorMatch.id} />
      </RequireAuth>
    );
  }

  for (const r of SHELL_ROUTES) {
    if (path === r.path) {
      return (
        <RequireAuth>
          <AppShell>{r.page}</AppShell>
        </RequireAuth>
      );
    }
  }

  return (
    <div className="loading-page" style={{ flexDirection: 'column', gap: 14, textAlign: 'center', padding: 24 }}>
      <LogoMark size={44} />
      <h2 style={{ margin: 0 }}>Page not found</h2>
      <p className="muted" style={{ maxWidth: 380 }}>
        The page <code className="mono">{path}</code> doesn’t exist. Head back to the homepage or your dashboard.
      </p>
      <div className="row">
        <a className="btn" href="/">
          Back home
        </a>
        <a className="btn btn-primary" href="/dashboard">
          Open dashboard
        </a>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <RouterProvider>
        <AuthProvider>
          <Routes />
        </AuthProvider>
      </RouterProvider>
    </ToastProvider>
  );
}
