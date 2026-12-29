import { KeyBindings } from '../db/indexedDb';

export interface ControlInput {
  throttle: number; // 0..1
  brake: number;    // 0..1
  steer: number;    // -1 (left) .. +1 (right)
  handbrake: boolean;
  nitro: boolean;
}

export const touchInputState = {
  left: false,
  right: false,
  wheelSteer: 0, // -1..1
  throttle: false,
  brake: false,
  handbrake: false,
  nitro: false,
  tiltSteer: 0
};

const pressedKeys = new Set<string>();
let initialized = false;
let keyActionCallback: ((action: 'camera' | 'recover' | 'map' | 'pause' | 'shiftUp' | 'shiftDown') => void) | null = null;
let activeBindings: KeyBindings | null = null;

function codeMatches(code: string, list: string[]): boolean {
  return list.includes(code);
}

export function attachInputListeners(
  getBindings: () => KeyBindings,
  onAction: (action: 'camera' | 'recover' | 'map' | 'pause' | 'shiftUp' | 'shiftDown') => void
) {
  activeBindings = getBindings();
  keyActionCallback = onAction;
  if (initialized) return () => {};
  initialized = true;

  const onKeyDown = (e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
      return;
    }
    const b = activeBindings ?? getBindings();
    const isRepeat = pressedKeys.has(e.code);
    pressedKeys.add(e.code);

    if (
      codeMatches(e.code, b.accelerate) ||
      codeMatches(e.code, b.brake) ||
      codeMatches(e.code, b.left) ||
      codeMatches(e.code, b.right) ||
      codeMatches(e.code, b.handbrake)
    ) {
      e.preventDefault();
    }

    if (!isRepeat && keyActionCallback) {
      if (codeMatches(e.code, b.camera)) keyActionCallback('camera');
      else if (codeMatches(e.code, b.recover)) keyActionCallback('recover');
      else if (codeMatches(e.code, b.map)) keyActionCallback('map');
      else if (codeMatches(e.code, b.pause)) keyActionCallback('pause');
      else if (codeMatches(e.code, b.shiftUp)) keyActionCallback('shiftUp');
      else if (codeMatches(e.code, b.shiftDown)) keyActionCallback('shiftDown');
    }
  };

  const onKeyUp = (e: KeyboardEvent) => {
    pressedKeys.delete(e.code);
  };

  const onBlur = () => {
    pressedKeys.clear();
    touchInputState.left = false;
    touchInputState.right = false;
    touchInputState.throttle = false;
    touchInputState.brake = false;
    touchInputState.handbrake = false;
    touchInputState.nitro = false;
    touchInputState.wheelSteer = 0;
  };

  window.addEventListener('keydown', onKeyDown, { passive: false });
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);

  return () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
    initialized = false;
  };
}

export function updateKeyBindingsCache(b: KeyBindings) {
  activeBindings = b;
}

export function sampleControlInput(
  bindings: KeyBindings,
  steerSensitivity: number,
  useTilt: boolean,
  autoAccelerate: boolean
): ControlInput {
  let throttle = autoAccelerate ? 1 : 0;
  let brake = 0;
  let steer = 0;
  let handbrake = false;
  let nitro = false;

  if (bindings.accelerate.some((k) => pressedKeys.has(k)) || touchInputState.throttle) {
    throttle = 1;
  }
  if (bindings.brake.some((k) => pressedKeys.has(k)) || touchInputState.brake) {
    brake = 1;
    if (touchInputState.brake && autoAccelerate) throttle = 0;
  }

  if (bindings.left.some((k) => pressedKeys.has(k)) || touchInputState.left) steer -= 1;
  if (bindings.right.some((k) => pressedKeys.has(k)) || touchInputState.right) steer += 1;

  if (Math.abs(touchInputState.wheelSteer) > 0.02) {
    steer = touchInputState.wheelSteer;
  } else if (useTilt && Math.abs(touchInputState.tiltSteer) > 0.04) {
    steer = touchInputState.tiltSteer;
  }

  if (bindings.handbrake.some((k) => pressedKeys.has(k)) || touchInputState.handbrake) {
    handbrake = true;
  }
  if (bindings.nitro.some((k) => pressedKeys.has(k)) || touchInputState.nitro) {
    nitro = true;
  }

  // Standard Gamepad polling
  if (typeof navigator !== 'undefined' && navigator.getGamepads) {
    const pads = navigator.getGamepads();
    const gp = pads[0];
    if (gp) {
      const axisX = gp.axes[0] ?? 0;
      if (Math.abs(axisX) > 0.14) steer = axisX;
      const rt = gp.buttons[7]?.value ?? 0;
      const lt = gp.buttons[6]?.value ?? 0;
      if (rt > 0.08) throttle = Math.max(throttle, rt);
      if (lt > 0.08) brake = Math.max(brake, lt);
      if (gp.buttons[0]?.pressed) handbrake = true;
      if (gp.buttons[2]?.pressed || gp.buttons[5]?.pressed) nitro = true;
    }
  }

  steer = Math.max(-1, Math.min(1, steer * steerSensitivity));
  return { throttle, brake, steer, handbrake, nitro };
}

export async function requestTiltPermission(): Promise<boolean> {
  if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) return false;
  const doe = DeviceOrientationEvent as unknown as {
    requestPermission?: () => Promise<'granted' | 'denied'>;
  };
  if (typeof doe.requestPermission === 'function') {
    try {
      const res = await doe.requestPermission();
      return res === 'granted';
    } catch {
      return false;
    }
  }
  return true;
}

export function attachTiltListener(enabled: boolean): () => void {
  if (!enabled || typeof window === 'undefined') {
    touchInputState.tiltSteer = 0;
    return () => {};
  }
  const onOrient = (e: DeviceOrientationEvent) => {
    // Handle landscape vs portrait gamma/beta gently
    const landscape = window.innerWidth > window.innerHeight;
    const raw = landscape ? (e.beta ?? 0) : (e.gamma ?? 0);
    const normalized = Math.max(-1, Math.min(1, raw / 24));
    touchInputState.tiltSteer = Math.abs(normalized) < 0.08 ? 0 : normalized;
  };
  window.addEventListener('deviceorientation', onOrient);
  return () => {
    window.removeEventListener('deviceorientation', onOrient);
    touchInputState.tiltSteer = 0;
  };
}
