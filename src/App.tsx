import React, { useEffect, useState } from 'react';
import { GameCanvas } from './game/GameCanvas';
import { MainMenu } from './components/MainMenu';
import { HUD } from './components/HUD';
import { TouchControls } from './components/TouchControls';
import { GarageView } from './components/GarageView';
import { WorldMapModal } from './components/WorldMapModal';
import { PauseMenu } from './components/PauseMenu';
import { RaceResults } from './components/RaceResults';
import { CareerModal } from './components/CareerModal';
import { SettingsModal } from './components/SettingsModal';
import { AchievementsModal, CreditsModal, HowToPlayModal, ToastStack } from './components/InfoModals';
import { IosInstallModal, OfflineBadge, UpdateBanner } from './components/PWABanner';
import { useGameStore } from './store/useGameStore';
import { useSaveStore } from './store/useSaveStore';
import { usePWA } from './pwa/usePWA';

export function App() {
  const screen = useGameStore((s) => s.screen);
  const activeModal = useGameStore((s) => s.activeModal);
  const webglError = useGameStore((s) => s.webglError);
  const hydrate = useSaveStore((s) => s.hydrate);
  const loaded = useSaveStore((s) => s.loaded);

  const pwa = usePWA();
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [dismissUpdate, setDismissUpdate] = useState(false);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  if (!loaded) {
    return (
      <div className="fixed inset-0 bg-[#070b14] flex flex-col items-center justify-center gap-3">
        <div className="text-3xl font-black italic tracking-tight">
          VEL<span className="text-vel-accent">O</span>CITY
        </div>
        <div className="w-36 h-1.5 bg-slate-800 rounded-full overflow-hidden">
          <div className="h-full w-2/3 bg-gradient-to-r from-vel-accent to-vel-cyan rounded-full animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#070b14]">
      {/* Persistent 3D World / Showroom Canvas */}
      <GameCanvas />

      {/* WebGL Context Lost Recovery */}
      {webglError && (
        <div className="fixed inset-0 z-50 bg-black/90 flex flex-col items-center justify-center p-6 text-center gap-3">
          <h2 className="text-lg font-black text-vel-accent">Graphics Reset Required</h2>
          <p className="text-xs text-slate-300 max-w-sm">{webglError}</p>
          <button onClick={() => window.location.reload()} className="accent-btn px-5 py-2.5 rounded-xl text-xs font-black">
            Reload Game
          </button>
        </div>
      )}

      {/* Active Screen Overlay */}
      {screen === 'menu' && (
        <MainMenu
          canInstall={pwa.canInstall}
          onInstall={() => void pwa.promptInstall()}
          isIosHint={pwa.isIosHint}
          onShowIosHint={() => setShowIosGuide(true)}
        />
      )}

      {screen === 'garage' && <GarageView />}

      {screen === 'playing' && (
        <>
          <HUD />
          {activeModal === null && <TouchControls />}
        </>
      )}

      {/* Active Modals */}
      {activeModal === 'pause' && <PauseMenu />}
      {activeModal === 'map' && <WorldMapModal />}
      {activeModal === 'career' && <CareerModal />}
      {activeModal === 'settings' && <SettingsModal />}
      {activeModal === 'achievements' && <AchievementsModal />}
      {activeModal === 'howto' && <HowToPlayModal />}
      {activeModal === 'credits' && <CreditsModal />}
      {activeModal === 'results' && <RaceResults />}

      {/* Notifications & PWA Shell */}
      <ToastStack />
      <OfflineBadge offline={pwa.isOffline} />
      <UpdateBanner
        visible={pwa.updateReady && !dismissUpdate}
        onUpdate={pwa.applyUpdate}
        onDismiss={() => setDismissUpdate(true)}
      />
      <IosInstallModal visible={showIosGuide} onClose={() => setShowIosGuide(false)} />
    </main>
  );
}

export default App;
