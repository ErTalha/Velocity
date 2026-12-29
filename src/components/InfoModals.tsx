import React from 'react';
import { Award, Car, Compass, Flame, HelpCircle, Info, Star, Trophy, Wrench, X, Zap } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { useSaveStore } from '../store/useSaveStore';
import { ACHIEVEMENTS, AchievementDef } from '../game/config/achievements';

function renderAchIcon(icon: AchievementDef['icon']) {
  switch (icon) {
    case 'trophy': return <Trophy className="w-5 h-5" />;
    case 'flame': return <Flame className="w-5 h-5" />;
    case 'zap': return <Zap className="w-5 h-5" />;
    case 'compass': return <Compass className="w-5 h-5" />;
    case 'wrench': return <Wrench className="w-5 h-5" />;
    case 'star': return <Star className="w-5 h-5" />;
    case 'car': return <Car className="w-5 h-5" />;
    default: return <Award className="w-5 h-5" />;
  }
}

export const AchievementsModal: React.FC = () => {
  const setModal = useGameStore((s) => s.setModal);
  const unlocked = useSaveStore((s) => s.achievements);
  const distKm = useSaveStore((s) => s.totalDistanceKm);
  const topSpd = useSaveStore((s) => s.highestSpeedKmh);
  const driftTotal = useSaveStore((s) => s.totalDriftPoints);
  const races = useSaveStore((s) => s.racesCompleted);

  return (
    <div className="fixed inset-0 z-40 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6">
      <div className="glass-panel rounded-3xl w-full max-w-2xl max-h-[90dvh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-vel-gold" />
            <h2 className="font-black text-base sm:text-lg uppercase tracking-wide">
              Achievements ({unlocked.length}/{ACHIEVEMENTS.length})
            </h2>
          </div>
          <button onClick={() => setModal(null)} className="glass-btn w-10 h-10 rounded-xl flex items-center justify-center">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-4 gap-2 px-4 pt-3 text-center">
          <MiniStat label="Distance" val={`${distKm.toFixed(1)} km`} />
          <MiniStat label="Top Speed" val={`${Math.round(topSpd)} km/h`} />
          <MiniStat label="Drift Pts" val={Math.round(driftTotal).toLocaleString()} />
          <MiniStat label="Races" val={String(races)} />
        </div>

        <div className="p-4 overflow-y-auto vel-scroll grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {ACHIEVEMENTS.map((a) => {
            const done = unlocked.includes(a.id);
            return (
              <div
                key={a.id}
                className={`rounded-2xl border p-3 flex items-start gap-3 ${
                  done ? 'bg-vel-gold/10 border-vel-gold/50' : 'bg-slate-900/65 border-white/10 opacity-75'
                }`}
              >
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${done ? 'bg-vel-gold/25 text-vel-gold' : 'bg-slate-800 text-slate-500'}`}>
                  {renderAchIcon(a.icon)}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-black text-white">{a.title}</div>
                  <p className="text-[11px] text-slate-400">{a.description}</p>
                  <div className="text-[10px] font-bold mt-1 text-vel-gold">
                    {done ? 'UNLOCKED' : `Reward: $${a.rewardCredits.toLocaleString()}`}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

const MiniStat: React.FC<{ label: string; val: string }> = ({ label, val }) => (
  <div className="bg-slate-900/75 border border-white/10 rounded-xl p-2">
    <div className="text-[9px] font-bold uppercase text-slate-400">{label}</div>
    <div className="text-xs font-black text-white tabular-nums mt-0.5 truncate">{val}</div>
  </div>
);

export const HowToPlayModal: React.FC = () => {
  const setModal = useGameStore((s) => s.setModal);
  const rows = [
    ['W / ↑', 'Accelerate'],
    ['S / ↓', 'Brake / Reverse'],
    ['A / D or ← / →', 'Steer'],
    ['Space', 'Handbrake (Drift!)'],
    ['Shift', 'Nitro Boost'],
    ['E / Q', 'Shift Up / Down (Manual)'],
    ['C', 'Switch Camera (Chase / Cockpit / Hood / Bumper / Cine / Photo)'],
    ['R', 'Recover to Nearest Road'],
    ['M', 'Open World Map & Fast Travel'],
    ['Esc', 'Pause / Weather / Time of Day']
  ];
  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="glass-panel rounded-3xl w-full max-w-lg max-h-[88dvh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-vel-cyan" />
            <h2 className="font-black text-base uppercase tracking-wide">How To Play</h2>
          </div>
          <button onClick={() => setModal(null)} className="glass-btn w-10 h-10 rounded-xl flex items-center justify-center">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-4 overflow-y-auto vel-scroll space-y-2 text-xs">
          {rows.map(([k, d]) => (
            <div key={k} className="flex items-center justify-between gap-3 bg-slate-900/75 border border-white/10 rounded-xl px-3 py-2">
              <span className="font-mono font-bold text-vel-accent shrink-0">{k}</span>
              <span className="text-slate-200 text-right">{d}</span>
            </div>
          ))}
          <p className="text-[11px] text-slate-400 pt-2">
            On phones and tablets, hold GAS and steer with multi-touch buttons or switch to the Virtual Wheel or Tilt Steering inside Settings. Landscape orientation is recommended for the best view.
          </p>
        </div>
      </div>
    </div>
  );
};

export const CreditsModal: React.FC = () => {
  const setModal = useGameStore((s) => s.setModal);
  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="glass-panel rounded-3xl w-full max-w-md p-5 space-y-3 text-center">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Info className="w-5 h-5 text-vel-accent" />
            <h2 className="font-black text-base uppercase">Credits</h2>
          </div>
          <button onClick={() => setModal(null)} className="glass-btn w-10 h-10 rounded-xl flex items-center justify-center">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="py-2 space-y-2 text-xs text-slate-300">
          <div className="text-xl font-black italic">
            VEL<span className="text-vel-accent">O</span>CITY: Unlimited Roads
          </div>
          <p>Original 3D open-world racing Progressive Web App built with open-source technology.</p>
          <p className="text-slate-400">
            Powered by React, TypeScript, Vite, Three.js, React Three Fiber, Drei, Rapier 3D Physics, Zustand, Tailwind CSS, IndexedDB, Workbox PWA & Web Audio API.
          </p>
          <p className="text-[11px] text-emerald-400 font-semibold">
            100% original procedural vehicles, textures, audio & icons. Zero ads, zero trackers, offline-ready.
          </p>
        </div>
      </div>
    </div>
  );
};

export const ToastStack: React.FC = () => {
  const toasts = useGameStore((s) => s.toasts);
  if (toasts.length === 0) return null;
  return (
    <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-1.5 pointer-events-none w-full max-w-xs px-3">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`rounded-2xl px-4 py-2 text-center border backdrop-blur-md shadow-xl animate-slide-up ${
            t.tone === 'gold'
              ? 'bg-amber-950/85 border-vel-gold/60 text-vel-gold'
              : t.tone === 'accent'
              ? 'bg-orange-950/85 border-vel-accent/60 text-orange-200'
              : 'bg-slate-900/85 border-white/20 text-white'
          }`}
        >
          <div className="text-xs font-black tracking-wide">{t.title}</div>
          {t.subtitle && <div className="text-[10px] text-slate-200/90">{t.subtitle}</div>}
        </div>
      ))}
    </div>
  );
};
