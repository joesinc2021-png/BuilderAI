import React, { useEffect, useState } from 'react';
import { useAuth } from '../App.jsx';
import { useRouter } from '../router.jsx';
import { api, formatDate } from '../api.js';
import { Icon } from '../components/Icons.jsx';
import { Avatar, Field, Modal, Spinner, useToast } from '../components/ui.jsx';

const COLORS = ['#8157FF', '#4B9DFF', '#2FD18B', '#FF7A59', '#FFC857', '#E879F9', '#38BDF8', '#F472B6'];

export default function Account() {
  const { user, setUser, refresh, signOut } = useAuth();
  const { navigate } = useRouter();
  const toast = useToast();

  const [name, setName] = useState(user?.name || '');
  const [color, setColor] = useState(user?.avatarColor || COLORS[0]);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordOk, setPasswordOk] = useState('');

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    document.title = 'Account Settings — BuilderAI';
  }, []);

  useEffect(() => {
    setName(user?.name || '');
    setColor(user?.avatarColor || COLORS[0]);
  }, [user?.name, user?.avatarColor]);

  const saveProfile = async (e) => {
    e.preventDefault();
    setProfileError('');
    if (!name.trim()) {
      setProfileError('Name cannot be empty.');
      return;
    }
    setSavingProfile(true);
    try {
      const res = await api('/api/auth/profile', { method: 'PATCH', body: { name: name.trim(), avatarColor: color } });
      setUser(res.user);
      toast('Profile updated.', 'ok');
    } catch (err) {
      setProfileError(err.message || 'Could not update your profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordOk('');
    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      setPasswordError('Use a password of at least 8 characters that includes a letter and a number.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('The new password and confirmation do not match.');
      return;
    }
    setSavingPassword(true);
    try {
      await api('/api/auth/password', {
        method: 'POST',
        body: { currentPassword, newPassword },
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordOk('Password updated. Other devices have been signed out.');
      toast('Password updated.', 'ok');
    } catch (err) {
      setPasswordError(err.message || 'Could not update your password.');
    } finally {
      setSavingPassword(false);
    }
  };

  const deleteAccount = async () => {
    setDeleteError('');
    setDeleting(true);
    try {
      await api('/api/auth/account', { method: 'DELETE', body: { password: deletePassword } });
      setDeleteOpen(false);
      await signOut();
      navigate('/', { replace: true });
    } catch (err) {
      setDeleteError(err.message || 'Could not delete your account.');
      setDeleting(false);
    }
  };

  return (
    <div className="wrap" style={{ maxWidth: 920 }}>
      <div className="page-head">
        <div>
          <span className="eyebrow">Account Settings</span>
          <h1 style={{ margin: '6px 0 0', fontSize: 'clamp(24px, 3vw, 32px)' }}>Your profile &amp; security</h1>
          <p className="muted" style={{ margin: '6px 0 0' }}>
            Manage your name, avatar and password.
          </p>
        </div>
      </div>

      {/* Profile */}
      <section className="card" style={{ padding: 22, marginBottom: 18 }}>
        <div className="row-between" style={{ gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 18 }}>Profile</h2>
            <p className="small muted" style={{ margin: '4px 0 0' }}>This is how you appear inside your workspace.</p>
          </div>
          <Avatar user={{ ...user, name, avatarColor: color }} size={54} />
        </div>

        {profileError && (
          <div className="form-error" role="alert">
            <Icon name="alert" size={15} /> {profileError}
          </div>
        )}

        <form onSubmit={saveProfile} style={{ display: 'grid', gap: 16 }}>
          <div className="grid-2" style={{ gap: 16 }}>
            <Field label="Full name" htmlFor="profile-name">
              <input
                id="profile-name"
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={80}
                autoComplete="name"
              />
            </Field>
            <Field label="Email address" hint="Your sign-in email can’t be changed." htmlFor="profile-email">
              <input id="profile-email" className="input" value={user?.email || ''} disabled readOnly />
            </Field>
          </div>

          <div>
            <div className="field-label" style={{ marginBottom: 8 }}>Avatar colour</div>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }} role="radiogroup" aria-label="Avatar colour">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={color.toLowerCase() === c.toLowerCase()}
                  aria-label={`Avatar colour ${c}`}
                  onClick={() => setColor(c)}
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 999,
                    background: c,
                    border: color.toLowerCase() === c.toLowerCase() ? '2px solid #fff' : '2px solid rgba(255,255,255,0.16)',
                    boxShadow: color.toLowerCase() === c.toLowerCase() ? `0 0 0 3px ${c}55` : 'none',
                    cursor: 'pointer',
                    padding: 0,
                  }}
                />
              ))}
            </div>
          </div>

          <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
            <button type="submit" className="btn btn-primary" disabled={savingProfile}>
              {savingProfile ? <Spinner size={14} /> : <Icon name="save" size={15} />}
              {savingProfile ? 'Saving…' : 'Save profile'}
            </button>
            <span className="field-hint" style={{ alignSelf: 'center' }}>
              Member since {formatDate(user?.createdAt)}
            </span>
          </div>
        </form>
      </section>

      {/* Password */}
      <section className="card" style={{ padding: 22, marginBottom: 18 }}>
        <h2 style={{ margin: '0 0 4px', fontSize: 18 }}>Password</h2>
        <p className="small muted" style={{ margin: '0 0 16px' }}>
          Choose a new password for signing in. Changing it signs out your other sessions.
        </p>

        {passwordError && (
          <div className="form-error" role="alert">
            <Icon name="alert" size={15} /> {passwordError}
          </div>
        )}
        {passwordOk && (
          <div className="form-success" role="status">
            <Icon name="check" size={15} /> {passwordOk}
          </div>
        )}

        <form onSubmit={savePassword} style={{ display: 'grid', gap: 16 }}>
          <Field label="Current password" hint="Leave blank if you created your account with Google." htmlFor="pw-current">
            <input
              id="pw-current"
              className="input"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              autoComplete="current-password"
            />
          </Field>
          <div className="grid-2" style={{ gap: 16 }}>
            <Field label="New password" hint="At least 8 characters, with a letter and a number." htmlFor="pw-new">
              <input
                id="pw-new"
                className="input"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
              />
            </Field>
            <Field label="Confirm new password" htmlFor="pw-confirm">
              <input
                id="pw-confirm"
                className="input"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
              />
            </Field>
          </div>
          <div>
            <button type="submit" className="btn btn-primary" disabled={savingPassword}>
              {savingPassword ? <Spinner size={14} /> : <Icon name="shield" size={15} />}
              {savingPassword ? 'Updating…' : 'Update password'}
            </button>
          </div>
        </form>
      </section>

      {/* Danger zone */}
      <section className="card" style={{ padding: 22, borderColor: 'rgba(255,93,108,0.32)' }}>
        <h2 style={{ margin: '0 0 4px', fontSize: 18, color: 'var(--error)' }}>Delete account</h2>
        <p className="small muted" style={{ margin: '0 0 14px', maxWidth: 560 }}>
          Permanently deletes your account, all of your projects, versions, conversations and AI settings. Published links stop working. This cannot be undone.
        </p>
        <button type="button" className="btn btn-danger" onClick={() => { setDeleteError(''); setDeletePassword(''); setDeleteOpen(true); }}>
          <Icon name="trash" size={15} /> Delete my account…
        </button>
      </section>

      {deleteOpen && (
        <Modal
          title="Delete your BuilderAI account?"
          onClose={() => !deleting && setDeleteOpen(false)}
          footer={
            <>
              <button type="button" className="btn btn-ghost" onClick={() => setDeleteOpen(false)} disabled={deleting}>
                Cancel
              </button>
              <button type="button" className="btn btn-danger" onClick={deleteAccount} disabled={deleting}>
                {deleting ? <Spinner size={14} /> : <Icon name="trash" size={14} />}
                {deleting ? 'Deleting…' : 'Delete account permanently'}
              </button>
            </>
          }
        >
          {deleteError && (
            <div className="form-error" role="alert">
              <Icon name="alert" size={15} /> {deleteError}
            </div>
          )}
          <p className="muted" style={{ marginTop: 0 }}>
            This removes <b>{user?.email}</b> and every project you own. Enter your current password to confirm.
          </p>
          <Field label="Current password" hint="Leave blank if you created your account with Google." htmlFor="pw-delete">
            <input
              id="pw-delete"
              className="input"
              type="password"
              value={deletePassword}
              onChange={(e) => setDeletePassword(e.target.value)}
              autoComplete="current-password"
            />
          </Field>
        </Modal>
      )}
    </div>
  );
}
