import React from 'react';
import {
  Play,
  Compass,
  Trophy,
  Wrench,
  Map as MapIcon,
  Award,
  Settings,
  HelpCircle,
  Info,
  Download,
  Zap
} from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { useSaveStore, xpForLevel } from '../store/useSaveStore';
import { getVehicleSpec } from '../game/config/vehicles';
import { audioEngine } from '../game/audio/AudioEngine';

interface MainMenuProps {
  canInstall: boolean;
  onInstall: () => void;
  isIosHint: boolean;
  onShowIosHint: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({ canInstall, onInstall, isIosHint, onShowIosHint }) => {
  const startFreeRoam = useGameStore((s) => s.startFreeRoam);
  const startEvent = useGameStore((s) => s.startEvent);
  const setScreen = useGameStore((s) => s.setScreen);
  const setModal = useGameStore((s) => s.setModal);

  const credits = useSaveStore((s) => s.credits);
  const level = useSaveStore((s) => s.level);
  const xp = useSaveStore((s) => s.xp);
  const selectedId = useSaveStore((s) => s.selectedVehicle);
  const sfxVol = useSaveStore((s) => s.settings.sfxVolume);
  const spec = getVehicleSpec(selectedId);

  const xpPct = Math.min(100, Math.round((xp / xpForLevel(level)) * 100));

  const tap = (fn: () => void) => {
    audioEngine.unlock();
    audioEngine.playClick(sfxVol);
    fn();
  };

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none safe-top safe-bottom safe-x bg-gradient-to-t from-slate-950/55 via-transparent to-slate-950/25">
      {/* Top Status Strip */}
      <div className="flex items-center justify-between gap-2 pointer-events-auto">
        <div className="glass-panel rounded-2xl px-3 py-2 flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-vel-accent to-orange-700 flex items-center justify-center font-black text-sm shadow-lg shrink-0">
            {level}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold tracking-wide text-white leading-tight truncate">
              LVL {level} DRIVER
            </div>
            <div className="w-20 sm:w-28 h-1.5 bg-slate-800 rounded-full overflow-hidden mt-1">
              <div className="h-full bg-vel-cyan rounded-full" style={{ width: `${xpPct}%` }} />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="glass-panel rounded-2xl px-3 py-2 flex items-center gap-1.5">
            <span className="text-vel-gold font-black text-sm">$</span>
            <span className="font-bold text-sm tabular-nums">{credits.toLocaleString()}</span>
          </div>
          {(canInstall || isIosHint) && (
            <button
              onClick={() => tap(canInstall ? onInstall : onShowIosHint)}
              className="glass-btn rounded-2xl px-3 py-2 flex items-center gap-1.5 text-xs font-bold text-vel-cyan min-h-[40px]"
            >
              <Download className="w-4 h-4" />
              <span className="hidden sm:inline">Install App</span>
            </button>
          )}
        </div>
      </div>

      {/* Bottom Title & Navigation Deck (keeps hero 3D car clearly visible!) */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-1">
        {/* Branding & Active Vehicle */}
        <div className="pointer-events-none select-none">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/55 border border-white/15 text-[10px] font-bold tracking-[0.22em] uppercase text-vel-cyan mb-2">
            <Zap className="w-3 h-3 text-vel-accent" />
            Solis Valley Open World
          </div>
          <h1 className="text-4xl sm:text-6xl font-black italic tracking-tighter leading-none drop-shadow-[0_6px_24px_rgba(0,0,0,0.8)]">
            <span className="text-white">VEL</span>
            <span className="text-vel-accent">O</span>
            <span className="text-white">CITY</span>
          </h1>
          <p className="text-xs sm:text-sm font-semibold tracking-[0.28em] uppercase text-slate-300 mt-1 drop-shadow">
            Unlimited Roads
          </p>
          <div className="mt-2 text-xs text-slate-300/90 font-medium">
            Active: <span className="text-white font-bold">{spec.name}</span> ({spec.category})
          </div>
        </div>

        {/* Action Panel */}
        <div className="glass-panel rounded-3xl p-3 sm:p-4 w-full lg:max-w-[520px] pointer-events-auto animate-slide-up">
          {/* Primary CTAs */}
          <div className="grid grid-cols-2 gap-2.5 mb-2.5">
            <button
              onClick={() => tap(startFreeRoam)}
              className="accent-btn rounded-2xl py-3.5 px-4 flex items-center justify-center gap-2 font-black tracking-wide text-sm sm:text-base min-h-[50px]"
            >
              <Play className="w-5 h-5 fill-white" />
              <span>PLAY</span>
            </button>
            <button
              onClick={() => tap(() => startEvent('circuit_solis'))}
              className="glass-btn rounded-2xl py-3.5 px-4 flex items-center justify-center gap-2 font-extrabold tracking-wide text-sm sm:text-base border-vel-cyan/40 text-vel-cyan min-h-[50px]"
            >
              <Trophy className="w-5 h-5" />
              <span>QUICK RACE</span>
            </button>
          </div>

          {/* Secondary Navigation Grid */}
          <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
            <MenuTile icon={<Compass className="w-4 h-4" />} label="Career" onClick={() => tap(() => setModal('career'))} />
            <MenuTile icon={<Wrench className="w-4 h-4" />} label="Garage" onClick={() => tap(() => setScreen('garage'))} />
            <MenuTile icon={<MapIcon className="w-4 h-4" />} label="Map" onClick={() => tap(() => { startFreeRoam(); setModal('map'); })} />
            <MenuTile icon={<Award className="w-4 h-4" />} label="Awards" onClick={() => tap(() => setModal('achievements'))} />
          </div>

          <div className="grid grid-cols-3 gap-1.5 sm:gap-2 mt-1.5">
            <MenuRowBtn icon={<Settings className="w-3.5 h-3.5" />} label="Settings" onClick={() => tap(() => setModal('settings'))} />
            <MenuRowBtn icon={<HelpCircle className="w-3.5 h-3.5" />} label="Controls" onClick={() => tap(() => setModal('howto'))} />
            <MenuRowBtn icon={<Info className="w-3.5 h-3.5" />} label="Credits" onClick={() => tap(() => setModal('credits'))} />
          </div>
        </div>
      </div>
    </div>
  );
};

const MenuTile: React.FC<{ icon: React.ReactNode; label: string; onClick: () => void }> = ({ icon, label, onClick }) => (
  <button
    onClick={onClick}
    className="glass-btn rounded-xl py-2.5 px-1 flex flex-col items-center justify-center gap-1 text-[11px] sm:text-xs font-bold text-slate-100 min-h-[48px]"
  >
    <span className="text-vel-accent">{icon}</span>
    <span className="truncate max-w-full">{label}</span>
  </button>
);

const MenuRowBtn: React.FC<{ icon: React.ReactNode; label: string; onClick: () => void }> = ({ icon, label, onClick }) => (
  <button
    onClick={onClick}
    className="glass-btn rounded-xl py-2 px-2 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-slate-200 min-h-[40px]"
  >
    {icon}
    <span>{label}</span>
  </button>
);
