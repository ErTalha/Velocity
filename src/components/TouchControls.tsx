import React, { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Flame, Octagon } from 'lucide-react';
import { touchInputState } from '../game/input';
import { useSaveStore } from '../store/useSaveStore';
import { audioEngine } from '../game/audio/AudioEngine';

export const TouchControls: React.FC = () => {
  const settings = useSaveStore((s) => s.settings);
  const wheelRef = useRef<HTMLDivElement>(null);
  const [wheelDeg, setWheelDeg] = useState(0);
  const wheelPointerId = useRef<number | null>(null);

  const isTouchDevice =
    typeof window !== 'undefined' &&
    (('ontouchstart' in window && navigator.maxTouchPoints > 0) || window.innerWidth <= 900);

  if (!isTouchDevice) return null;

  const scale = settings.touchScale;
  const opacity = settings.touchOpacity;

  const setFlag = (key: 'left' | 'right' | 'throttle' | 'brake' | 'handbrake' | 'nitro', value: boolean) => {
    audioEngine.unlock();
    touchInputState[key] = value;
  };

  const handleWheelMove = (clientX: number) => {
    if (!wheelRef.current) return;
    const rect = wheelRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const dx = (clientX - cx) / (rect.width * 0.52);
    const val = Math.max(-1, Math.min(1, dx));
    touchInputState.wheelSteer = val;
    setWheelDeg(val * 65);
  };

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-10 pointer-events-none safe-bottom safe-x flex items-end justify-between gap-2 pb-2"
      style={{ opacity }}
    >
      {/* Left Cluster: Steering Buttons OR Virtual Wheel */}
      <div
        className="pointer-events-auto flex items-end gap-2 touch-game"
        style={{ transform: `scale(${scale})`, transformOrigin: 'bottom left' }}
      >
        {settings.controlScheme === 'wheel' ? (
          <div
            ref={wheelRef}
            className="w-32 h-32 rounded-full border-4 border-white/35 bg-slate-950/60 backdrop-blur flex items-center justify-center touch-game"
            onPointerDown={(e) => {
              audioEngine.unlock();
              wheelPointerId.current = e.pointerId;
              e.currentTarget.setPointerCapture(e.pointerId);
              handleWheelMove(e.clientX);
            }}
            onPointerMove={(e) => {
              if (wheelPointerId.current === e.pointerId) handleWheelMove(e.clientX);
            }}
            onPointerUp={(e) => {
              if (wheelPointerId.current === e.pointerId) {
                wheelPointerId.current = null;
                touchInputState.wheelSteer = 0;
                setWheelDeg(0);
              }
            }}
            onPointerCancel={() => {
              wheelPointerId.current = null;
              touchInputState.wheelSteer = 0;
              setWheelDeg(0);
            }}
          >
            <div
              className="w-24 h-24 rounded-full border-4 border-vel-accent/80 flex items-center justify-center transition-transform duration-75"
              style={{ transform: `rotate(${wheelDeg}deg)` }}
            >
              <div className="w-full h-2.5 bg-white/35 rounded-full" />
              <div className="absolute top-1 w-3 h-3 rounded-full bg-vel-accent" />
            </div>
          </div>
        ) : (
          <>
            <TouchBtn
              label="Steer Left"
              onDown={() => setFlag('left', true)}
              onUp={() => setFlag('left', false)}
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl"
            >
              <ChevronLeft className="w-9 h-9" />
            </TouchBtn>
            <TouchBtn
              label="Steer Right"
              onDown={() => setFlag('right', true)}
              onUp={() => setFlag('right', false)}
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl"
            >
              <ChevronRight className="w-9 h-9" />
            </TouchBtn>
          </>
        )}
      </div>

      {/* Right Cluster: Nitro, Handbrake, Brake, Gas */}
      <div
        className="pointer-events-auto flex flex-col items-end gap-2 touch-game"
        style={{ transform: `scale(${scale})`, transformOrigin: 'bottom right' }}
      >
        <div className="flex items-center gap-2 mb-1">
          <TouchBtn
            label="Nitro Boost"
            onDown={() => setFlag('nitro', true)}
            onUp={() => setFlag('nitro', false)}
            className="w-14 h-11 rounded-xl border-cyan-400/60 text-vel-cyan bg-cyan-950/70"
          >
            <Flame className="w-4 h-4" />
          </TouchBtn>
          <TouchBtn
            label="Handbrake"
            onDown={() => setFlag('handbrake', true)}
            onUp={() => setFlag('handbrake', false)}
            className="w-14 h-11 rounded-xl border-amber-400/60 text-amber-300 bg-amber-950/70"
          >
            <Octagon className="w-4 h-4" />
          </TouchBtn>
        </div>
        <div className="flex items-end gap-2">
          <TouchBtn
            label="Brake / Reverse"
            onDown={() => setFlag('brake', true)}
            onUp={() => setFlag('brake', false)}
            className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl border-rose-400/55 bg-rose-950/60 text-rose-200 flex-col"
          >
            <span className="text-[11px] font-black tracking-wider">BRK</span>
          </TouchBtn>
          <TouchBtn
            label="Accelerate"
            onDown={() => setFlag('throttle', true)}
            onUp={() => setFlag('throttle', false)}
            className="w-[74px] h-20 sm:w-[88px] sm:h-24 px-5 rounded-2xl border-emerald-400/65 bg-emerald-950/65 text-emerald-200 flex-col"
          >
            <span className="text-xs font-black tracking-wider">GAS</span>
          </TouchBtn>
        </div>
      </div>
    </div>
  );
};

const TouchBtn: React.FC<{
  label: string;
  onDown: () => void;
  onUp: () => void;
  className?: string;
  children: React.ReactNode;
}> = ({ label, onDown, onUp, className = '', children }) => {
  const activeRef = useRef(false);
  return (
    <button
      aria-label={label}
      className={`touch-game flex items-center justify-center border bg-slate-950/65 border-white/30 backdrop-blur text-white font-bold active:scale-95 transition-transform select-none min-w-[48px] min-h-[48px] ${className}`}
      onPointerDown={(e) => {
        e.preventDefault();
        activeRef.current = true;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
        onDown();
      }}
      onPointerUp={(e) => {
        e.preventDefault();
        activeRef.current = false;
        onUp();
      }}
      onPointerCancel={() => {
        activeRef.current = false;
        onUp();
      }}
      onLostPointerCapture={() => {
        if (activeRef.current) {
          activeRef.current = false;
          onUp();
        }
      }}
    >
      {children}
    </button>
  );
};
