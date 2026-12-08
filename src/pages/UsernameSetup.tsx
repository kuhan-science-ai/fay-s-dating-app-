import { useState } from 'react';
import { AtSign, Check, Sparkles } from 'lucide-react';
import type { GeneralUserProfile } from '../sandboxes/general/types';
import { chatApi } from '../services/chatApi';

interface UsernameSetupProps {
  profile: GeneralUserProfile;
  onComplete: (profile: GeneralUserProfile) => void;
}

export const usernameSetupKey = (userId: string) => `slixer_general_username_set:${userId}`;

export function UsernameSetup({ profile, onComplete }: UsernameSetupProps) {
  const [username, setUsername] = useState(profile.username.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 24));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const normalized = username.trim().replace(/^@+/, '').toLowerCase();
    if (!/^[a-z0-9_]{3,24}$/.test(normalized)) {
      setError('Use 3–24 letters, numbers, or underscores.');
      return;
    }
    setSaving(true);
    try {
      const updated = { ...profile, username: normalized };
      await chatApi.saveProfile({ username: normalized, displayName: updated.displayName, pronouns: updated.pronouns, avatarUrl: updated.avatarUrl, bannerUrl: updated.bannerUrl, campus: updated.campus, department: updated.department, batchYear: updated.batchYear, bio: updated.bio, status: updated.status });
      onComplete(updated);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not save your username.';
      setError(/already in use/i.test(message) ? 'That username is already taken. Try another one.' : message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="auth-screen">
      <form className="auth-card username-setup-card" onSubmit={submit}>
        <div className="auth-logo"><Sparkles size={24} /><h1>Choose your username</h1></div>
        <p className="auth-subtitle">Pick how people can find and mention you in General chat.</p>
        <label className="auth-field">
          <span>Username</span>
          <div className="auth-input-wrap"><AtSign size={16} /><input autoFocus autoComplete="username" maxLength={24} value={username} onChange={(event) => { setUsername(event.target.value.replace(/^@+/, '')); setError(''); }} placeholder="your_username" /></div>
        </label>
        <p className="username-hint">3–24 characters: letters, numbers, and underscores.</p>
        {error && <div className="auth-error" role="alert">{error}</div>}
        <button type="submit" className="auth-primary-btn" disabled={saving}><Check size={16} /><span>{saving ? 'Saving...' : 'Continue to General'}</span></button>
      </form>
    </div>
  );
}
