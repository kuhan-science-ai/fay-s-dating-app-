import { useEffect, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Lock, Users } from 'lucide-react';
import { GeneralSandbox } from './sandboxes/general/GeneralSandbox';
import { SplSandbox } from './sandboxes/spl/SplSandbox';

type ActiveSandbox = 'general' | 'spl';

export function App() {
  const [sandbox, setSandbox] = useState<ActiveSandbox>('general');

  useEffect(() => {
    // Configure native Android status bar & splash screen when running in Capacitor
    StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
    StatusBar.setBackgroundColor({ color: '#202225' }).catch(() => {});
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

  const switchSandbox = (target: ActiveSandbox) => {
    if (target === sandbox) return;
    Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
    setSandbox(target);
  };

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
      </header>

      <main className="sandbox-stage">
        {sandbox === 'general' ? <GeneralSandbox key="general" /> : <SplSandbox key="spl" />}
      </main>
    </div>
  );
}

export default App;
