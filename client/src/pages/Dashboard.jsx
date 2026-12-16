import React, { useCallback, useEffect, useState } from 'react';
import { Link, useRouter } from '../router.jsx';
import { useAuth } from '../App.jsx';
import { api, TYPE_META } from '../api.js';
import { Icon } from '../components/Icons.jsx';
import ProjectCard from '../components/ProjectCard.jsx';
import { Modal, Spinner, useToast } from '../components/ui.jsx';

const IDEAS = [
  { type: 'website', title: 'Portfolio site', prompt: 'A modern personal portfolio website with a hero, project showcase, about section and contact form.' },
  { type: 'website', title: 'Coffee shop site', prompt: 'A warm coffee shop website with menu, story, opening hours, location and a contact section.' },
  { type: 'webapp', title: 'Task board', prompt: 'A productivity task board web app with columns for todo, doing and done, add and delete tasks, and saved progress.' },
  { type: 'webapp', title: 'Online store', prompt: 'A small online store web application with product grid, shopping cart, quantity controls and checkout summary.' },
  { type: 'game', title: 'Arcade clicker', prompt: 'A fast arcade clicker game with a score, timer, upgrades shop, levels and a restart button.' },
  { type: 'game', title: 'Memory puzzle', prompt: 'A relaxing browser memory puzzle game with levels, score, move counter and sound settings.' },
  { type: 'mobile', title: 'Habit tracker', prompt: 'A mobile habit tracker app with a daily checklist, streaks, weekly summary and touch-friendly navigation.' },
  { type: 'mobile', title: 'Travel companion', prompt: 'A mobile travel companion app with trip itinerary, packing checklist, budget summary and offline support.' },
];

function pickIdea() {
  return IDEAS[Math.floor(Math.random() * IDEAS.length)];
}

function QuickCard({ icon, title, text, onClick }) {
  return (
    <button
      type="button"
      className="card card-hover"
      onClick={onClick}
      style={{ textAlign: 'left', cursor: 'pointer', color: 'inherit', font: 'inherit', display: 'flex', gap: 14, alignItems: 'flex-start', padding: 18 }}
    >
      <span className="feature-icon" style={{ marginBottom: 0, flex: 'none', width: 38, height: 38, borderRadius: 11 }}>
        <Icon name={icon} size={18} />
      </span>
      <span className="grow" style={{ minWidth: 0 }}>
        <span style={{ display: 'block', fontWeight: 650, fontSize: 15.5, marginBottom: 3 }}>{title}</span>
        <span className="small muted">{text}</span>
      </span>
    </button>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const { navigate } = useRouter();
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [projects, setProjects] = useState([]);
  const [creatingBlank, setCreatingBlank] = useState(false);
  const [idea, setIdea] = useState(null);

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
    document.title = 'Dashboard — BuilderAI';
    load();
  }, [load]);

  const startBlank = async (type = 'website') => {
    setCreatingBlank(type);
    try {
      const res = await api('/api/projects', { method: 'POST', body: { type, name: 'Untitled project' } });
      const id = res.project?.id;
      if (!id) throw new Error('The project could not be created.');
      navigate(`/editor/${id}`);
    } catch (err) {
      toast(err.message || 'Could not start a blank project.', 'err');
      setCreatingBlank(false);
    }
  };

  const startIdea = (type) => {
    const selected = IDEAS.filter((i) => i.type === type);
    setIdea(selected[Math.floor(Math.random() * selected.length)] || pickIdea());
  };

  const firstName = (user?.name || '').trim().split(/\s+/)[0];
  const recent = projects.slice(0, 6);

  return (
    <div className="wrap" style={{ maxWidth: 1180 }}>
      <div className="page-head">
        <div>
          <h1 style={{ margin: 0, fontSize: 'clamp(24px, 3vw, 32px)' }}>
            Welcome back{firstName ? `, ${firstName}` : '!'}
          </h1>
          <p className="muted" style={{ margin: '6px 0 0' }}>
            {projects.length === 0
              ? 'Your workspace is ready. Describe an idea and BuilderAI will build it.'
              : `You have ${projects.length} project${projects.length === 1 ? '' : 's'}. Pick one up or start something new.`}
          </p>
        </div>
        <Link to="/new" className="btn btn-primary btn-lg">
          <Icon name="plus" size={18} /> New Project
        </Link>
      </div>

      {loading ? (
        <div className="proj-grid">
          {[1, 2, 3].map((i) => (
            <div key={i} className="card skeleton" style={{ height: 240 }} />
          ))}
        </div>
      ) : projects.length === 0 ? (
        <section className="card empty-state" style={{ marginBottom: 30 }}>
          <div className="empty-art" aria-hidden="true">
            <Icon name="sparkles" size={34} />
          </div>
          <h2 style={{ margin: '18px 0 8px', fontSize: 22 }}>No projects yet — let’s build your first one</h2>
          <p className="muted" style={{ maxWidth: 460, margin: '0 auto 22px' }}>
            Start from a description, a template or a blank project. BuilderAI creates the files, opens a live preview and lets you refine everything in plain language.
          </p>
          <div className="row" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link to="/new" className="btn btn-primary btn-lg">
              <Icon name="sparkles" size={17} /> Create Your First Project
            </Link>
            <Link to="/templates" className="btn btn-lg">
              <Icon name="template" size={17} /> Browse templates
            </Link>
          </div>
        </section>
      ) : (
        <section style={{ marginBottom: 34 }}>
          <div className="row-between" style={{ marginBottom: 14 }}>
            <h2 style={{ margin: 0, fontSize: 19 }}>Recent Projects</h2>
            {projects.length > recent.length && (
              <Link to="/projects" className="btn btn-sm btn-ghost">
                View all <Icon name="arrowRight" size={14} />
              </Link>
            )}
          </div>
          <div className="proj-grid">
            {recent.map((p) => (
              <ProjectCard
                key={p.id}
                project={p}
                onChanged={() => load()}
                onDeleted={(id) => setProjects((list) => list.filter((x) => x.id !== id))}
              />
            ))}
          </div>
        </section>
      )}

      <section style={{ marginBottom: 34 }}>
        <h2 style={{ margin: '0 0 14px', fontSize: 19 }}>Create Something New</h2>
        <div className="grid-3">
          <Link to="/new?type=website" className="card card-hover" style={{ textDecoration: 'none', color: 'inherit', padding: 22 }}>
            <div className="feature-icon" style={{ width: 42, height: 42, borderRadius: 12 }}>
              <Icon name="globe" size={21} />
            </div>
            <h3 style={{ margin: '4px 0 6px' }}>Create a Website</h3>
            <p className="muted small" style={{ margin: 0 }}>
              Business sites, portfolios, landing pages and community hubs — responsive and ready to publish.
            </p>
            <span className="small" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 14, color: '#b9a6ff', fontWeight: 600 }}>
              Start with a description <Icon name="arrowRight" size={14} />
            </span>
          </Link>
          <Link to="/new?type=game" className="card card-hover" style={{ textDecoration: 'none', color: 'inherit', padding: 22 }}>
            <div className="feature-icon" style={{ width: 42, height: 42, borderRadius: 12 }}>
              <Icon name="gamepad" size={21} />
            </div>
            <h3 style={{ margin: '4px 0 6px' }}>Create a Game</h3>
            <p className="muted small" style={{ margin: 0 }}>
              Playable browser games with menus, scoring, levels, sound settings and restart controls.
            </p>
            <span className="small" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 14, color: '#b9a6ff', fontWeight: 600 }}>
              Pick a game concept <Icon name="arrowRight" size={14} />
            </span>
          </Link>
          <Link to="/new?type=mobile" className="card card-hover" style={{ textDecoration: 'none', color: 'inherit', padding: 22 }}>
            <div className="feature-icon" style={{ width: 42, height: 42, borderRadius: 12 }}>
              <Icon name="phone" size={21} />
            </div>
            <h3 style={{ margin: '4px 0 6px' }}>Create a Mobile App</h3>
            <p className="muted small" style={{ margin: 0 }}>
              Installable Progressive Web Apps with mobile navigation, touch interactions and offline support.
            </p>
            <span className="small" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginTop: 14, color: '#b9a6ff', fontWeight: 600 }}>
              Design a mobile app <Icon name="arrowRight" size={14} />
            </span>
          </Link>
        </div>
      </section>

      <section>
        <h2 style={{ margin: '0 0 14px', fontSize: 19 }}>Quick Start</h2>
        <div className="grid-3">
          <QuickCard
            icon="code"
            title="A blank project"
            text="Start with empty starter files and build it your way — by chatting with AI or editing code directly."
            onClick={() => startBlank('website')}
          />
          <QuickCard
            icon="template"
            title="A template"
            text="Open a working starter from the template catalog: portfolio, store, puzzle game, habit tracker and more."
            onClick={() => navigate('/templates')}
          />
          <QuickCard
            icon="sparkles"
            title="An AI-generated idea"
            text="Let BuilderAI suggest a ready-to-build concept and generate it for you right away."
            onClick={() => startIdea('webapp')}
          />
        </div>
        {creatingBlank && (
          <p className="small muted row" style={{ marginTop: 12 }}>
            <Spinner size={13} /> Creating your blank project…
          </p>
        )}
      </section>

      {idea && (
        <Modal
          title="AI-generated idea"
          onClose={() => setIdea(null)}
          footer={
            <>
              <button type="button" className="btn btn-ghost" onClick={() => setIdea(pickIdea())}>
                <Icon name="refresh" size={15} /> Another idea
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setIdea(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => navigate(`/new?type=${idea.type}&prompt=${encodeURIComponent(idea.prompt)}`)}
              >
                Build this idea <Icon name="arrowRight" size={15} />
              </button>
            </>
          }
        >
          <div className="row" style={{ gap: 8, marginBottom: 10 }}>
            <span className="badge badge-neutral" style={{ textTransform: 'none', letterSpacing: 0 }}>
              <Icon name={TYPE_META[idea.type]?.icon || 'sparkles'} size={12} /> {TYPE_META[idea.type]?.label || idea.type}
            </span>
            <span className="badge">{idea.title}</span>
          </div>
          <p className="muted" style={{ margin: 0 }}>{idea.prompt}</p>
        </Modal>
      )}
    </div>
  );
}
