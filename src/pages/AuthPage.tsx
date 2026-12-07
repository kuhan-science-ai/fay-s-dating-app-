import React, { useState } from 'react';
import { Lock, LogIn, Mail, Sparkles, UserPlus } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../services/supabase';
import type { GeneralUserProfile } from '../sandboxes/general/types';

export interface TestAccountPreset {
  id: string;
  label: string;
  email: string;
  profile: GeneralUserProfile;
}

export const TEST_ACCOUNTS: TestAccountPreset[] = [
  {
    id: 'test-1',
    label: 'Test 1 (Kuhan)',
    email: 'test-1@iiser.app',
    profile: {
      generalId: 'test-1',
      username: 'test_1_kuhan',
      displayName: 'Kuhan R. (Test 1)',
      pronouns: 'He/Him',
      avatarUrl: null,
      bannerUrl: null,
      iiserCampus: 'IISER Tirupati',
      department: 'Physics',
      batchYear: 'BS-MS 2023',
      bio: 'Test Account 1 — General & SPL testing.',
      status: 'online',
      privacy: { showCampus: true, showDepartment: true, allowCalls: true },
    },
  },
  {
    id: 'test-2',
    label: 'Test 2 (Ananya)',
    email: 'test-2@iiser.app',
    profile: {
      generalId: 'test-2',
      username: 'test_2_ananya',
      displayName: 'Ananya S. (Test 2)',
      pronouns: 'She/Her',
      avatarUrl: null,
      bannerUrl: null,
      iiserCampus: 'IISER Pune',
      department: 'Biology',
      batchYear: 'BS-MS 2022',
      bio: 'Test Account 2 — Multi-device sync testing.',
      status: 'online',
      privacy: { showCampus: true, showDepartment: true, allowCalls: true },
    },
  },
  {
    id: 'test-3',
    label: 'Test 3 (Rohan)',
    email: 'test-3@iiser.app',
    profile: {
      generalId: 'test-3',
      username: 'test_3_rohan',
      displayName: 'Rohan V. (Test 3)',
      pronouns: 'He/Him',
      avatarUrl: null,
      bannerUrl: null,
      iiserCampus: 'IISER Kolkata',
      department: 'Chemistry',
      batchYear: 'BS-MS 2024',
      bio: 'Test Account 3 — Group & Global Chat testing.',
      status: 'online',
      privacy: { showCampus: true, showDepartment: true, allowCalls: true },
    },
  },
];

interface AuthPageProps {
  onAuthenticated: (profile: GeneralUserProfile) => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({ onAuthenticated }) => {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password.trim()) {
      setError('Please enter both email and password.');
      return;
    }

    if (!isSupabaseConfigured || !supabase) {
      setError('Supabase is not configured yet. Use one of the 3 Test Accounts below or configure VITE_SUPABASE_URL.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'signup') {
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { display_name: displayName.trim() || email.split('@')[0] } },
        });
        if (signUpErr) throw signUpErr;
        if (data.user) {
          onAuthenticated({
            ...TEST_ACCOUNTS[0].profile,
            generalId: data.user.id,
            username: email.split('@')[0],
            displayName: displayName.trim() || email.split('@')[0],
          });
        }
      } else {
        const { data, error: signInErr } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInErr) throw signInErr;
        if (data.user) {
          onAuthenticated({
            ...TEST_ACCOUNTS[0].profile,
            generalId: data.user.id,
            username: email.split('@')[0],
            displayName: (data.user.user_metadata?.display_name as string) || email.split('@')[0],
          });
        }
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    if (!isSupabaseConfigured || !supabase) {
      setError('Google Sign-In requires Supabase OAuth configuration (VITE_SUPABASE_URL). Use a Test Account below.');
      return;
    }
    const { error: oauthErr } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    });
    if (oauthErr) setError(oauthErr.message);
  };

  return (
    <div className="auth-screen">
      <div className="auth-card">
        <div className="auth-logo">
          <Sparkles size={24} />
          <h1>SLIXER</h1>
        </div>
        <p className="auth-subtitle">
          {mode === 'signin' ? 'Welcome back! Sign in to continue.' : 'Create your IISER Connect account.'}
        </p>

        <form className="auth-form" onSubmit={handleSubmit}>
          {mode === 'signup' && (
            <label className="auth-field">
              <span>Display Name</span>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Your name"
              />
            </label>
          )}
          <label className="auth-field">
            <span>Email</span>
            <div className="auth-input-wrap">
              <Mail size={16} />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@iisertirupati.ac.in"
                autoComplete="email"
              />
            </div>
          </label>
          <label className="auth-field">
            <span>Password</span>
            <div className="auth-input-wrap">
              <Lock size={16} />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
              />
            </div>
          </label>

          {error && <div className="auth-error">{error}</div>}

          <button type="submit" className="auth-primary-btn" disabled={loading}>
            {mode === 'signin' ? <LogIn size={16} /> : <UserPlus size={16} />}
            <span>{loading ? 'Please wait...' : mode === 'signin' ? 'Sign In' : 'Create Account'}</span>
          </button>
        </form>

        <button type="button" className="auth-google-btn" onClick={handleGoogleSignIn}>
          <span>Continue with Google</span>
        </button>

        <button
          type="button"
          className="auth-switch-btn"
          onClick={() => {
            setMode(mode === 'signin' ? 'signup' : 'signin');
            setError('');
          }}
        >
          {mode === 'signin' ? "Need an account? Register" : 'Already have an account? Sign In'}
        </button>

        <div className="auth-divider"><span>Quick Test Accounts</span></div>
        <div className="auth-test-grid">
          {TEST_ACCOUNTS.map((acc) => (
            <button
              key={acc.id}
              type="button"
              className="auth-test-btn"
              onClick={() => onAuthenticated(acc.profile)}
            >
              <strong>{acc.id}</strong>
              <small>{acc.profile.displayName}</small>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
