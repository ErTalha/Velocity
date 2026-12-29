import React from 'react';
import { CloudLightning, CloudRain, CloudSun, CloudFog, Sun, Play, RotateCcw, Settings, Home, Wrench } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { WeatherId } from '../game/config/events';

const WEATHER_BTNS: { id: WeatherId; label: string; icon: React.ReactNode }[] = [
  { id: 'clear', label: 'Clear', icon: <Sun className="w-4 h-4" /> },
  { id: 'cloudy', label: 'Cloud', icon: <CloudSun className="w-4 h-4" /> },
  { id: 'rain', label: 'Rain', icon: <CloudRain className="w-4 h-4" /> },
  { id: 'storm', label: 'Storm', icon: <CloudLightning className="w-4 h-4" /> },
  { id: 'fog', label: 'Fog', icon: <CloudFog className="w-4 h-4" /> }
];

export const PauseMenu: React.FC = () => {
  const setPaused = useGameStore((s) => s.setPaused);
  const setModal = useGameStore((s) => s.setModal);
  const setScreen = useGameStore((s) => s.setScreen);
  const activeEvent = useGameStore((s) => s.activeEvent);
  const startEvent = useGameStore((s) => s.startEvent);
  const weather = useGameStore((s) => s.weather);
  const setWeather = useGameStore((s) => s.setWeather);
  const timeOfDay = useGameStore((s) => s.timeOfDay);
  const setTimeOfDay = useGameStore((s) => s.setTimeOfDay);
  const autoTimeCycle = useGameStore((s) => s.autoTimeCycle);
  const setAutoTimeCycle = useGameStore((s) => s.setAutoTimeCycle);

  const hh = String(Math.floor(timeOfDay)).padStart(2, '0');
  const mm = String(Math.floor((timeOfDay % 1) * 60)).padStart(2, '0');

  return (
    <div className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="glass-panel rounded-3xl w-full max-w-md p-5 space-y-4">
        <div className="text-center">
          <h2 className="text-2xl font-black italic tracking-wide uppercase">Paused</h2>
          <p className="text-xs text-slate-400">{activeEvent ? activeEvent.title : 'Solis Valley Free Roam'}</p>
        </div>

        <div className="space-y-2">
          <button
            onClick={() => setPaused(false)}
            className="accent-btn w-full rounded-2xl py-3 font-black flex items-center justify-center gap-2 min-h-[48px]"
          >
            <Play className="w-4 h-4 fill-white" />
            Resume
          </button>

          {activeEvent && (
            <button
              onClick={() => startEvent(activeEvent.id)}
              className="glass-btn w-full rounded-2xl py-2.5 text-sm font-bold flex items-center justify-center gap-2 min-h-[44px]"
            >
              <RotateCcw className="w-4 h-4" />
              Restart Event
            </button>
          )}
        </div>

        {/* Dynamic Time & Weather Controls */}
        <div className="bg-slate-900/75 border border-white/10 rounded-2xl p-3 space-y-3">
          <div>
            <div className="flex items-center justify-between text-xs font-bold mb-1">
              <span className="text-slate-300">Time of Day</span>
              <span className="text-vel-cyan font-mono">{hh}:{mm}</span>
            </div>
            <input
              type="range"
              min={0}
              max={23.9}
              step={0.1}
              value={timeOfDay}
              onChange={(e) => setTimeOfDay(Number(e.target.value))}
              className="w-full accent-orange-500"
            />
            <label className="flex items-center gap-2 text-[11px] text-slate-400 mt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={autoTimeCycle}
                onChange={(e) => setAutoTimeCycle(e.target.checked)}
                className="accent-orange-500"
              />
              Auto Day-Night Cycle
            </label>
          </div>

          <div>
            <div className="text-xs font-bold text-slate-300 mb-1.5">Weather</div>
            <div className="grid grid-cols-5 gap-1">
              {WEATHER_BTNS.map((w) => (
                <button
                  key={w.id}
                  onClick={() => setWeather(w.id)}
                  className={`py-2 rounded-xl flex flex-col items-center gap-1 text-[10px] font-bold border ${
                    weather === w.id
                      ? 'bg-vel-accent/25 border-vel-accent text-white'
                      : 'bg-slate-800/70 border-white/10 text-slate-300'
                  }`}
                >
                  {w.icon}
                  {w.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Navigation Links */}
        <div className="grid grid-cols-3 gap-2">
          <button onClick={() => setScreen('garage')} className="glass-btn rounded-xl py-2.5 text-xs font-bold flex flex-col items-center gap-1">
            <Wrench className="w-4 h-4 text-vel-accent" />
            Garage
          </button>
          <button onClick={() => setModal('settings')} className="glass-btn rounded-xl py-2.5 text-xs font-bold flex flex-col items-center gap-1">
            <Settings className="w-4 h-4 text-vel-cyan" />
            Settings
          </button>
          <button onClick={() => setScreen('menu')} className="glass-btn rounded-xl py-2.5 text-xs font-bold flex flex-col items-center gap-1">
            <Home className="w-4 h-4 text-slate-200" />
            Menu
          </button>
        </div>
      </div>
    </div>
  );
};
