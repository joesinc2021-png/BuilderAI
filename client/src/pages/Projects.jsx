import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useRouter } from '../router.jsx';
import { api, TYPE_META } from '../api.js';
import { Icon } from '../components/Icons.jsx';
import ProjectCard from '../components/ProjectCard.jsx';
import { useToast } from '../components/ui.jsx';

const FILTERS = [
  { id: 'all', label: 'All projects' },
  { id: 'website', label: 'Websites' },
  { id: 'webapp', label: 'Web apps' },
  { id: 'game', label: 'Games' },
  { id: 'mobile', label: 'Mobile apps' },
];

export default function Projects() {
  const { navigate, query } = useRouter();
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [projects, setProjects] = useState([]);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState(query.get('q') || '');

  const load = useCallback(async () => {
    try {
      const res = await api('/api/projects');
      setProjects(res.projects || []);
    } catch (err) {
      toast(err.message || 'Could not load your projects.', 'err');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    document.title = 'My Projects — BuilderAI';
    load();
  }, [load]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (filter !== 'all' && p.type !== filter) return false;
      if (!q) return true;
      return (
        (p.name || '').toLowerCase().includes(q) ||
        (p.summary || '').toLowerCase().includes(q) ||
        (p.plan?.title || '').toLowerCase().includes(q)
      );
    });
  }, [projects, filter, search]);

  return (
    <div className="wrap" style={{ maxWidth: 1180 }}>
      <div className="page-head">
        <div>
          <h1 style={{ margin: 0, fontSize: 'clamp(24px, 3vw, 32px)' }}>My Projects</h1>
          <p className="muted" style={{ margin: '6px 0 0' }}>
            Every website, game and app you have built with BuilderAI.
          </p>
        </div>
        <Link to="/new" className="btn btn-primary btn-lg">
          <Icon name="plus" size={18} /> New Project
        </Link>
      </div>

      <div className="row-between" style={{ flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
        <div className="cat-row" role="tablist" aria-label="Filter projects by type">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={filter === f.id}
              className={`btn btn-sm ${filter === f.id ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
              <span className="muted" style={{ marginLeft: 6, fontSize: 11.5 }}>
                {f.id === 'all' ? projects.length : projects.filter((p) => p.type === f.id).length}
              </span>
            </button>
          ))}
        </div>
        <div className="row" style={{ gap: 8, minWidth: 220, flex: '0 1 300px' }}>
          <input
            className="input"
            type="search"
            placeholder="Search your projects…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search projects"
          />
        </div>
      </div>

      {loading ? (
        <div className="proj-grid">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="card skeleton" style={{ height: 240 }} />
          ))}
        </div>
      ) : projects.length === 0 ? (
        <div className="card empty-state">
          <div className="empty-art" aria-hidden="true">
            <Icon name="folder" size={34} />
          </div>
          <h2 style={{ margin: '18px 0 8px', fontSize: 21 }}>No projects yet</h2>
          <p className="muted" style={{ maxWidth: 440, margin: '0 auto 20px' }}>
            Describe an idea and BuilderAI will turn it into a working project you can edit and publish.
          </p>
          <Link to="/new" className="btn btn-primary btn-lg">
            <Icon name="sparkles" size={17} /> Create Your First Project
          </Link>
        </div>
      ) : visible.length === 0 ? (
        <div className="card empty-state">
          <h2 style={{ margin: '0 0 8px', fontSize: 20 }}>No matching projects</h2>
          <p className="muted" style={{ margin: '0 0 18px' }}>
            Try a different search term or clear the filter.
          </p>
          <button
            type="button"
            className="btn"
            onClick={() => {
              setSearch('');
              setFilter('all');
            }}
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="proj-grid">
          {visible.map((p) => (
            <ProjectCard
              key={p.id}
              project={p}
              onChanged={() => load()}
              onDeleted={(id) => setProjects((list) => list.filter((x) => x.id !== id))}
            />
          ))}
        </div>
      )}
    </div>
  );
}
