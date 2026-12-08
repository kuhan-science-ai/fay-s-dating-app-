import React, { useRef, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { Capacitor } from '@capacitor/core';
import type { User } from '@supabase/supabase-js';
import { Lock, LogIn, Mail, Sparkles, UserPlus } from 'lucide-react';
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
  const [loading, setLoading] = useState(false);
  const [pendingProfile, setPendingProfile] = useState<GeneralUserProfile | null>(null);
  const authCallbackHandled = useRef(false);
  const completingSignupFor = useRef<string | null>(null);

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

  const continueWithProfile = async (profile: GeneralUserProfile) => {
    const draft = getSignupDraft();
    if (draft && profile.username === draft.username && profile.displayName === draft.displayName) {
      void completeSignupProfile(profile);
      return;
    }
    if (!localStorage.getItem(usernameSetupKey(profile.generalId))) {
      try {
        const { profile: saved } = await chatApi.profile();
        const restored: GeneralUserProfile = {
          ...profile,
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
        };
        localStorage.setItem(usernameSetupKey(profile.generalId), 'true');
        onAuthenticated(restored);
      } catch (err) {
        if (err instanceof Error && /choose and save your username/i.test(err.message)) setPendingProfile(profile);
        else setError(err instanceof Error ? err.message : 'Could not load your saved profile.');
      }
      return;
    }
    onAuthenticated(profile);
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
    continueWithProfile(profileFromUser(data.user));
  };

  React.useEffect(() => {
    if (!Capacitor.isNativePlatform()) {
      const { data: { subscription } } = supabase?.auth.onAuthStateChange((_event, session) => {
        if (!session?.user) return;
        const savedUsername = session.user.user_metadata?.username as string | undefined;
        const savedDisplayName = session.user.user_metadata?.display_name as string | undefined;
        if (savedUsername && savedDisplayName) {
          window.setTimeout(() => void completeSignupProfile(profileFromUser(session.user)), 0);
        } else {
          continueWithProfile(profileFromUser(session.user));
        }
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
        if (data.user) {
          if (data.user.user_metadata?.username && data.user.user_metadata?.display_name) {
            await completeSignupProfile(profileFromUser(data.user));
          } else {
            continueWithProfile(profileFromUser(data.user));
          }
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
      <div className="auth-card">
        <div className="auth-logo">
          <Sparkles size={24} />
          <h1>SLIXER</h1>
        </div>
        <p className="auth-subtitle">
          {mode === 'signin' ? 'Welcome back! Sign in to continue.' : 'Create your SLIXER account.'}
        </p>

        <form className="auth-form" onSubmit={handleSubmit}>
          {mode === 'signup' && (
            <label className="auth-field">
              <span>Display name</span>
              <input
                type="text"
                required
                minLength={2}
                maxLength={64}
                autoComplete="name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="How people will see you"
              />
            </label>
          )}
          {mode === 'signup' && (
            <label className="auth-field">
              <span>Username</span>
              <div className="auth-input-wrap"><span className="auth-at-sign">@</span><input type="text" required minLength={3} maxLength={24} autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value.replace(/^@+/, '').toLowerCase().replace(/[^a-z0-9_]/g, ''))} placeholder="your_username" /></div>
              <small className="auth-field-hint">3–24 letters, numbers, or underscores. You choose it.</small>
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
                placeholder="you@slixer.app"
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

        <button type="button" className="auth-google-btn" onClick={handleGoogleSignIn} disabled={loading}>
          <span>Continue with Google</span>
        </button>

        <button
          type="button"
          className="auth-switch-btn"
          onClick={() => {
            setMode(mode === 'signin' ? 'signup' : 'signin');
            if (mode === 'signup') localStorage.removeItem(SIGNUP_DRAFT_KEY);
            setError('');
          }}
        >
          {mode === 'signin' ? "Need an account? Register" : 'Already have an account? Sign In'}
        </button>

      </div>
    </div>
  );
};
