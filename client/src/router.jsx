import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';

const RouterContext = createContext({ path: '/', navigate: () => {}, query: new URLSearchParams() });

export function RouterProvider({ children }) {
  const [loc, setLoc] = useState(() => ({ path: window.location.pathname, search: window.location.search }));

  useEffect(() => {
    const onPop = () => setLoc({ path: window.location.pathname, search: window.location.search });
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((to, { replace = false } = {}) => {
    const url = new URL(to, window.location.origin);
    if (url.pathname + url.search === window.location.pathname + window.location.search) return;
    if (replace) window.history.replaceState({}, '', url.pathname + url.search + url.hash);
    else window.history.pushState({}, '', url.pathname + url.search + url.hash);
    setLoc({ path: url.pathname, search: url.search });
    if (!url.hash) window.scrollTo(0, 0);
  }, []);

  const value = { path: loc.path, search: loc.search, query: new URLSearchParams(loc.search), navigate };
  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>;
}

export function useRouter() {
  return useContext(RouterContext);
}

export function Link({ to, children, className, onClick, ...rest }) {
  const { navigate } = useRouter();
  return (
    <a
      href={to}
      className={className}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        onClick?.(e);
        navigate(to);
      }}
      {...rest}
    >
      {children}
    </a>
  );
}

/** Matches "/app/projects/:id" style patterns against the current path. */
export function matchPath(path, pattern) {
  const p = path.replace(/\/+$/, '') || '/';
  const pat = pattern.replace(/\/+$/, '') || '/';
  const pp = p.split('/');
  const tp = pat.split('/');
  if (pp.length !== tp.length) return null;
  const params = {};
  for (let i = 0; i < tp.length; i++) {
    if (tp[i].startsWith(':')) params[tp[i].slice(1)] = decodeURIComponent(pp[i]);
    else if (tp[i] !== pp[i]) return null;
  }
  return params;
}
