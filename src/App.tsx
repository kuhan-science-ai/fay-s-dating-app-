import { useEffect, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import { SplashScreen } from '@capacitor/splash-screen';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Lock, LogOut, Users } from 'lucide-react';
import { GeneralSandbox } from './sandboxes/general/GeneralSandbox';
import { SplSandbox } from './sandboxes/spl/SplSandbox';
import { AuthPage } from './pages/AuthPage';
import { UsernameSetup, usernameSetupKey } from './pages/UsernameSetup';
import { generalService } from './sandboxes/general/storage';
import { supabase } from './services/supabase';
import { chatApi } from './services/chatApi';
import { applyTheme, getSavedTheme } from './services/theme';
import { handleHardwareBack } from './services/backHandler';
import './styles/themes.css';
import './pages/AuthPage.css';

type ActiveSandbox = 'general' | 'spl';

export function App() {
  const [sandbox, setSandbox] = useState<ActiveSandbox>('general');
  const [authenticated, setAuthenticated] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [usernameSetupComplete, setUsernameSetupComplete] = useState(false);
  const [profileCheckComplete, setProfileCheckComplete] = useState(false);
  const [profileRestoreError, setProfileRestoreError] = useState('');
  const [profileRestoreAttempt, setProfileRestoreAttempt] = useState(0);

  useEffect(() => {
    if (!supabase) {
      localStorage.removeItem('slixer_auth_active');
      setAuthenticated(false);
      setAuthReady(true);
      return;
    }
    const syncSession = (userId?: string) => {
      if (!userId) {
        localStorage.removeItem('slixer_auth_active');
        localStorage.removeItem('slixer_theme_v1');
        applyTheme('discord-grey');
        setAuthenticated(false);
        setUsernameSetupComplete(false);
        setProfileCheckComplete(true);
        setProfileRestoreError('');
        return;
      }
      localStorage.setItem('slixer_auth_active', userId);
      applyTheme(getSavedTheme(userId), userId);
      const setupComplete = Boolean(localStorage.getItem(usernameSetupKey(userId)));
      setUsernameSetupComplete(setupComplete);
      setProfileCheckComplete(setupComplete);
      setProfileRestoreError('');
      setAuthenticated(true);
    };
    let alive = true;
    supabase.auth.getSession().then(({ data }) => {
      if (alive) syncSession(data.session?.user.id);
    }).catch(() => { if (alive) syncSession(); }).finally(() => { if (alive) setAuthReady(true); });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (alive) syncSession(session?.user.id);
    });
    return () => { alive = false; subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (!authReady || !authenticated) return;
    const userId = localStorage.getItem('slixer_auth_active');
    if (!userId) return;
    const locallyComplete = Boolean(localStorage.getItem(usernameSetupKey(userId)));
    if (!locallyComplete) setProfileCheckComplete(false);
    chatApi.profile().then(({ profile }) => {
      if (profile.auth_user_id !== userId) return;
      localStorage.setItem(usernameSetupKey(userId), 'true');
      setUsernameSetupComplete(true);
      const current = generalService.getProfile();
      const restored = {
        ...current,
        generalId: userId,
        username: profile.username,
        displayName: profile.display_name,
        pronouns: profile.pronouns || current.pronouns,
        avatarUrl: profile.avatar_url,
        bannerUrl: profile.banner_url || null,
        campus: profile.iiser_campus || '',
        department: profile.department || '',
        batchYear: profile.batch_year || '',
        bio: profile.bio || '',
        status: (['online', 'idle', 'dnd', 'offline'].includes(profile.status || '') ? profile.status : 'offline') as typeof current.status,
      };
      generalService.saveProfile(restored);
      setProfileRestoreError('');
      setProfileCheckComplete(true);
    }).catch((error: unknown) => {
      if (error instanceof Error && /choose and save your username/i.test(error.message)) {
        const setupKey = usernameSetupKey(userId);
        const setupWasCompleted = Boolean(localStorage.getItem(setupKey));
        if (!setupWasCompleted) {
          localStorage.removeItem(setupKey);
          setUsernameSetupComplete(false);
        }
        setProfileRestoreError('');
        setProfileCheckComplete(true);
      } else {
        setProfileRestoreError(error instanceof Error ? error.message : 'Could not load your saved profile.');
        setProfileCheckComplete(true);
      }
    });
  }, [authReady, authenticated, profileRestoreAttempt]);

  useEffect(() => {
    // Restore persisted theme & configure native Android splash screen
    const activeUserId = localStorage.getItem('slixer_auth_active') || undefined;
    applyTheme(getSavedTheme(activeUserId), activeUserId);
    SplashScreen.hide().catch(() => {});

    const backListener = CapApp.addListener('backButton', ({ canGoBack }) => {
      if (handleHardwareBack()) {
        return;
      }
      if (canGoBack) {
        window.history.back();
      } else if (sandbox === 'spl') {
        setSandbox('general');
      } else {
        CapApp.exitApp().catch(() => {});
      }
    });

    return () => {
      backListener.then((l) => l.remove()).catch(() => {});
    };
  }, [sandbox]);

  if (!authReady) {
    return <div className="auth-screen"><p className="auth-subtitle">Restoring your session…</p></div>;
  }

  if (authenticated && !profileCheckComplete) {
    return <div className="auth-screen"><p className="auth-subtitle">Loading your saved profile…</p></div>;
  }

  if (authenticated && profileRestoreError) {
    return (
      <div className="auth-screen">
        <div className="auth-card">
          <p className="auth-error" role="alert">{profileRestoreError}</p>
          <button type="button" className="auth-primary-btn" onClick={() => { setProfileRestoreError(''); setProfileCheckComplete(false); setProfileRestoreAttempt((attempt) => attempt + 1); }}>Try again</button>
        </div>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <AuthPage
        onAuthenticated={(profile) => {
          localStorage.setItem('slixer_auth_active', profile.generalId);
          generalService.initProfileIfMissing(profile);
          const savedProfile = generalService.getProfile();
          const nextProfile = { ...profile, ...savedProfile, generalId: profile.generalId, username: profile.username };
          generalService.saveProfile(nextProfile);
          setUsernameSetupComplete(Boolean(localStorage.getItem(usernameSetupKey(profile.generalId))));
          setAuthenticated(true);
        }}
      />
    );
  }

  if (!usernameSetupComplete) {
    const profile = { ...generalService.getProfile(), generalId: localStorage.getItem('slixer_auth_active') || '' };
    return (
      <UsernameSetup
        profile={profile}
        onComplete={(updatedProfile) => {
          generalService.saveProfile(updatedProfile);
          localStorage.setItem(usernameSetupKey(updatedProfile.generalId), 'true');
          setUsernameSetupComplete(true);
        }}
      />
    );
  }

  const switchSandbox = (target: ActiveSandbox) => {
    if (target === sandbox) return;
    Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
    setSandbox(target);
  };

  if (!authenticated) {
    return (
      <AuthPage
        onAuthenticated={(profile) => {
          localStorage.setItem('slixer_auth_active', profile.generalId);
          generalService.initProfileIfMissing(profile);
          generalService.registerUser(profile);
          setAuthenticated(true);
        }}
      />
    );
  }

  return (
    <div className="app-root">
      <header className="sandbox-switcher-bar">
        <div className="sandbox-switcher-pills" role="tablist" aria-label="Environment Sandbox">
          <button
            type="button"
            role="tab"
            aria-selected={sandbox === 'general'}
            className={`switcher-btn ${sandbox === 'general' ? 'active-general' : ''}`}
            onClick={() => switchSandbox('general')}
          >
            <Users size={15} />
            <span>General</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={sandbox === 'spl'}
            className={`switcher-btn ${sandbox === 'spl' ? 'active-spl' : ''}`}
            onClick={() => switchSandbox('spl')}
          >
            <Lock size={15} />
            <span>SPL (Anon)</span>
          </button>
        </div>
        <button
          type="button"
          onClick={() => {
            localStorage.removeItem('slixer_auth_active');
            supabase?.auth.signOut().catch(() => {});
            setAuthenticated(false);
          }}
          aria-label="Sign Out"
          title="Sign Out"
          style={{
            position: 'absolute',
            right: 12,
            top: 10,
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            padding: '6px 10px',
            borderRadius: 8,
            border: '1px solid var(--border-subtle)',
            background: 'var(--surface-primary)',
            color: 'var(--text-secondary)',
            fontSize: 11,
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          <LogOut size={13} />
          <span>Sign Out</span>
        </button>
      </header>

      <main className="sandbox-stage">
        {sandbox === 'general' ? <GeneralSandbox key="general" /> : <SplSandbox key="spl" />}
      </main>
    </div>
  );
}

export default App;
