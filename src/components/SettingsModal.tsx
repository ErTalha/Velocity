import React, { useRef, useState } from 'react';
import { Download, Save, Settings, Smartphone, Trash2, Upload, Volume2, VolumeX, X } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { useSaveStore } from '../store/useSaveStore';
import { GraphicsPresetId } from '../game/config/graphics';
import { DifficultyId } from '../game/config/events';
import { requestTiltPermission } from '../game/input';

export const SettingsModal: React.FC = () => {
  const [tab, setTab] = useState<'graphics' | 'audio' | 'controls' | 'save'>('graphics');
  const [confirmReset, setConfirmReset] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const setModal = useGameStore((s) => s.setModal);
  const pushToast = useGameStore((s) => s.pushToast);

  const settings = useSaveStore((s) => s.settings);
  const updateSettings = useSaveStore((s) => s.updateSettings);
  const saveNow = useSaveStore((s) => s.saveNow);
  const exportJson = useSaveStore((s) => s.exportJson);
  const importJson = useSaveStore((s) => s.importJson);
  const resetAllProgress = useSaveStore((s) => s.resetAllProgress);
  const lastSavedAt = useSaveStore((s) => s.lastSavedAt);

  const handleExport = () => {
    const blob = new Blob([exportJson()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `velocity-save-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('Save Exported', 'Backup downloaded as JSON', 'gold');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const text = await f.text();
    const res = await importJson(text);
    if (res.ok) pushToast('Save Restored', 'Progress imported successfully', 'gold');
    else pushToast('Import Failed', res.error, 'info');
  };

  const toggleTilt = async () => {
    if (!settings.tiltSteering) {
      const ok = await requestTiltPermission();
      if (!ok) {
        pushToast('Tilt Permission Denied', 'Allow motion access in browser settings', 'info');
        return;
      }
      updateSettings({ tiltSteering: true });
      pushToast('Tilt Steering Enabled', 'Tilt gently left/right to steer', 'info');
    } else {
      updateSettings({ tiltSteering: false });
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6">
      <div className="glass-panel rounded-3xl w-full max-w-2xl max-h-[90dvh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-vel-cyan" />
            <h2 className="font-black text-base sm:text-lg uppercase tracking-wide">Settings</h2>
          </div>
          <button onClick={() => setModal(null)} className="glass-btn w-10 h-10 rounded-xl flex items-center justify-center">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-4 gap-1 px-4 pt-3">
          {(['graphics', 'audio', 'controls', 'save'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`py-2 rounded-xl text-[11px] font-black uppercase ${
                tab === t ? 'bg-vel-accent text-white' : 'bg-slate-800/80 text-slate-300'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="p-4 overflow-y-auto vel-scroll space-y-4 text-sm">
          {tab === 'graphics' && (
            <>
              <div>
                <div className="text-xs font-bold uppercase text-slate-400 mb-2">Graphics Preset</div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {([
                    ['auto', 'Automatic'],
                    ['battery', 'Battery Saver'],
                    ['low', 'Low'],
                    ['medium', 'Medium'],
                    ['high', 'High'],
                    ['ultra', 'Ultra']
                  ] as [GraphicsPresetId, string][]).map(([id, label]) => (
                    <button
                      key={id}
                      onClick={() => updateSettings({ graphicsPreset: id })}
                      className={`py-2.5 rounded-xl text-xs font-bold border min-h-[42px] ${
                        settings.graphicsPreset === id
                          ? 'bg-vel-accent/25 border-vel-accent text-white'
                          : 'bg-slate-900/70 border-white/10 text-slate-300'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <SliderRow
                label="Field of View (FOV)"
                value={settings.fov}
                min={52}
                max={88}
                step={1}
                display={`${settings.fov}°`}
                onChange={(v) => updateSettings({ fov: v })}
              />

              <div className="grid grid-cols-2 gap-2">
                <ToggleBtn label="Camera Shake" checked={settings.cameraShake} onClick={() => updateSettings({ cameraShake: !settings.cameraShake })} />
                <ToggleBtn label="FPS Counter" checked={settings.showFps} onClick={() => updateSettings({ showFps: !settings.showFps })} />
              </div>

              <div>
                <div className="text-xs font-bold uppercase text-slate-400 mb-1.5">Advanced Overrides</div>
                <div className="grid grid-cols-2 gap-2">
                  <ToggleBtn
                    label="Dynamic Shadows"
                    checked={Boolean(settings.graphicsOverrides.shadows ?? (settings.graphicsPreset !== 'battery' && settings.graphicsPreset !== 'low'))}
                    onClick={() =>
                      updateSettings({
                        graphicsOverrides: {
                          ...settings.graphicsOverrides,
                          shadows: !(settings.graphicsOverrides.shadows ?? (settings.graphicsPreset !== 'battery' && settings.graphicsPreset !== 'low'))
                        }
                      })
                    }
                  />
                  <ToggleBtn
                    label="Reflections (Env)"
                    checked={Boolean(settings.graphicsOverrides.reflections ?? settings.graphicsPreset !== 'battery')}
                    onClick={() =>
                      updateSettings({
                        graphicsOverrides: {
                          ...settings.graphicsOverrides,
                          reflections: !(settings.graphicsOverrides.reflections ?? settings.graphicsPreset !== 'battery')
                        }
                      })
                    }
                  />
                  <ToggleBtn
                    label="Vignette Grading"
                    checked={Boolean(settings.graphicsOverrides.vignette ?? (settings.graphicsPreset !== 'battery' && settings.graphicsPreset !== 'low'))}
                    onClick={() =>
                      updateSettings({
                        graphicsOverrides: {
                          ...settings.graphicsOverrides,
                          vignette: !(settings.graphicsOverrides.vignette ?? (settings.graphicsPreset !== 'battery' && settings.graphicsPreset !== 'low'))
                        }
                      })
                    }
                  />
                  <button
                    onClick={() => {
                      const order = ['simple', 'medium', 'high'] as const;
                      const cur = settings.graphicsOverrides.waterQuality ?? 'high';
                      const next = order[(order.indexOf(cur) + 1) % order.length];
                      updateSettings({ graphicsOverrides: { ...settings.graphicsOverrides, waterQuality: next } });
                    }}
                    className="py-2.5 px-3 rounded-xl text-xs font-bold border border-white/10 bg-slate-900/70 flex items-center justify-between min-h-[44px]"
                  >
                    <span>Water Shader</span>
                    <span className="text-[10px] font-black uppercase text-vel-cyan">
                      {settings.graphicsOverrides.waterQuality ?? 'Auto'}
                    </span>
                  </button>
                </div>
              </div>

              <div>
                <div className="text-xs font-bold uppercase text-slate-400 mb-1.5">Speed Units</div>
                <div className="grid grid-cols-2 gap-2">
                  {(['kmh', 'mph'] as const).map((u) => (
                    <button
                      key={u}
                      onClick={() => updateSettings({ unitSystem: u })}
                      className={`py-2.5 rounded-xl text-xs font-bold uppercase border ${
                        settings.unitSystem === u ? 'bg-vel-cyan/20 border-vel-cyan text-white' : 'bg-slate-900/70 border-white/10 text-slate-300'
                      }`}
                    >
                      {u === 'kmh' ? 'KM/H' : 'MPH'}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {tab === 'audio' && (
            <div className="space-y-3.5">
              <button
                onClick={() => updateSettings({ muted: !settings.muted })}
                className={`w-full py-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 border ${
                  settings.muted ? 'bg-rose-950/60 border-rose-500/50 text-rose-200' : 'bg-emerald-950/50 border-emerald-500/40 text-emerald-200'
                }`}
              >
                {settings.muted ? <><VolumeX className="w-4 h-4" /> Audio Muted</> : <><Volume2 className="w-4 h-4" /> Audio Active</>}
              </button>
              <SliderRow label="Master Volume" value={settings.masterVolume} min={0} max={1} step={0.05} display={`${Math.round(settings.masterVolume * 100)}%`} onChange={(v) => updateSettings({ masterVolume: v })} />
              <SliderRow label="Engine" value={settings.engineVolume} min={0} max={1} step={0.05} display={`${Math.round(settings.engineVolume * 100)}%`} onChange={(v) => updateSettings({ engineVolume: v })} />
              <SliderRow label="Tires & SFX" value={settings.sfxVolume} min={0} max={1} step={0.05} display={`${Math.round(settings.sfxVolume * 100)}%`} onChange={(v) => updateSettings({ sfxVolume: v })} />
              <SliderRow label="Wind & Rain Ambience" value={settings.ambienceVolume} min={0} max={1} step={0.05} display={`${Math.round(settings.ambienceVolume * 100)}%`} onChange={(v) => updateSettings({ ambienceVolume: v })} />
              <SliderRow label="Cruise Synth Music" value={settings.musicVolume} min={0} max={1} step={0.05} display={`${Math.round(settings.musicVolume * 100)}%`} onChange={(v) => updateSettings({ musicVolume: v })} />
            </div>
          )}

          {tab === 'controls' && (
            <div className="space-y-3.5">
              <div>
                <div className="text-xs font-bold uppercase text-slate-400 mb-1.5">AI Difficulty</div>
                <div className="grid grid-cols-3 gap-2">
                  {([['easy', 'Casual'], ['medium', 'Pro'], ['hard', 'Apex']] as [DifficultyId, string][]).map(([id, label]) => (
                    <button
                      key={id}
                      onClick={() => updateSettings({ difficulty: id })}
                      className={`py-2.5 rounded-xl text-xs font-bold border ${
                        settings.difficulty === id ? 'bg-vel-accent/25 border-vel-accent text-white' : 'bg-slate-900/70 border-white/10 text-slate-300'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-bold uppercase text-slate-400 mb-1.5">Transmission</div>
                <div className="grid grid-cols-2 gap-2">
                  {(['auto', 'manual'] as const).map((tr) => (
                    <button
                      key={tr}
                      onClick={() => updateSettings({ transmission: tr })}
                      className={`py-2.5 rounded-xl text-xs font-bold uppercase border ${
                        settings.transmission === tr ? 'bg-vel-cyan/20 border-vel-cyan text-white' : 'bg-slate-900/70 border-white/10 text-slate-300'
                      }`}
                    >
                      {tr}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-bold uppercase text-slate-400 mb-1.5 flex items-center gap-1.5">
                  <Smartphone className="w-3.5 h-3.5" /> Mobile Steering Style
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => updateSettings({ controlScheme: 'buttons' })}
                    className={`py-2.5 rounded-xl text-xs font-bold border ${
                      settings.controlScheme === 'buttons' ? 'bg-vel-accent/25 border-vel-accent text-white' : 'bg-slate-900/70 border-white/10 text-slate-300'
                    }`}
                  >
                    Arrow Buttons
                  </button>
                  <button
                    onClick={() => updateSettings({ controlScheme: 'wheel' })}
                    className={`py-2.5 rounded-xl text-xs font-bold border ${
                      settings.controlScheme === 'wheel' ? 'bg-vel-accent/25 border-vel-accent text-white' : 'bg-slate-900/70 border-white/10 text-slate-300'
                    }`}
                  >
                    Virtual Wheel
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <ToggleBtn label="Tilt Steering" checked={settings.tiltSteering} onClick={() => void toggleTilt()} />
                <ToggleBtn label="Auto Accelerate" checked={settings.autoAccelerate} onClick={() => updateSettings({ autoAccelerate: !settings.autoAccelerate })} />
              </div>

              <SliderRow label="Steering Sensitivity" value={settings.steerSensitivity} min={0.6} max={1.6} step={0.05} display={`${settings.steerSensitivity.toFixed(2)}x`} onChange={(v) => updateSettings({ steerSensitivity: v })} />
              <SliderRow label="Touch Button Size" value={settings.touchScale} min={0.75} max={1.25} step={0.05} display={`${Math.round(settings.touchScale * 100)}%`} onChange={(v) => updateSettings({ touchScale: v })} />
              <SliderRow label="Touch Opacity" value={settings.touchOpacity} min={0.35} max={1} step={0.05} display={`${Math.round(settings.touchOpacity * 100)}%`} onChange={(v) => updateSettings({ touchOpacity: v })} />
            </div>
          )}

          {tab === 'save' && (
            <div className="space-y-3">
              <div className="bg-slate-900/75 border border-white/10 rounded-2xl p-3 text-xs text-slate-300">
                Progress auto-saves locally in IndexedDB. Updates never wipe your garage, credits, or records.
                {lastSavedAt && (
                  <div className="text-[11px] text-emerald-400 mt-1">
                    Last saved: {new Date(lastSavedAt).toLocaleTimeString()}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  onClick={async () => {
                    const ok = await saveNow();
                    pushToast(ok ? 'Saved Locally' : 'Save Error', undefined, ok ? 'gold' : 'info');
                  }}
                  className="accent-btn rounded-xl py-3 text-xs font-black flex items-center justify-center gap-1.5 min-h-[44px]"
                >
                  <Save className="w-4 h-4" /> Save Now
                </button>
                <button onClick={handleExport} className="glass-btn rounded-xl py-3 text-xs font-bold flex items-center justify-center gap-1.5 min-h-[44px]">
                  <Download className="w-4 h-4 text-vel-cyan" /> Export JSON
                </button>
                <button onClick={() => fileRef.current?.click()} className="glass-btn rounded-xl py-3 text-xs font-bold flex items-center justify-center gap-1.5 min-h-[44px]">
                  <Upload className="w-4 h-4 text-vel-gold" /> Import JSON
                </button>
                <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={handleImportFile} />
              </div>

              <div className="pt-3 border-t border-white/10">
                {!confirmReset ? (
                  <button
                    onClick={() => setConfirmReset(true)}
                    className="w-full py-3 rounded-xl border border-rose-500/40 bg-rose-950/35 text-rose-300 text-xs font-bold flex items-center justify-center gap-2 min-h-[44px]"
                  >
                    <Trash2 className="w-4 h-4" /> Reset All Progress
                  </button>
                ) : (
                  <div className="bg-rose-950/55 border border-rose-500/60 rounded-2xl p-3 space-y-2">
                    <p className="text-xs text-rose-100 font-bold text-center">
                      Reset credits, cars, upgrades, records, and achievements?
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <button onClick={() => setConfirmReset(false)} className="glass-btn rounded-xl py-2.5 text-xs font-bold">
                        Cancel
                      </button>
                      <button
                        onClick={async () => {
                          await resetAllProgress();
                          setConfirmReset(false);
                          pushToast('Progress Reset', 'Fresh driver profile created', 'info');
                        }}
                        className="bg-rose-600 hover:bg-rose-500 rounded-xl py-2.5 text-xs font-black text-white"
                      >
                        Confirm Reset
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const SliderRow: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (v: number) => void;
}> = ({ label, value, min, max, step, display, onChange }) => (
  <div>
    <div className="flex justify-between text-xs font-bold mb-1">
      <span className="text-slate-300">{label}</span>
      <span className="text-vel-cyan tabular-nums">{display}</span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full accent-orange-500"
    />
  </div>
);

const ToggleBtn: React.FC<{ label: string; checked: boolean; onClick: () => void }> = ({ label, checked, onClick }) => (
  <button
    onClick={onClick}
    className={`py-2.5 px-3 rounded-xl text-xs font-bold border min-h-[44px] flex items-center justify-between ${
      checked ? 'bg-vel-cyan/20 border-vel-cyan text-white' : 'bg-slate-900/70 border-white/10 text-slate-400'
    }`}
  >
    <span>{label}</span>
    <span className={`text-[10px] font-black uppercase ${checked ? 'text-vel-cyan' : 'text-slate-500'}`}>
      {checked ? 'ON' : 'OFF'}
    </span>
  </button>
);
