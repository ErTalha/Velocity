import React from 'react';
import { Award, Home, Play, RotateCcw, Trophy } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const cs = Math.floor((sec % 1) * 100);
  return `${m}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

export const RaceResults: React.FC = () => {
  const result = useGameStore((s) => s.raceResult);
  const startEvent = useGameStore((s) => s.startEvent);
  const startFreeRoam = useGameStore((s) => s.startFreeRoam);
  const setScreen = useGameStore((s) => s.setScreen);

  if (!result) return null;

  const medalColor =
    result.medal === 'gold'
      ? 'text-yellow-400 border-yellow-400/50 bg-yellow-950/50'
      : result.medal === 'silver'
      ? 'text-slate-200 border-slate-300/50 bg-slate-800/70'
      : 'text-amber-500 border-amber-500/50 bg-amber-950/50';

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="glass-panel rounded-3xl w-full max-w-md p-6 text-center space-y-4 animate-slide-up">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-vel-accent/20 border border-vel-accent/50 text-xs font-black uppercase text-vel-accent">
          <Trophy className="w-3.5 h-3.5" />
          Event Complete
        </div>

        <div>
          <h2 className="text-2xl font-black italic uppercase tracking-tight">{result.eventTitle}</h2>
          {result.isNewBest && (
            <div className="text-xs font-bold text-vel-gold mt-1">NEW PERSONAL RECORD!</div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="bg-slate-900/80 border border-white/10 rounded-2xl p-3">
            <div className="text-[10px] font-bold uppercase text-slate-400">
              {result.mode === 'drift' ? 'Drift Score' : 'Finish Time'}
            </div>
            <div className="text-xl font-black text-white font-mono mt-0.5">
              {result.mode === 'drift' ? result.driftScore.toLocaleString() : formatTime(result.timeSec)}
            </div>
          </div>

          <div className={`border rounded-2xl p-3 flex flex-col items-center justify-center ${medalColor}`}>
            <Award className="w-5 h-5 mb-0.5" />
            <div className="text-sm font-black uppercase">
              {result.medal ?? 'Finished'} {result.totalRacers > 1 ? `• P${result.position}` : ''}
            </div>
          </div>
        </div>

        <div className="bg-slate-900/80 border border-white/10 rounded-2xl p-3 flex items-center justify-around">
          <div>
            <div className="text-[10px] font-bold text-slate-400 uppercase">Credits</div>
            <div className="text-lg font-black text-vel-gold">+${result.creditsEarned.toLocaleString()}</div>
          </div>
          <div className="w-px h-8 bg-white/10" />
          <div>
            <div className="text-[10px] font-bold text-slate-400 uppercase">Experience</div>
            <div className="text-lg font-black text-vel-cyan">+{result.xpEarned} XP</div>
          </div>
        </div>

        {result.leveledUp && (
          <div className="text-xs font-black uppercase tracking-wider text-emerald-400 bg-emerald-950/60 border border-emerald-500/30 rounded-xl py-2">
            Level Up! You are now Level {result.newLevel}
          </div>
        )}

        <div className="grid grid-cols-3 gap-2 pt-1">
          <button onClick={() => startEvent(result.eventId)} className="glass-btn rounded-xl py-3 text-xs font-bold flex items-center justify-center gap-1 min-h-[46px]">
            <RotateCcw className="w-3.5 h-3.5" />
            Retry
          </button>
          <button onClick={startFreeRoam} className="accent-btn rounded-xl py-3 text-xs font-black flex items-center justify-center gap-1 min-h-[46px]">
            <Play className="w-3.5 h-3.5 fill-white" />
            Roam
          </button>
          <button onClick={() => setScreen('menu')} className="glass-btn rounded-xl py-3 text-xs font-bold flex items-center justify-center gap-1 min-h-[46px]">
            <Home className="w-3.5 h-3.5" />
            Menu
          </button>
        </div>
      </div>
    </div>
  );
};
