import React, { useRef, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { Capacitor } from '@capacitor/core';
import type { User } from '@supabase/supabase-js';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Info } from 'lucide-react';
import appIcon from '../assets/app-icon.png';
import './AuthPage.css';
import { isSupabaseConfigured, supabase } from '../services/supabase';
import type { GeneralUserProfile } from '../sandboxes/general/types';
import { UsernameSetup, usernameSetupKey } from './UsernameSetup';
import { chatApi } from '../services/chatApi';

const AUTH_CALLBACK_URL = 'com.slixer.app://login-callback';
const SIGNUP_DRAFT_KEY = 'slixer_signup_profile_draft';

const getSignupDraft = (): { username: string; displayName: string; savedAt: number } | null => {
  try {
    const draft = JSON.parse(localStorage.getItem(SIGNUP_DRAFT_KEY) || 'null');
    if (draft && Date.now() - draft.savedAt < 30 * 60 * 1000) return draft;
  } catch { /* ignore an expired or malformed sign-up draft */ }
  localStorage.removeItem(SIGNUP_DRAFT_KEY);
  return null;
};

const profileFromUser = (user: User): GeneralUserProfile => {
  const email = user.email || '';
  const draft = getSignupDraft();
  const username = (user.user_metadata?.username as string)
    || draft?.username
    || email.split('@')[0]
    || (user.user_metadata?.name as string)
    || 'member';
  return {
    generalId: user.id,
    username,
    displayName: (user.user_metadata?.display_name as string)
      || draft?.displayName
      || (user.user_metadata?.full_name as string)
      || (user.user_metadata?.name as string)
      || username,
    avatarUrl: (user.user_metadata?.avatar_url as string) || null,
    department: 'Not set',
    batchYear: '',
    bio: '',
    status: 'online',
    privacy: { showCampus: false, showDepartment: false, allowCalls: true },
  };
};

const profileFromSaved = (base: GeneralUserProfile, saved: Awaited<ReturnType<typeof chatApi.profile>>['profile']): GeneralUserProfile => ({
  ...base,
  generalId: saved.auth_user_id,
  username: saved.username,
  displayName: saved.display_name,
  pronouns: saved.pronouns || 'Prefer not to say',
  avatarUrl: saved.avatar_url,
  bannerUrl: saved.banner_url || null,
  campus: saved.iiser_campus || '',
  department: saved.department || '',
  batchYear: saved.batch_year || '',
  bio: saved.bio || '',
  status: (['online', 'idle', 'dnd', 'offline'].includes(saved.status || '') ? saved.status : 'offline') as GeneralUserProfile['status'],
});

interface AuthPageProps {
  onAuthenticated: (profile: GeneralUserProfile) => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({ onAuthenticated }) => {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [pendingProfile, setPendingProfile] = useState<GeneralUserProfile | null>(null);
  const authCallbackHandled = useRef(false);
  const completingSignupFor = useRef<string | null>(null);
  const resolvingProfileFor = useRef<string | null>(null);

  const completeSignupProfile = async (profile: GeneralUserProfile) => {
    if (completingSignupFor.current === profile.generalId) return;
    completingSignupFor.current = profile.generalId;
    try {
      await chatApi.saveProfile({ username: profile.username, displayName: profile.displayName, pronouns: profile.pronouns, avatarUrl: profile.avatarUrl, bannerUrl: profile.bannerUrl, campus: profile.campus, department: profile.department, batchYear: profile.batchYear, bio: profile.bio, status: profile.status });
      localStorage.setItem(usernameSetupKey(profile.generalId), 'true');
      localStorage.removeItem(SIGNUP_DRAFT_KEY);
      onAuthenticated(profile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your profile.');
      setPendingProfile(profile);
    } finally {
      completingSignupFor.current = null;
    }
  };

  const continueWithProfile = async (profile: GeneralUserProfile, user?: User) => {
    if (resolvingProfileFor.current === profile.generalId) return;
    resolvingProfileFor.current = profile.generalId;
    try {
      const { profile: saved } = await chatApi.profile();
      localStorage.setItem(usernameSetupKey(profile.generalId), 'true');
      localStorage.removeItem(SIGNUP_DRAFT_KEY);
      onAuthenticated(profileFromSaved(profile, saved));
    } catch (err) {
      if (err instanceof Error && /choose and save your username/i.test(err.message)) {
        const draft = getSignupDraft();
        const hasSavedSignupNames = Boolean(user?.user_metadata?.username && user?.user_metadata?.display_name);
        if ((draft && profile.username === draft.username && profile.displayName === draft.displayName) || hasSavedSignupNames) {
          await completeSignupProfile(profile);
        } else {
          setPendingProfile(profile);
        }
      } else {
        setError(err instanceof Error ? err.message : 'Could not load your saved profile.');
      }
    } finally {
      resolvingProfileFor.current = null;
    }
  };

  const finishGoogleSignIn = async (url: string) => {
    if (!supabase) return;
    if (authCallbackHandled.current) return;

    const callback = new URL(url);
    const params = new URLSearchParams(callback.hash.slice(1));
    const code = callback.searchParams.get('code');
    const accessToken = params.get('access_token');
    const refreshToken = params.get('refresh_token');
    const authError = callback.searchParams.get('error_description')
      || callback.searchParams.get('error')
      || params.get('error_description')
      || params.get('error');

    if (authError) throw new Error(authError);
    if (!code && !(accessToken && refreshToken)) return;
    authCallbackHandled.current = true;

    const { data, error: sessionError } = code
      ? await supabase.auth.exchangeCodeForSession(code)
      : accessToken && refreshToken
        ? await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken })
        : { data: { user: null }, error: null };
    if (sessionError) throw sessionError;
    if (!data.user) return;
    await continueWithProfile(profileFromUser(data.user), data.user);
  };

  React.useEffect(() => {
    if (!Capacitor.isNativePlatform()) {
      const { data: { subscription } } = supabase?.auth.onAuthStateChange((_event, session) => {
        if (!session?.user) return;
        window.setTimeout(() => void continueWithProfile(profileFromUser(session.user), session.user), 0);
      }) || { data: { subscription: null } };
      return () => subscription?.unsubscribe();
    }

    const listener = CapApp.addListener('appUrlOpen', async ({ url }) => {
      if (!url.startsWith(AUTH_CALLBACK_URL)) return;
      try {
        await finishGoogleSignIn(url);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Google sign-in failed.');
      } finally {
        await Browser.close().catch(() => {});
      }
    });

    CapApp.getLaunchUrl().then((launch) => {
      if (launch?.url.startsWith(AUTH_CALLBACK_URL)) {
        finishGoogleSignIn(launch.url).catch((err: unknown) => {
          setError(err instanceof Error ? err.message : 'Google sign-in failed.');
        });
      }
    }).catch(() => {});

    return () => {
      listener.then((handle) => handle.remove()).catch(() => {});
    };
  }, [supabase]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password.trim()) {
      setError('Please enter both email and password.');
      return;
    }
    const chosenUsername = username.trim().replace(/^@+/, '').toLowerCase();
    const chosenDisplayName = displayName.trim();
    if (mode === 'signup') {
      if (chosenDisplayName.length < 2 || chosenDisplayName.length > 64) {
        setError('Display name must be 2–64 characters.');
        return;
      }
      if (!/^[a-z0-9_]{3,24}$/.test(chosenUsername)) {
        setError('Username must be 3–24 letters, numbers, or underscores.');
        return;
      }
    } else {
      localStorage.removeItem(SIGNUP_DRAFT_KEY);
    }

    if (!isSupabaseConfigured || !supabase) {
      setError('Supabase is not configured yet. Configure VITE_SUPABASE_URL and try again.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'signup') {
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { display_name: chosenDisplayName, username: chosenUsername } },
        });
        if (signUpErr) throw signUpErr;
        if (data.user) {
          if (data.session) {
            await completeSignupProfile(profileFromUser(data.user));
          } else {
            setError('Check your email to confirm your account. Your chosen name and username will be saved with it.');
          }
        }
      } else {
        const { data, error: signInErr } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInErr) throw signInErr;
        if (data.user) await continueWithProfile(profileFromUser(data.user), data.user);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    if (mode === 'signup') {
      const chosenUsername = username.trim().replace(/^@+/, '').toLowerCase();
      const chosenDisplayName = displayName.trim();
      if (chosenDisplayName.length < 2 || chosenDisplayName.length > 64) {
        setError('Display name must be 2–64 characters.');
        return;
      }
      if (!/^[a-z0-9_]{3,24}$/.test(chosenUsername)) {
        setError('Username must be 3–24 letters, numbers, or underscores.');
        return;
      }
      localStorage.setItem(SIGNUP_DRAFT_KEY, JSON.stringify({ username: chosenUsername, displayName: chosenDisplayName, savedAt: Date.now() }));
    } else {
      localStorage.removeItem(SIGNUP_DRAFT_KEY);
    }
    if (!isSupabaseConfigured || !supabase) {
      setError('Google Sign-In requires Supabase OAuth configuration (VITE_SUPABASE_URL).');
      return;
    }
    setLoading(true);
    try {
      const native = Capacitor.isNativePlatform();
      const { data, error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: native ? AUTH_CALLBACK_URL : window.location.origin,
          skipBrowserRedirect: native,
        },
      });
      if (oauthErr) throw oauthErr;
      if (native) {
        if (!data.url) throw new Error('Supabase did not return a Google sign-in URL.');
        await Browser.open({ url: data.url });
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    setError('');
    setInfoMessage('');
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError('Enter your email address first to reset your password.');
      return;
    }
    if (!isSupabaseConfigured || !supabase) {
      setError('Supabase is not configured yet. Configure VITE_SUPABASE_URL and try again.');
      return;
    }
    setLoading(true);
    try {
      const { error: resetErr } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
        redirectTo: Capacitor.isNativePlatform() ? AUTH_CALLBACK_URL : window.location.origin,
      });
      if (resetErr) throw resetErr;
      setInfoMessage('Password reset email sent! Check your inbox.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not send password reset email.');
    } finally {
      setLoading(false);
    }
  };

  if (pendingProfile) {
    return (
      <UsernameSetup
        profile={pendingProfile}
        onComplete={(profile) => {
          localStorage.setItem(usernameSetupKey(profile.generalId), 'true');
          onAuthenticated(profile);
        }}
      />
    );
  }

  return (
    <div className="auth-screen">
      <main className="phone-frame" aria-label="Slixer authentication">
        <div className="phone-body">
          <header className="auth-header">
            <div className="app-emblem" aria-hidden="true">
              <img src={appIcon} alt="Slixer" />
            </div>
            <h2 className="auth-title">
              {mode === 'signin' ? 'Welcome back!' : 'Create an account'}
            </h2>
            <p className="auth-subtitle">
              {mode === 'signin'
                ? "We're so excited to see you again!"
                : 'Join Slixer and start chatting.'}
            </p>
          </header>

          {(error || infoMessage) && (
            <div
              className={`feedback-banner ${error ? 'is-error' : 'is-success'}`}
              role="status"
              aria-live="polite"
            >
              {error ? <AlertCircle size={16} /> : infoMessage.includes('sent') ? <CheckCircle2 size={16} /> : <Info size={16} />}
              <span>{error || infoMessage}</span>
            </div>
          )}

          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            <div className="field-group">
              <label className="field-label" htmlFor="input-email">
                <span>Email</span>
                <span className="required-star" aria-hidden="true">*</span>
              </label>
              <div className="input-wrapper">
                <input
                  id="input-email"
                  type="email"
                  className="discord-input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                  disabled={loading}
                  required
                />
              </div>
            </div>

            {mode === 'signup' && (
              <div className="field-group">
                <label className="field-label" htmlFor="input-display-name">
                  <span>Display Name</span>
                  <span className="required-star" aria-hidden="true">*</span>
                </label>
                <div className="input-wrapper">
                  <input
                    id="input-display-name"
                    type="text"
                    className="discord-input"
                    required
                    minLength={2}
                    maxLength={64}
                    autoComplete="name"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Alex Rivera"
                    disabled={loading}
                  />
                </div>
              </div>
            )}

            {mode === 'signup' && (
              <div className="field-group">
                <label className="field-label" htmlFor="input-username">
                  <span>Username</span>
                  <span className="required-star" aria-hidden="true">*</span>
                </label>
                <div className="input-wrapper">
                  <input
                    id="input-username"
                    type="text"
                    className="discord-input"
                    required
                    minLength={3}
                    maxLength={24}
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value.replace(/^@+/, '').toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                    placeholder="cool_user_99"
                    disabled={loading}
                  />
                </div>
              </div>
            )}

            <div className="field-group">
              <label className="field-label" htmlFor="input-password">
                <span>Password</span>
                <span className="required-star" aria-hidden="true">*</span>
              </label>
              <div className="input-wrapper">
                <input
                  id="input-password"
                  type={showPassword ? 'text' : 'password'}
                  className="discord-input has-toggle"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                  disabled={loading}
                  required
                />
                <button
                  type="button"
                  className="eye-toggle-btn"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  disabled={loading}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {mode === 'signin' && (
              <div className="quick-links-row">
                <button
                  type="button"
                  className="discord-link-btn"
                  onClick={handleForgotPassword}
                  disabled={loading}
                >
                  Forgot your password?
                </button>
              </div>
            )}

            <button
              type="submit"
              className={`cta-btn ${loading ? 'is-loading' : ''}`}
              disabled={loading}
            >
              {loading && <span className="spinner" aria-hidden="true" />}
              <span>
                {loading
                  ? 'Please wait...'
                  : mode === 'signin'
                    ? 'Log In'
                    : 'Create Account'}
              </span>
            </button>
          </form>

          <div className="oauth-divider">
            <span>Or continue with</span>
          </div>

          <div className="oauth-row">
            <button
              type="button"
              className="oauth-btn"
              onClick={handleGoogleSignIn}
              disabled={loading}
            >
              <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#EA4335" d="M12 5c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 1.77 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58l3.86 3c2.26-2.09 3.56-5.17 3.56-8.82z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" />
                <path fill="#34A853" d="M12 23c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96L1.61 16.1C3.42 19.7 7.42 23 12 23z" />
              </svg>
              <span>Google</span>
            </button>
          </div>

          <div className="mode-footer">
            <span>{mode === 'signin' ? 'Need an account?' : 'Already have an account?'}</span>
            <button
              type="button"
              className="discord-link-btn"
              disabled={loading}
              onClick={() => {
                setMode(mode === 'signin' ? 'signup' : 'signin');
                if (mode === 'signup') localStorage.removeItem(SIGNUP_DRAFT_KEY);
                setError('');
                setInfoMessage('');
              }}
            >
              {mode === 'signin' ? 'Register' : 'Log In'}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};
