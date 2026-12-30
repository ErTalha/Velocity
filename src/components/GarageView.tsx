import React, { useState } from 'react';
import { ArrowLeft, Check, Lock, Play, Sparkles, Wrench } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { useSaveStore } from '../store/useSaveStore';
import {
  DecalStyle,
  PAINT_SWATCHES,
  SpoilerStyle,
  UNDERGLOW_OPTIONS,
  UPGRADE_META,
  VEHICLES,
  VehicleUpgrades,
  WheelStyle,
  computeEffectiveStats,
  getUpgradeCost,
  getVehicleSpec
} from '../game/config/vehicles';
import { audioEngine } from '../game/audio/AudioEngine';

export const GarageView: React.FC = () => {
  const [previewPart, setPreviewPart] = useState<keyof VehicleUpgrades | null>(null);
  const setScreen = useGameStore((s) => s.setScreen);
  const startFreeRoam = useGameStore((s) => s.startFreeRoam);
  const pushToast = useGameStore((s) => s.pushToast);
  const garageTab = useGameStore((s) => s.garageTab);
  const setGarageTab = useGameStore((s) => s.setGarageTab);

  const credits = useSaveStore((s) => s.credits);
  const selectedId = useSaveStore((s) => s.selectedVehicle);
  const owned = useSaveStore((s) => s.ownedVehicles);
  const customizations = useSaveStore((s) => s.customizations[selectedId]);
  const upgrades = useSaveStore((s) => s.upgrades[selectedId]);
  const selectVehicle = useSaveStore((s) => s.selectVehicle);
  const buyVehicle = useSaveStore((s) => s.buyVehicle);
  const updateCustomization = useSaveStore((s) => s.updateCustomization);
  const upgradePart = useSaveStore((s) => s.upgradePart);
  const sfxVol = useSaveStore((s) => s.settings.sfxVolume);

  const spec = getVehicleSpec(selectedId);
  const curStats = computeEffectiveStats(spec, upgrades);
  const previewUpgrades: VehicleUpgrades =
    previewPart && upgrades[previewPart] < 5
      ? { ...upgrades, [previewPart]: upgrades[previewPart] + 1 }
      : garageTab === 'upgrades'
      ? {
          engine: Math.min(5, upgrades.engine + 1),
          transmission: Math.min(5, upgrades.transmission + 1),
          brakes: Math.min(5, upgrades.brakes + 1),
          tires: Math.min(5, upgrades.tires + 1),
          suspension: Math.min(5, upgrades.suspension + 1),
          nitro: Math.min(5, upgrades.nitro + 1)
        }
      : upgrades;
  const nextStats = computeEffectiveStats(spec, previewUpgrades);
  const isOwned = owned.includes(selectedId);

  const tap = (fn: () => void) => {
    audioEngine.unlock();
    audioEngine.playClick(sfxVol);
    fn();
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between safe-top safe-bottom safe-x">
      {/* Top Header + Compact Horizontal Vehicle Selector */}
      <div className="space-y-2 pointer-events-auto">
        <div className="flex items-center justify-between gap-2">
          <button
            onClick={() => tap(() => setScreen('menu'))}
            className="glass-btn rounded-xl px-3.5 py-2 flex items-center gap-1.5 text-xs sm:text-sm font-bold min-h-[42px]"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>

          <div className="glass-panel rounded-xl px-3 py-1.5 flex items-center gap-1.5">
            <Wrench className="w-4 h-4 text-vel-accent" />
            <span className="font-black text-xs sm:text-sm tracking-wide uppercase">Garage</span>
          </div>

          <div className="flex items-center gap-2">
            <div className="glass-panel rounded-xl px-3 py-1.5 flex items-center gap-1 text-xs sm:text-sm font-black">
              <span className="text-vel-gold">$</span>
              <span className="tabular-nums">{credits.toLocaleString()}</span>
            </div>
            <button
              onClick={() => tap(startFreeRoam)}
              className="accent-btn rounded-xl px-3.5 py-2 flex items-center gap-1.5 text-xs font-black min-h-[42px]"
            >
              <Play className="w-3.5 h-3.5 fill-white" />
              <span className="hidden sm:inline">DRIVE</span>
            </button>
          </div>
        </div>

        {/* Sleek single-row vehicle switcher keeping center 3D car unobstructed */}
        <div className="flex gap-2 overflow-x-auto pb-0.5 max-w-xl">
          {VEHICLES.map((v) => {
            const unlocked = owned.includes(v.id);
            const active = v.id === selectedId;
            return (
              <button
                key={v.id}
                onClick={() => {
                  if (unlocked) tap(() => selectVehicle(v.id));
                  else {
                    const ok = buyVehicle(v.id);
                    if (ok) {
                      audioEngine.playBeep(true, sfxVol);
                      pushToast('Vehicle Purchased!', `${v.name} added to your garage`, 'gold');
                    } else {
                      pushToast('Not Enough Credits', `Need $${v.price.toLocaleString()}`, 'info');
                    }
                  }
                }}
                className={`rounded-xl px-3 py-1.5 text-left transition-all border shrink-0 backdrop-blur-md ${
                  active
                    ? 'bg-slate-950/90 border-vel-accent ring-1 ring-vel-accent/55 text-white shadow-lg'
                    : 'bg-slate-950/75 border-white/15 hover:border-white/35 text-slate-200'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-black whitespace-nowrap">{v.name}</span>
                  {unlocked ? (
                    active ? <Check className="w-3 h-3 text-vel-accent" /> : null
                  ) : (
                    <Lock className="w-3 h-3 text-vel-gold" />
                  )}
                </div>
                <div className="text-[10px] text-slate-200 flex items-center gap-2">
                  <span>{v.category}</span>
                  <span className={unlocked ? 'text-emerald-400 font-bold' : 'text-vel-gold font-bold'}>
                    {unlocked ? 'OWNED' : `$${v.price.toLocaleString()}`}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom (mobile) / Right-Docked (desktop) Customization Panel */}
      <div className="flex justify-end w-full">
        <div className="glass-panel rounded-3xl p-3 w-full lg:w-[356px] max-h-[38vh] lg:max-h-[68vh] flex flex-col pointer-events-auto">
          {/* Performance Bars with live emerald before/after preview */}
          <div className="grid grid-cols-3 lg:grid-cols-2 gap-x-3 gap-y-1.5 pb-2 border-b border-white/10">
            <StatBar label="Speed" cur={curStats.speedScore} next={nextStats.speedScore} suffix={`${Math.round(curStats.topSpeedKmh)}`} />
            <StatBar label="Accel" cur={curStats.accelScore} next={nextStats.accelScore} />
            <StatBar label="Grip" cur={curStats.handlingScore} next={nextStats.handlingScore} />
            <StatBar label="Brake" cur={curStats.brakeScore} next={nextStats.brakeScore} />
            <StatBar label="Dirt" cur={curStats.offroadScore} next={nextStats.offroadScore} />
            <StatBar label="Nitro" cur={curStats.nitroScore} next={nextStats.nitroScore} />
          </div>

          {/* Tabs */}
          <div className="grid grid-cols-4 gap-1 my-2">
            {(['paint', 'wheels', 'body', 'upgrades'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => tap(() => { setGarageTab(tab); setPreviewPart(null); })}
                className={`py-1.5 rounded-xl text-[11px] font-bold uppercase tracking-wide transition ${
                  garageTab === tab ? 'bg-vel-accent text-white' : 'bg-slate-800/80 text-slate-300'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {/* Active Tab Controls */}
          <div className="vel-scroll overflow-y-auto pr-1 space-y-2.5 flex-1">
            {!isOwned ? (
              <div className="text-center py-4">
                <p className="text-xs text-slate-300 mb-3">{spec.tagline}</p>
                <button
                  onClick={() => {
                    if (buyVehicle(selectedId)) pushToast('Unlocked!', `${spec.name} is yours!`, 'gold');
                    else pushToast('Insufficient Funds', `Earn $${(spec.price - credits).toLocaleString()} more`, 'info');
                  }}
                  className="accent-btn rounded-xl px-5 py-2.5 text-xs font-black"
                >
                  BUY FOR ${spec.price.toLocaleString()}
                </button>
              </div>
            ) : garageTab === 'paint' ? (
              <>
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-400 mb-1">Body Paint</div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {PAINT_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        onClick={() => tap(() => updateCustomization(selectedId, { paintColor: hex }))}
                        className={`h-8 rounded-lg border-2 transition ${
                          customizations.paintColor.toLowerCase() === hex.toLowerCase() ? 'border-white scale-105' : 'border-transparent'
                        }`}
                        style={{ backgroundColor: hex }}
                        aria-label={`Paint ${hex}`}
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-400 mb-1">Underglow</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {UNDERGLOW_OPTIONS.map((opt) => (
                      <button
                        key={opt.label}
                        onClick={() => tap(() => updateCustomization(selectedId, { underglow: opt.value }))}
                        className={`py-1.5 rounded-lg text-[11px] font-bold border ${
                          customizations.underglow === opt.value
                            ? 'bg-slate-700 border-vel-cyan text-white'
                            : 'bg-slate-900/70 border-white/10 text-slate-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-[10px] font-bold uppercase text-slate-400 mb-0.5">
                    <span>Window Tint</span>
                    <span>{Math.round(customizations.windowTint * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={0.95}
                    step={0.05}
                    value={customizations.windowTint}
                    onChange={(e) => updateCustomization(selectedId, { windowTint: Number(e.target.value) })}
                    className="w-full accent-orange-500"
                  />
                </div>
              </>
            ) : garageTab === 'wheels' ? (
              <>
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-400 mb-1">Rim Style</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['twin5', 'mesh', 'offroad'] as WheelStyle[]).map((ws) => (
                      <button
                        key={ws}
                        onClick={() => tap(() => updateCustomization(selectedId, { wheelStyle: ws }))}
                        className={`py-2 rounded-xl text-xs font-bold uppercase border ${
                          customizations.wheelStyle === ws
                            ? 'bg-vel-accent/25 border-vel-accent text-white'
                            : 'bg-slate-900/70 border-white/10 text-slate-300'
                        }`}
                      >
                        {ws === 'twin5' ? 'Twin-5' : ws}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-400 mb-1">Rim Finish</div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {['#e2e8f0', '#94a3b8', '#fbbf24', '#1e293b'].map((c) => (
                      <button
                        key={c}
                        onClick={() => tap(() => updateCustomization(selectedId, { wheelColor: c }))}
                        className={`h-8 rounded-lg border-2 ${customizations.wheelColor === c ? 'border-white' : 'border-transparent'}`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-[10px] font-bold uppercase text-slate-400 mb-0.5">
                    <span>Ride Height</span>
                    <span>{customizations.suspensionOffset >= 0 ? '+' : ''}{Math.round(customizations.suspensionOffset * 100)} cm</span>
                  </div>
                  <input
                    type="range"
                    min={-0.06}
                    max={0.08}
                    step={0.01}
                    value={customizations.suspensionOffset}
                    onChange={(e) => updateCustomization(selectedId, { suspensionOffset: Number(e.target.value) })}
                    className="w-full accent-orange-500"
                  />
                </div>
              </>
            ) : garageTab === 'body' ? (
              <>
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-400 mb-1">Spoiler</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['none', 'lip', 'gt_wing'] as SpoilerStyle[]).map((sp) => (
                      <button
                        key={sp}
                        onClick={() => tap(() => updateCustomization(selectedId, { spoiler: sp }))}
                        className={`py-2 rounded-xl text-xs font-bold uppercase border ${
                          customizations.spoiler === sp
                            ? 'bg-vel-accent/25 border-vel-accent text-white'
                            : 'bg-slate-900/70 border-white/10 text-slate-300'
                        }`}
                      >
                        {sp === 'gt_wing' ? 'GT Wing' : sp}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-400 mb-1">Racing Decal</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['none', 'stripe', 'side_bolt'] as DecalStyle[]).map((dc) => (
                      <button
                        key={dc}
                        onClick={() => tap(() => updateCustomization(selectedId, { decal: dc }))}
                        className={`py-2 rounded-xl text-xs font-bold uppercase border ${
                          customizations.decal === dc
                            ? 'bg-vel-accent/25 border-vel-accent text-white'
                            : 'bg-slate-900/70 border-white/10 text-slate-300'
                        }`}
                      >
                        {dc === 'side_bolt' ? 'Side Bolt' : dc}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-400 mb-1">License Plate</div>
                  <input
                    type="text"
                    maxLength={8}
                    value={customizations.plate}
                    onChange={(e) => updateCustomization(selectedId, { plate: e.target.value.toUpperCase() })}
                    className="w-full rounded-xl bg-slate-900 border border-white/20 px-3 py-1.5 text-sm font-mono uppercase tracking-widest text-white"
                  />
                </div>
              </>
            ) : (
              <div className="space-y-1.5">
                {UPGRADE_META.map((u) => {
                  const lvl = upgrades[u.key];
                  const cost = getUpgradeCost(u.key, lvl);
                  const maxed = lvl >= 5;
                  return (
                    <div
                      key={u.key}
                      onMouseEnter={() => setPreviewPart(u.key)}
                      onMouseLeave={() => setPreviewPart(null)}
                      className="bg-slate-900/75 border border-white/10 hover:border-emerald-400/50 rounded-xl p-2 flex items-center justify-between gap-2 transition"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white flex items-center gap-1.5">
                          <Sparkles className="w-3 h-3 text-vel-cyan shrink-0" />
                          <span>{u.label}</span>
                          <span className="text-[10px] text-vel-accent font-black">LV {lvl}/5</span>
                        </div>
                        <div className="flex gap-1 mt-1">
                          {[0, 1, 2, 3, 4].map((pip) => (
                            <div
                              key={pip}
                              className={`h-1.5 w-4 rounded-full ${pip < lvl ? 'bg-vel-cyan' : 'bg-slate-700'}`}
                            />
                          ))}
                        </div>
                      </div>
                      <button
                        disabled={maxed}
                        onClick={() => {
                          if (upgradePart(selectedId, u.key)) {
                            audioEngine.playBeep(true, sfxVol);
                            pushToast(`${u.label} Upgraded`, `Stage ${lvl + 1} installed`, 'gold');
                          } else {
                            pushToast('Not Enough Credits', `Need $${cost.toLocaleString()}`, 'info');
                          }
                        }}
                        className={`px-3 py-1.5 rounded-xl text-[11px] font-black shrink-0 min-h-[36px] ${
                          maxed
                            ? 'bg-emerald-950/70 text-emerald-400 border border-emerald-500/30'
                            : 'accent-btn text-white'
                        }`}
                      >
                        {maxed ? 'MAX' : `$${cost.toLocaleString()}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const StatBar: React.FC<{ label: string; cur: number; next: number; suffix?: string }> = ({ label, cur, next, suffix }) => {
  const delta = Math.max(0, next - cur);
  return (
    <div>
      <div className="flex justify-between text-[10px] font-bold mb-0.5">
        <span className="text-slate-400 uppercase">{label}</span>
        <span className="text-white tabular-nums">
          {suffix ?? cur}
          {delta > 0 && <span className="text-emerald-400 ml-1">+{delta}</span>}
        </span>
      </div>
      <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden relative">
        {delta > 0 && (
          <div className="h-full bg-emerald-400/80 rounded-full absolute inset-y-0 left-0" style={{ width: `${next}%` }} />
        )}
        <div className="h-full bg-vel-cyan rounded-full absolute inset-y-0 left-0" style={{ width: `${cur}%` }} />
      </div>
    </div>
  );
};
