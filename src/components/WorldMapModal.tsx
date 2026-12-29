import React, { useState } from 'react';
import { MapPin, Navigation, X, Zap } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { useSaveStore } from '../store/useSaveStore';
import {
  AVENUE_SAMPLES,
  BLVD_SAMPLES,
  COLLECTIBLES,
  DIRT_SAMPLES,
  LANDMARKS,
  LandmarkDef,
  MAIN_LOOP_SAMPLES,
  getTerrainHeight
} from '../game/world/worldData';
import { requestPlayerTeleport, telemetry } from '../store/telemetry';

function toSvg(x: number, z: number) {
  const sx = ((x + 310) / 620) * 500;
  const sy = ((z + 250) / 530) * 420;
  return `${sx.toFixed(1)},${sy.toFixed(1)}`;
}

export const WorldMapModal: React.FC = () => {
  const setModal = useGameStore((s) => s.setModal);
  const setScreen = useGameStore((s) => s.setScreen);
  const setGpsLabel = useGameStore((s) => s.setGpsLabel);
  const pushToast = useGameStore((s) => s.pushToast);
  const collectiblesFound = useSaveStore((s) => s.collectiblesFound);
  const [selected, setSelected] = useState<LandmarkDef>(LANDMARKS[0]);

  const pathFor = (pts: { x: number; z: number }[], closed: boolean) =>
    pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${toSvg(p.x, p.z)}`).join(' ') + (closed ? ' Z' : '');

  const handleSetGps = () => {
    telemetry.gpsTargetX = selected.x;
    telemetry.gpsTargetZ = selected.z;
    setGpsLabel(selected.name);
    pushToast('GPS Route Set', selected.name, 'info');
    setModal(null);
  };

  const handleFastTravel = () => {
    if (selected.kind === 'garage') {
      setScreen('garage');
      return;
    }
    const y = Math.max(0.25, getTerrainHeight(selected.x, selected.z) + 0.35);
    requestPlayerTeleport(selected.x, y, selected.z, selected.yaw);
    telemetry.gpsTargetX = null;
    telemetry.gpsTargetZ = null;
    setGpsLabel(null);
    pushToast('Fast Travelled', selected.name, 'accent');
    setModal(null);
  };

  const playerPt = toSvg(telemetry.x, telemetry.z).split(',');

  return (
    <div className="fixed inset-0 z-40 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6">
      <div className="glass-panel rounded-3xl w-full max-w-4xl max-h-[92dvh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
          <div>
            <h2 className="font-black text-base sm:text-lg tracking-wide uppercase">Solis Valley World Map</h2>
            <p className="text-[11px] text-slate-400">
              Beacons found: <span className="text-vel-gold font-bold">{collectiblesFound.length}/{COLLECTIBLES.length}</span>
            </p>
          </div>
          <button onClick={() => setModal(null)} className="glass-btn w-10 h-10 rounded-xl flex items-center justify-center">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Map Canvas + Details */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-3 sm:p-4 overflow-y-auto vel-scroll">
          <div className="md:col-span-2 bg-[#0b1526] rounded-2xl border border-white/10 overflow-hidden aspect-[500/420]">
            <svg viewBox="0 0 500 420" className="w-full h-full block">
              {/* Ocean */}
              <rect x="0" y="312" width="500" height="108" fill="#075985" opacity="0.65" />
              {/* Peninsula */}
              <ellipse cx="292" cy="376" rx="76" ry="34" fill="#3f624c" />
              {/* Desert biome wash */}
              <ellipse cx="425" cy="190" rx="85" ry="120" fill="#a16207" opacity="0.22" />
              {/* Drift Plaza & Proving Grounds */}
              <circle cx={toSvg(110, 66).split(',')[0]} cy={toSvg(110, 66).split(',')[1]} r="28" fill="#1e293b" stroke="#ff5a1f" strokeWidth="1.5" />
              <rect x={Number(toSvg(-156, 26).split(',')[0])} y={Number(toSvg(-156, 26).split(',')[1])} width="66" height="54" rx="4" fill="#1e293b" stroke="#64748b" />

              {/* Roads */}
              <path d={pathFor(DIRT_SAMPLES, false)} fill="none" stroke="#b45309" strokeWidth="5" strokeLinecap="round" />
              <path d={pathFor(BLVD_SAMPLES, false)} fill="none" stroke="#64748b" strokeWidth="7" strokeLinecap="round" />
              <path d={pathFor(AVENUE_SAMPLES, false)} fill="none" stroke="#64748b" strokeWidth="7" strokeLinecap="round" />
              <path d={pathFor(MAIN_LOOP_SAMPLES, true)} fill="none" stroke="#cbd5e1" strokeWidth="8.5" strokeLinejoin="round" />

              {/* Collectible Beacons */}
              {COLLECTIBLES.map((c) => {
                const [cx, cy] = toSvg(c.x, c.z).split(',');
                const found = collectiblesFound.includes(c.id);
                return (
                  <circle
                    key={c.id}
                    cx={cx}
                    cy={cy}
                    r={found ? 3 : 4.8}
                    fill={found ? '#475569' : '#fbbf24'}
                    stroke="#0f172a"
                    strokeWidth="1"
                  />
                );
              })}

              {/* Landmarks */}
              {LANDMARKS.map((lm) => {
                const [lx, ly] = toSvg(lm.x, lm.z).split(',');
                const active = selected.id === lm.id;
                return (
                  <g
                    key={lm.id}
                    onClick={() => setSelected(lm)}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={lx}
                      cy={ly}
                      r={active ? 10 : 7.5}
                      fill={active ? '#ff5a1f' : '#22d3ee'}
                      stroke="#ffffff"
                      strokeWidth={active ? 2.5 : 1.5}
                    />
                  </g>
                );
              })}

              {/* Player Marker */}
              <circle cx={playerPt[0]} cy={playerPt[1]} r="7" fill="#22c55e" stroke="#ffffff" strokeWidth="2.5" />
            </svg>
          </div>

          <div className="flex flex-col justify-between gap-3">
            <div className="space-y-1.5 max-h-56 md:max-h-72 overflow-y-auto vel-scroll pr-1">
              {LANDMARKS.map((lm) => (
                <button
                  key={lm.id}
                  onClick={() => setSelected(lm)}
                  className={`w-full text-left px-3 py-2 rounded-xl border text-xs transition flex items-center gap-2 ${
                    selected.id === lm.id
                      ? 'bg-vel-accent/20 border-vel-accent text-white'
                      : 'bg-slate-900/70 border-white/10 text-slate-300 hover:border-white/30'
                  }`}
                >
                  <MapPin className="w-3.5 h-3.5 text-vel-cyan shrink-0" />
                  <span className="font-bold truncate">{lm.name}</span>
                </button>
              ))}
            </div>

            <div className="bg-slate-900/85 border border-white/10 rounded-2xl p-3 space-y-2.5">
              <div>
                <div className="font-black text-sm text-white">{selected.name}</div>
                <p className="text-[11px] text-slate-400 mt-0.5">{selected.description}</p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button onClick={handleSetGps} className="glass-btn rounded-xl py-2.5 text-xs font-bold flex items-center justify-center gap-1 min-h-[44px]">
                  <Navigation className="w-3.5 h-3.5 text-vel-cyan" />
                  Set GPS
                </button>
                <button onClick={handleFastTravel} className="accent-btn rounded-xl py-2.5 text-xs font-black flex items-center justify-center gap-1 min-h-[44px]">
                  <Zap className="w-3.5 h-3.5" />
                  {selected.kind === 'garage' ? 'Open' : 'Travel'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
