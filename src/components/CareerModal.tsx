import React, { useState } from 'react';
import { Calendar, Check, Flag, Lock, Trophy, X } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { useSaveStore } from '../store/useSaveStore';
import { RACE_EVENTS } from '../game/config/events';
import { getDailyChallenges } from '../game/config/achievements';
import { audioEngine } from '../game/audio/AudioEngine';

export const CareerModal: React.FC = () => {
  const [tab, setTab] = useState<'events' | 'daily'>('events');
  const setModal = useGameStore((s) => s.setModal);
  const startEvent = useGameStore((s) => s.startEvent);
  const pushToast = useGameStore((s) => s.pushToast);

  const level = useSaveStore((s) => s.level);
  const records = useSaveStore((s) => s.records);
  const dailyDistanceKm = useSaveStore((s) => s.dailyDistanceKm);
  const dailyDriftPoints = useSaveStore((s) => s.dailyDriftPoints);
  const dailyTopSpeedKmh = useSaveStore((s) => s.dailyTopSpeedKmh);
  const dailyClaimed = useSaveStore((s) => s.dailyClaimed);
  const claimDailyChallenge = useSaveStore((s) => s.claimDailyChallenge);
  const sfxVol = useSaveStore((s) => s.settings.sfxVolume);

  const dailies = getDailyChallenges();

  const progressFor = (metric: string) => {
    if (metric === 'distance_km') return dailyDistanceKm;
    if (metric === 'drift_pts') return dailyDriftPoints;
    if (metric === 'top_speed') return dailyTopSpeedKmh;
    return 0;
  };

  return (
    <div className="fixed inset-0 z-40 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6">
      <div className="glass-panel rounded-3xl w-full max-w-3xl max-h-[90dvh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-vel-accent" />
            <h2 className="font-black text-base sm:text-lg uppercase tracking-wide">Career & Events</h2>
          </div>
          <button onClick={() => setModal(null)} className="glass-btn w-10 h-10 rounded-xl flex items-center justify-center">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex gap-2 px-4 pt-3">
          <button
            onClick={() => setTab('events')}
            className={`px-4 py-2 rounded-xl text-xs font-black uppercase ${
              tab === 'events' ? 'bg-vel-accent text-white' : 'bg-slate-800/80 text-slate-300'
            }`}
          >
            <Flag className="w-3.5 h-3.5 inline mr-1.5" />
            Events ({RACE_EVENTS.length})
          </button>
          <button
            onClick={() => setTab('daily')}
            className={`px-4 py-2 rounded-xl text-xs font-black uppercase ${
              tab === 'daily' ? 'bg-vel-accent text-white' : 'bg-slate-800/80 text-slate-300'
            }`}
          >
            <Calendar className="w-3.5 h-3.5 inline mr-1.5" />
            Daily Challenges
          </button>
        </div>

        <div className="p-4 overflow-y-auto vel-scroll grid grid-cols-1 sm:grid-cols-2 gap-3">
          {tab === 'events'
            ? RACE_EVENTS.map((ev) => {
                const locked = level < ev.requiredLevel;
                const rec = records[ev.id];
                return (
                  <div
                    key={ev.id}
                    className={`rounded-2xl border p-3.5 flex flex-col justify-between gap-2.5 ${
                      locked ? 'bg-slate-900/50 border-white/10 opacity-70' : 'bg-slate-900/85 border-white/15'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-vel-cyan/15 text-vel-cyan">
                          {ev.mode}
                        </span>
                        {rec?.medal && (
                          <span className="text-[10px] font-black uppercase text-vel-gold">{rec.medal} medal</span>
                        )}
                      </div>
                      <h3 className="font-black text-sm text-white mt-1.5">{ev.title}</h3>
                      <p className="text-[11px] text-slate-400 mt-0.5">{ev.description}</p>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10">
                      <div className="text-[11px]">
                        <span className="text-vel-gold font-black">${ev.rewardCredits.toLocaleString()}</span>
                        <span className="text-slate-500 mx-1">•</span>
                        <span className="text-vel-cyan font-bold">+{ev.rewardXp} XP</span>
                      </div>
                      <button
                        disabled={locked}
                        onClick={() => {
                          audioEngine.unlock();
                          audioEngine.playClick(sfxVol);
                          startEvent(ev.id);
                        }}
                        className={`px-3.5 py-2 rounded-xl text-xs font-black min-h-[40px] flex items-center gap-1 ${
                          locked ? 'bg-slate-800 text-slate-500' : 'accent-btn text-white'
                        }`}
                      >
                        {locked ? <><Lock className="w-3 h-3" /> LVL {ev.requiredLevel}</> : 'RACE'}
                      </button>
                    </div>
                  </div>
                );
              })
            : dailies.map((d) => {
                const cur = Math.min(d.goal, progressFor(d.metric));
                const done = cur >= d.goal;
                const claimed = dailyClaimed.includes(d.id);
                const pct = Math.min(100, (cur / d.goal) * 100);
                return (
                  <div key={d.id} className="rounded-2xl border border-white/15 bg-slate-900/85 p-3.5 flex flex-col justify-between gap-2.5">
                    <div>
                      <div className="font-black text-sm text-white">{d.title}</div>
                      <p className="text-[11px] text-slate-400 mt-0.5">{d.description}</p>
                      <div className="h-2 bg-slate-800 rounded-full overflow-hidden mt-2">
                        <div className="h-full bg-vel-cyan rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                      <div className="text-[10px] text-slate-400 mt-1 tabular-nums">
                        {cur.toFixed(d.metric === 'distance_km' ? 1 : 0)} / {d.goal}
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-1 border-t border-white/10">
                      <span className="text-[11px] font-black text-vel-gold">${d.rewardCredits.toLocaleString()}</span>
                      <button
                        disabled={!done || claimed}
                        onClick={() => {
                          if (claimDailyChallenge(d.id, d.rewardCredits, d.rewardXp)) {
                            pushToast('Daily Claimed!', `+$${d.rewardCredits.toLocaleString()}`, 'gold');
                          }
                        }}
                        className={`px-3 py-1.5 rounded-xl text-[11px] font-black min-h-[38px] flex items-center gap-1 ${
                          claimed
                            ? 'bg-emerald-950/70 text-emerald-400'
                            : done
                            ? 'accent-btn text-white'
                            : 'bg-slate-800 text-slate-500'
                        }`}
                      >
                        {claimed ? <><Check className="w-3.5 h-3.5" /> Claimed</> : done ? 'Claim' : 'In Progress'}
                      </button>
                    </div>
                  </div>
                );
              })}
        </div>
      </div>
    </div>
  );
};
