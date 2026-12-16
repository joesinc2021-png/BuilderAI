import React, { useState } from 'react';
import { Link, useRouter } from '../router.jsx';
import { useAuth } from '../App.jsx';
import { Icon, Logo } from './Icons.jsx';
import { Avatar, useToast } from './ui.jsx';

const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: 'dashboard' },
  { to: '/projects', label: 'My Projects', icon: 'folder' },
  { to: '/templates', label: 'Templates', icon: 'template' },
  { to: '/ai-settings', label: 'AI Settings', icon: 'sparkles' },
  { to: '/docs', label: 'Documentation', icon: 'book' },
  { to: '/account', label: 'Account Settings', icon: 'user' },
];

export default function AppShell({ children }) {
  const { path, navigate } = useRouter();
  const { user, engine, signOut } = useAuth();
  const toast = useToast();
  const [navOpen, setNavOpen] = useState(false);

  const active = (to) => path === to || (to !== '/dashboard' && path.startsWith(`${to}/`));

  return (
    <div className="app-shell">
      <aside className="sidebar" aria-label="Main navigation">
        <div className="sidebar-brand">
          <Link to="/dashboard" onClick={() => setNavOpen(false)} style={{ textDecoration: 'none' }}>
            <Logo size={30} />
          </Link>
        </div>
        <button
          className="btn btn-sm btn-ghost nav-burger"
          style={{ display: 'none' }}
          onClick={() => setNavOpen((v) => !v)}
          aria-label="Toggle navigation"
        >
          Menu
        </button>
        <nav className="stack gap-6" style={{ gap: 4 }}>
          {NAV.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={`side-link ${active(item.to) ? 'active' : ''}`}
              aria-current={active(item.to) ? 'page' : undefined}
            >
              <Icon name={item.icon} size={17} />
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="sidebar-foot">
          {engine && (
            <div className="small muted" style={{ padding: '0 8px 8px', display: 'flex', alignItems: 'center', gap: 6 }}>
              <span
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: '50%',
                  background: engine.mode === 'local' || engine.mode === 'invalid' ? '#ffb454' : '#2fd18b',
                  flex: 'none',
                }}
              />
              <span className="truncate" title={engine.label}>
                {engine.mode === 'local' ? 'Local Starter Engine' : engine.mode === 'invalid' ? 'AI provider needs attention' : engine.label}
              </span>
            </div>
          )}
          <div className="user-chip">
            <Avatar user={user} size={32} />
            <div className="grow" style={{ minWidth: 0 }}>
              <div className="truncate" style={{ fontSize: 13.5, fontWeight: 600 }}>
                {user?.name || 'Account'}
              </div>
              <div className="truncate small muted">{user?.email}</div>
            </div>
            <button
              className="icon-btn"
              title="Sign out"
              aria-label="Sign out"
              onClick={async () => {
                await signOut();
                toast('Signed out.', 'ok');
                navigate('/');
              }}
            >
              <Icon name="logout" size={17} />
            </button>
          </div>
        </div>
      </aside>
      <main className="app-main">{children}</main>
    </div>
  );
}
