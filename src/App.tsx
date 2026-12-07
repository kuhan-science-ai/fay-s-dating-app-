import { useEffect, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import { SplashScreen } from '@capacitor/splash-screen';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Lock, LogOut, Users } from 'lucide-react';
import { GeneralSandbox } from './sandboxes/general/GeneralSandbox';
import { SplSandbox } from './sandboxes/spl/SplSandbox';
import { AuthPage } from './pages/AuthPage';
import { generalService } from './sandboxes/general/storage';
import { supabase } from './services/supabase';
import { applyTheme, getSavedTheme } from './services/theme';
import './styles/themes.css';
import './pages/AuthPage.css';

type ActiveSandbox = 'general' | 'spl';

export function App() {
  const [sandbox, setSandbox] = useState<ActiveSandbox>('general');
  const [authenticated, setAuthenticated] = useState<boolean>(() =>
    Boolean(localStorage.getItem('slixer_auth_active'))
  );

  useEffect(() => {
    // Restore persisted theme & configure native Android splash screen
    applyTheme(getSavedTheme());
    SplashScreen.hide().catch(() => {});

    const backListener = CapApp.addListener('backButton', ({ canGoBack }) => {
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

  if (!authenticated) {
    return (
      <AuthPage
        onAuthenticated={(profile) => {
          generalService.saveProfile(profile);
          localStorage.setItem('slixer_auth_active', profile.generalId);
          setAuthenticated(true);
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
          generalService.saveProfile(profile);
          localStorage.setItem('slixer_auth_active', profile.generalId);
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
