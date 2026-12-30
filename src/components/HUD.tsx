import React, { useEffect, useRef } from 'react';
import { Camera, Map as MapIcon, Pause, RotateCcw, Aperture } from 'lucide-react';
import { CAMERA_LABELS, useGameStore } from '../store/useGameStore';
import { useSaveStore } from '../store/useSaveStore';
import { dynamicVehicles, telemetry } from '../store/telemetry';
import {
  AVENUE_SAMPLES,
  BLVD_SAMPLES,
  COLLECTIBLES,
  DIRT_SAMPLES,
  MAIN_LOOP_SAMPLES,
  getNearestRoadPoint
} from '../game/world/worldData';
import { requestPlayerTeleport } from '../store/telemetry';
import { audioEngine } from '../game/audio/AudioEngine';

function formatRaceTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const cs = Math.floor((sec % 1) * 100);
  return `${m}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

export const HUD: React.FC = () => {
  const activeEvent = useGameStore((s) => s.activeEvent);
  const mode = useGameStore((s) => s.mode);
  const cameraMode = useGameStore((s) => s.cameraMode);
  const cycleCamera = useGameStore((s) => s.cycleCamera);
  const setModal = useGameStore((s) => s.setModal);
  const togglePause = useGameStore((s) => s.togglePause);
  const raceCountdown = useGameStore((s) => s.raceCountdown);
  const gpsLabel = useGameStore((s) => s.gpsLabel);
  const photoFilter = useGameStore((s) => s.photoFilter);
  const setPhotoFilter = useGameStore((s) => s.setPhotoFilter);
  const photoExposure = useGameStore((s) => s.photoExposure);
  const setPhotoExposure = useGameStore((s) => s.setPhotoExposure);
  const photoFov = useGameStore((s) => s.photoFov);
  const setPhotoFov = useGameStore((s) => s.setPhotoFov);
  const photoHideHud = useGameStore((s) => s.photoHideHud);
  const setPhotoHideHud = useGameStore((s) => s.setPhotoHideHud);
  const timeOfDay = useGameStore((s) => s.timeOfDay);
  const setTimeOfDay = useGameStore((s) => s.setTimeOfDay);
  const weather = useGameStore((s) => s.weather);
  const setWeather = useGameStore((s) => s.setWeather);
  const pushToast = useGameStore((s) => s.pushToast);

  const settings = useSaveStore((s) => s.settings);
  const collectiblesFound = useSaveStore((s) => s.collectiblesFound);

  const speedRef = useRef<HTMLSpanElement>(null);
  const unitRef = useRef<HTMLSpanElement>(null);
  const gearRef = useRef<HTMLSpanElement>(null);
  const rpmArcRef = useRef<SVGCircleElement>(null);
  const shiftLightRef = useRef<HTMLSpanElement>(null);
  const nitroBarRef = useRef<HTMLDivElement>(null);
  const surfaceRef = useRef<HTMLSpanElement>(null);
  const timerRef = useRef<HTMLDivElement>(null);
  const lapRef = useRef<HTMLDivElement>(null);
  const posRef = useRef<HTMLDivElement>(null);
  const driftWrapRef = useRef<HTMLDivElement>(null);
  const driftValRef = useRef<HTMLSpanElement>(null);
  const driftMultRef = useRef<HTMLSpanElement>(null);
  const driftTotalRef = useRef<HTMLDivElement>(null);
  const fpsRef = useRef<HTMLDivElement>(null);
  const minimapRef = useRef<HTMLCanvasElement>(null);

  // High-frequency HUD updater via rAF (bypasses React reconciliation!)
  useEffect(() => {
    let raf = 0;
    let lastDraw = 0;

    const tick = (now: number) => {
      if (now - lastDraw > 32) {
        lastDraw = now;
        const mph = settings.unitSystem === 'mph';
        const spd = Math.round(telemetry.speedKmh * (mph ? 0.621371 : 1));
        if (speedRef.current) speedRef.current.textContent = String(spd);
        if (unitRef.current) unitRef.current.textContent = mph ? 'MPH' : 'KM/H';
        if (gearRef.current) {
          gearRef.current.textContent = telemetry.gear === -1 ? 'R' : String(Math.max(1, telemetry.gear));
        }
        if (rpmArcRef.current) {
          const pct = Math.min(1, Math.max(0.03, (telemetry.rpm - 850) / 7650));
          const maxLen = 198; // ~270 deg arc on r=42
          rpmArcRef.current.style.strokeDashoffset = String(maxLen * (1 - pct));
          rpmArcRef.current.style.stroke = pct > 0.86 ? '#ef4444' : pct > 0.68 ? '#f59e0b' : '#22d3ee';
        }
        if (shiftLightRef.current) {
          const redline = telemetry.rpm > 7600 || telemetry.revLimiterHit;
          shiftLightRef.current.style.opacity = redline ? '1' : '0.18';
        }
        if (nitroBarRef.current) {
          nitroBarRef.current.style.width = `${Math.max(0, Math.min(100, telemetry.nitro))}%`;
        }
        if (surfaceRef.current) {
          surfaceRef.current.textContent = telemetry.surface.toUpperCase();
        }
        if (fpsRef.current && settings.showFps) {
          fpsRef.current.textContent = `${telemetry.fps} FPS`;
        }

        if (activeEvent) {
          if (timerRef.current) {
            const val =
              activeEvent.mode === 'drift'
                ? Math.max(0, 75 - telemetry.raceElapsedSec)
                : telemetry.raceElapsedSec;
            timerRef.current.textContent = formatRaceTime(val);
          }
          if (lapRef.current) {
            if (activeEvent.mode === 'drift') {
              lapRef.current.textContent = `TARGET ${activeEvent.goldTarget.toLocaleString()}`;
            } else if (activeEvent.mode === 'sprint' || activeEvent.mode === 'school') {
              lapRef.current.textContent = `GATE ${Math.min(telemetry.raceCheckpointIdx + 1, telemetry.raceTotalCheckpoints)}/${telemetry.raceTotalCheckpoints}`;
            } else {
              lapRef.current.textContent = `LAP ${telemetry.raceLap}/${telemetry.raceTotalLaps}`;
            }
          }
          if (posRef.current && activeEvent.aiCount > 0) {
            posRef.current.textContent = `${telemetry.racePosition}/${telemetry.raceTotalRacers}`;
          }
          if (driftTotalRef.current && activeEvent.mode === 'drift') {
            driftTotalRef.current.textContent = telemetry.driftTotalScore.toLocaleString();
          }
        }

        if (driftWrapRef.current && driftValRef.current && driftMultRef.current) {
          const show = telemetry.driftComboScore >= 30;
          driftWrapRef.current.style.opacity = show ? '1' : '0';
          driftWrapRef.current.style.transform = show ? 'translateY(0)' : 'translateY(-8px)';
          if (show) {
            driftValRef.current.textContent = telemetry.driftComboScore.toLocaleString();
            driftMultRef.current.textContent = `x${telemetry.driftMultiplier}`;
          }
        }

        // Draw crisp minimap on canvas
        const canvas = minimapRef.current;
        if (canvas) {
          const ctx = canvas.getContext('2d');
          if (ctx) {
            const w = canvas.width;
            const h = canvas.height;
            const cx = w * 0.5;
            const cy = h * 0.5;
            const scale = 0.28; // world meters -> canvas px

            ctx.clearRect(0, 0, w, h);
            ctx.fillStyle = 'rgba(7,11,20,0.82)';
            ctx.fillRect(0, 0, w, h);

            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(telemetry.yaw); // rotating player-up minimap!

            const drawLine = (pts: { x: number; z: number }[], closed: boolean, color: string, width: number) => {
              ctx.beginPath();
              pts.forEach((p, i) => {
                const px = (p.x - telemetry.x) * scale;
                const py = (telemetry.z - p.z) * scale;
                if (i === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
              });
              if (closed) ctx.closePath();
              ctx.strokeStyle = color;
              ctx.lineWidth = width;
              ctx.stroke();
            };

            drawLine(DIRT_SAMPLES, false, '#a16207', 2.8);
            drawLine(BLVD_SAMPLES, false, '#64748b', 3.5);
            drawLine(AVENUE_SAMPLES, false, '#64748b', 3.5);
            drawLine(MAIN_LOOP_SAMPLES, true, '#cbd5e1', 4.5);

            // Uncollected beacons
            for (const c of COLLECTIBLES) {
              if (collectiblesFound.includes(c.id)) continue;
              const bx = (c.x - telemetry.x) * scale;
              const by = (telemetry.z - c.z) * scale;
              ctx.fillStyle = '#fbbf24';
              ctx.beginPath();
              ctx.arc(bx, by, 2.8, 0, Math.PI * 2);
              ctx.fill();
            }

            // Traffic & AI dots
            for (let i = 0; i < dynamicVehicles.length; i++) {
              const v = dynamicVehicles[i];
              const vx = (v.x - telemetry.x) * scale;
              const vy = (telemetry.z - v.z) * scale;
              ctx.fillStyle = v.kind === 'racer' ? '#22d3ee' : 'rgba(226,232,240,0.65)';
              ctx.beginPath();
              ctx.arc(vx, vy, v.kind === 'racer' ? 3.5 : 2, 0, Math.PI * 2);
              ctx.fill();
            }

            // Next Race Checkpoint or GPS Pin
            const tx = telemetry.nextCheckpointX ?? telemetry.gpsTargetX;
            const tz = telemetry.nextCheckpointZ ?? telemetry.gpsTargetZ;
            if (tx !== null && tz !== null) {
              const px = (tx - telemetry.x) * scale;
              const py = (telemetry.z - tz) * scale;
              ctx.fillStyle = '#ff5a1f';
              ctx.beginPath();
              ctx.arc(px, py, 4.6, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = 1.4;
              ctx.stroke();
            }
            ctx.restore();

            // Player directional chevron at center
            ctx.fillStyle = '#ff5a1f';
            ctx.beginPath();
            ctx.moveTo(cx, cy - 6);
            ctx.lineTo(cx + 5, cy + 5);
            ctx.lineTo(cx, cy + 2.5);
            ctx.lineTo(cx - 5, cy + 5);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [settings.unitSystem, settings.showFps, activeEvent, collectiblesFound]);

  const handleRecover = () => {
    audioEngine.unlock();
    const road = getNearestRoadPoint(telemetry.x, telemetry.z);
    requestPlayerTeleport(road.x, road.y + 0.3, road.z, Math.atan2(road.tx, road.tz));
    pushToast('Recovered', 'Moved to nearest road', 'info');
  };

  const handleSnapshot = () => {
    const canvas = document.querySelector('canvas');
    if (!canvas) return;
    try {
      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `velocity-${Date.now()}.png`;
      a.click();
      pushToast('Photo Saved', 'Snapshot downloaded as PNG', 'gold');
    } catch {
      pushToast('Snapshot failed', undefined, 'info');
    }
  };

  const isPhoto = cameraMode === 'photo';
  const filterClass =
    photoFilter === 'warm'
      ? 'sepia-[.35] saturate-150'
      : photoFilter === 'noir'
      ? 'grayscale contrast-125'
      : photoFilter === 'cyber'
      ? 'hue-rotate-[18deg] saturate-150 contrast-110'
      : '';

  return (
    <>
      {isPhoto && filterClass && (
        <div className={`fixed inset-0 pointer-events-none z-0 backdrop-brightness-100 ${filterClass}`} />
      )}

      <div className="fixed inset-0 z-10 pointer-events-none safe-top safe-bottom safe-x flex flex-col justify-between">
        {/* TOP ROW: Minimap + Race Status + Quick Icon Buttons */}
        <div className="flex items-start justify-between gap-2">
          {/* Left: Minimap + GPS */}
          <div className="flex flex-col gap-1.5 pointer-events-auto">
            <button
              onClick={() => setModal('map')}
              className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden border border-white/25 shadow-xl bg-slate-950/75"
              title="Open World Map (M)"
            >
              <canvas ref={minimapRef} width={120} height={120} className="w-full h-full block" />
              <span className="absolute bottom-1 left-1 text-[8px] font-bold tracking-wider uppercase text-slate-200 bg-slate-950/85 px-1.5 py-0.5 rounded">
                MAP
              </span>
            </button>
            {gpsLabel && !activeEvent && (
              <div className="glass-panel rounded-lg px-2 py-1 text-[10px] font-bold text-vel-cyan max-w-[116px] truncate">
                GPS: {gpsLabel}
              </div>
            )}
            {settings.showFps && (
              <div ref={fpsRef} className="glass-panel rounded-md px-1.5 py-0.5 text-[10px] font-mono text-emerald-400 w-fit">
                60 FPS
              </div>
            )}
          </div>

          {/* Center: Race Header or Drift Combo */}
          <div className="flex flex-col items-center gap-1.5 min-w-0">
            {activeEvent && (
              <div className="glass-panel rounded-2xl px-3 sm:px-4 py-1.5 flex items-center gap-3 sm:gap-4">
                {activeEvent.aiCount > 0 && (
                  <div className="text-center">
                    <div className="text-[9px] font-bold text-slate-400 uppercase">POS</div>
                    <div ref={posRef} className="text-sm sm:text-base font-black text-vel-accent tabular-nums">1/4</div>
                  </div>
                )}
                <div className="text-center">
                  <div className="text-[9px] font-bold text-slate-400 uppercase">TIME</div>
                  <div ref={timerRef} className="text-sm sm:text-base font-black text-white tabular-nums font-mono">0:00.00</div>
                </div>
                <div className="text-center">
                  <div className="text-[9px] font-bold text-slate-400 uppercase">{activeEvent.mode === 'drift' ? 'SCORE' : 'PROGRESS'}</div>
                  <div
                    ref={activeEvent.mode === 'drift' ? driftTotalRef : lapRef}
                    className="text-xs sm:text-sm font-extrabold text-vel-cyan tabular-nums whitespace-nowrap"
                  >
                    {activeEvent.mode === 'drift' ? '0' : `LAP 1/${activeEvent.laps}`}
                  </div>
                </div>
              </div>
            )}

            {/* Floating Live Drift Combo */}
            <div
              ref={driftWrapRef}
              className="opacity-0 transition-all duration-150 bg-black/65 border border-vel-gold/50 rounded-xl px-3 py-1 flex items-center gap-2"
            >
              <span className="text-[10px] font-black tracking-wider text-vel-gold uppercase">DRIFT</span>
              <span ref={driftValRef} className="text-base sm:text-lg font-black text-white tabular-nums">0</span>
              <span ref={driftMultRef} className="text-xs font-black text-vel-accent">x1</span>
            </div>
          </div>

          {/* Right: Compact Action Controls */}
          <div className="flex items-center gap-1.5 pointer-events-auto">
            <HudIconBtn onClick={cycleCamera} label="Cam (C)">
              <Camera className="w-4 h-4" />
            </HudIconBtn>
            <HudIconBtn onClick={handleRecover} label="Recover (R)">
              <RotateCcw className="w-4 h-4" />
            </HudIconBtn>
            <HudIconBtn onClick={() => setModal('map')} label="Map (M)" className="hidden sm:flex">
              <MapIcon className="w-4 h-4" />
            </HudIconBtn>
            <HudIconBtn onClick={togglePause} label="Pause (Esc)">
              <Pause className="w-4 h-4" />
            </HudIconBtn>
          </div>
        </div>

        {/* Center Countdown Overlay */}
        {raceCountdown > 0 && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="text-7xl sm:text-9xl font-black italic text-vel-accent drop-shadow-[0_0_40px_rgba(255,90,31,0.75)] animate-pulse">
              {raceCountdown}
            </div>
          </div>
        )}

        {/* Dedicated Photo Mode Studio Bar */}
        {isPhoto && (
          <div className="pointer-events-auto self-center mb-2 glass-panel rounded-2xl p-2.5 flex flex-col gap-2 w-full max-w-lg">
            {!photoHideHud && (
              <>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[10px] font-black uppercase text-vel-cyan tracking-wider">{CAMERA_LABELS.photo}</span>
                  <div className="flex items-center gap-1">
                    {(['none', 'warm', 'noir', 'cyber'] as const).map((f) => (
                      <button
                        key={f}
                        onClick={() => setPhotoFilter(f)}
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold uppercase ${
                          photoFilter === f ? 'bg-vel-accent text-white' : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 text-[10px] font-bold text-slate-300">
                  <label className="flex flex-col gap-0.5">
                    <span>FOV {photoFov}°</span>
                    <input type="range" min={28} max={82} value={photoFov} onChange={(e) => setPhotoFov(Number(e.target.value))} className="accent-orange-500" />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span>EXP {photoExposure.toFixed(2)}</span>
                    <input type="range" min={0.6} max={1.65} step={0.05} value={photoExposure} onChange={(e) => setPhotoExposure(Number(e.target.value))} className="accent-orange-500" />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span>TIME {String(Math.floor(timeOfDay)).padStart(2, '0')}:00</span>
                    <input type="range" min={0} max={23.9} step={0.2} value={timeOfDay} onChange={(e) => setTimeOfDay(Number(e.target.value))} className="accent-orange-500" />
                  </label>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex gap-1">
                    {(['clear', 'cloudy', 'rain', 'storm', 'fog'] as const).map((w) => (
                      <button
                        key={w}
                        onClick={() => setWeather(w)}
                        className={`px-2 py-1 rounded-md text-[9px] font-bold uppercase border ${
                          weather === w ? 'border-vel-cyan bg-vel-cyan/20 text-white' : 'border-white/10 bg-slate-900/70 text-slate-400'
                        }`}
                      >
                        {w}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
            <div className="flex items-center justify-end gap-2">
              <button
                onClick={() => setPhotoHideHud(!photoHideHud)}
                className="glass-btn px-3 py-1.5 rounded-lg text-[11px] font-bold"
              >
                {photoHideHud ? 'Show Controls' : 'Hide UI'}
              </button>
              <button onClick={handleSnapshot} className="accent-btn px-3.5 py-1.5 rounded-lg text-xs font-black flex items-center gap-1">
                <Aperture className="w-3.5 h-3.5" />
                Save PNG
              </button>
            </div>
          </div>
        )}

        {/* Speedometer & Animated Radial Tachometer Cluster — dedicated unobstructed area */}
        <div className="flex items-end justify-end pb-1 pointer-events-none">
          <div className="glass-panel rounded-2xl px-3.5 py-2 min-w-[184px] sm:min-w-[206px] fixed top-20 right-3 lg:static lg:top-auto lg:right-auto">
            <div className="flex items-center gap-2.5">
              <div className="relative w-16 h-16 sm:w-20 sm:h-20 shrink-0">
                <svg viewBox="0 0 100 100" className="w-full h-full -rotate-[225deg]">
                  <circle cx="50" cy="50" r="42" fill="none" stroke="rgba(148,163,184,0.22)" strokeWidth="8" strokeDasharray="198 264" strokeLinecap="round" />
                  <circle ref={rpmArcRef} cx="50" cy="50" r="42" fill="none" stroke="#22d3ee" strokeWidth="8" strokeDasharray="198 264" strokeDashoffset="190" strokeLinecap="round" />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span ref={gearRef} className="text-lg sm:text-xl font-black text-vel-accent leading-none">1</span>
                  <span ref={shiftLightRef} className="w-2 h-2 rounded-full bg-red-500 mt-1 shadow-[0_0_8px_#ef4444] opacity-20" />
                </div>
              </div>

              <div className="flex-1 min-w-[92px]">
                <div className="flex items-baseline gap-1">
                  <span ref={speedRef} className="text-2xl sm:text-4xl font-black italic tabular-nums leading-none text-white">
                    0
                  </span>
                  <span ref={unitRef} className="text-[10px] font-bold text-slate-400">KM/H</span>
                </div>

                {/* Nitro Bar + Surface pill */}
                <div className="flex items-center justify-between gap-2.5 text-[9px] font-bold text-vel-cyan mt-2">
                  <span className="shrink-0">N2O</span>
                  <span ref={surfaceRef} className="text-slate-300 truncate">{mode === 'freeroam' ? 'ASPHALT' : mode.toUpperCase()}</span>
                </div>
                <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden mt-0.5">
                  <div ref={nitroBarRef} className="h-full w-full bg-gradient-to-r from-cyan-400 to-blue-500 rounded-full" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

const HudIconBtn: React.FC<{
  onClick: () => void;
  label: string;
  className?: string;
  children: React.ReactNode;
}> = ({ onClick, label, className = '', children }) => (
  <button
    onClick={onClick}
    aria-label={label}
    title={label}
    className={`glass-btn w-11 h-11 rounded-xl flex items-center justify-center text-slate-100 ${className}`}
  >
    {children}
  </button>
);
