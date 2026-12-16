import React, { useCallback, useState } from 'react';
import { Link, useRouter } from '../router.jsx';
import { api, formatDate } from '../api.js';
import { Icon } from './Icons.jsx';
import { Modal, ProjectThumb, StatusBadge, TypeBadge, useCopy, useOutsideClose, useToast } from './ui.jsx';

export default function ProjectCard({ project, onChanged, onDeleted }) {
  const { navigate } = useRouter();
  const toast = useToast();
  const copy = useCopy();
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const menuRef = useOutsideClose(closeMenu);

  const duplicate = async () => {
    setMenuOpen(false);
    setBusy(true);
    try {
      const res = await api(`/api/projects/${project.id}/duplicate`, { method: 'POST' });
      toast('Project duplicated.', 'ok');
      onChanged?.(res.project);
    } catch (err) {
      toast(err.message || 'Could not duplicate the project.', 'err');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await api(`/api/projects/${project.id}`, { method: 'DELETE' });
      toast('Project deleted.', 'ok');
      setConfirmDelete(false);
      onDeleted?.(project.id);
    } catch (err) {
      toast(err.message || 'Could not delete the project.', 'err');
    } finally {
      setBusy(false);
    }
  };

  const openLink = (e) => e.stopPropagation();

  return (
    <article className="proj-card" style={{ opacity: busy ? 0.7 : 1 }}>
      <Link to={`/editor/${project.id}`} style={{ textDecoration: 'none', color: 'inherit', display: 'block' }}>
        <ProjectThumb project={project} />
      </Link>
      <div className="proj-body">
        <div className="row-between" style={{ gap: 8, marginBottom: 8 }}>
          <TypeBadge type={project.type} />
          <StatusBadge project={project} />
        </div>
        <Link to={`/editor/${project.id}`} style={{ textDecoration: 'none', color: 'inherit' }}>
          <div className="proj-name truncate" title={project.name}>
            {project.name}
          </div>
        </Link>
        <p className="small muted truncate" style={{ margin: '5px 0 12px' }} title={project.summary || ''}>
          {project.summary || `${project.fileCount} files · ready to edit`}
        </p>
        <div className="row-between" style={{ gap: 8 }}>
          <span className="small muted">Modified {formatDate(project.updatedAt)}</span>
          <div className="row" style={{ gap: 6 }}>
            <Link to={`/editor/${project.id}`} className="btn btn-sm btn-primary">
              Open
            </Link>
            <div className="menu-wrap" ref={menuRef}>
              <button
                type="button"
                className="icon-btn"
                aria-label={`More options for ${project.name}`}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((v) => !v)}
                disabled={busy}
              >
                <Icon name="sliders" size={15} />
              </button>
              {menuOpen && (
                <div className="menu" role="menu">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      navigate(`/editor/${project.id}`);
                    }}
                  >
                    <Icon name="edit" size={14} /> Open editor
                  </button>
                  <button type="button" role="menuitem" onClick={duplicate}>
                    <Icon name="copy" size={14} /> Duplicate
                  </button>
                  {project.publicUrl && (
                    <>
                      <a
                        role="menuitem"
                        href={`${window.location.origin}${project.publicUrl}`}
                        target="_blank"
                        rel="noreferrer"
                        onClick={() => setMenuOpen(false)}
                      >
                        <Icon name="external" size={14} /> Open live site
                      </a>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          copy(`${window.location.origin}${project.publicUrl}`, 'Live link copied.');
                        }}
                      >
                        <Icon name="link" size={14} /> Copy live link
                      </button>
                    </>
                  )}
                  <div className="divider" style={{ margin: '4px 0' }} />
                  <button
                    type="button"
                    role="menuitem"
                    className="danger"
                    onClick={() => {
                      setMenuOpen(false);
                      setConfirmDelete(true);
                    }}
                  >
                    <Icon name="trash" size={14} /> Delete project
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {confirmDelete && (
        <Modal
          title="Delete this project?"
          onClose={() => !busy && setConfirmDelete(false)}
          footer={
            <>
              <button type="button" className="btn btn-ghost" onClick={() => setConfirmDelete(false)} disabled={busy}>
                Cancel
              </button>
              <button type="button" className="btn btn-danger" onClick={remove} disabled={busy}>
                {busy ? 'Deleting…' : 'Delete project'}
              </button>
            </>
          }
        >
          <p className="muted" style={{ margin: 0 }}>
            <b>{project.name}</b> and all of its versions, conversations and published link will be permanently removed. This cannot be undone.
          </p>
        </Modal>
      )}
    </article>
  );
}
