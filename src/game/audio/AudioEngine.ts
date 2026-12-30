// Layered Procedural Web Audio Engine — zero external downloads!
// Multi-harmonic engine synthesis (fundamental + 2nd/3rd/5th exhaust harmonics + subtle waveshaper),
// rev-limiter flutter, exhaust shift pop, surface-dependent rolling noise (asphalt/gravel/grass/wet),
// drift tire screech, suspension landing thump, collision thud, wind rush, rain, and nitro jet.

export interface AudioVolumes {
  master: number;
  engine: number;
  sfx: number;
  ambience: number;
  music: number;
  muted: boolean;
}

function makeDistortionCurve(amount: number): Float32Array {
  const n = 256;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = ((3 + amount) * x * 20 * (Math.PI / 180)) / (Math.PI + amount * Math.abs(x));
  }
  return curve;
}

class VelocityAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc1: OscillatorNode | null = null; // fundamental
  private engineOsc2: OscillatorNode | null = null; // 2nd harmonic
  private engineOsc3: OscillatorNode | null = null; // 3rd exhaust rasp
  private engineOscSub: OscillatorNode | null = null; // sub-bass boxer rumble
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;

  private noiseBuffer: AudioBuffer | null = null;
  private tireGain: GainNode | null = null;
  private tireFilter: BiquadFilterNode | null = null;
  private surfaceGain: GainNode | null = null;
  private surfaceFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private nitroGain: GainNode | null = null;

  private musicTimer: ReturnType<typeof setInterval> | null = null;
  private musicGain: GainNode | null = null;
  private musicStep = 0;

  private lastGear = 1;
  private limiterPhase = 0;
  private unlocked = false;

  unlock() {
    if (this.unlocked) {
      if (this.ctx?.state === 'suspended') void this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.0;
      this.masterGain.connect(this.ctx.destination);

      const sr = this.ctx.sampleRate;
      this.noiseBuffer = this.ctx.createBuffer(1, sr * 2, sr);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

      // Multi-harmonic sports engine chain with subtle soft-clipping waveshaper
      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 460;
      this.engineFilter.Q.value = 2.6;

      const shaper = this.ctx.createWaveShaper();
      shaper.curve = makeDistortionCurve(8) as unknown as Float32Array<ArrayBuffer>;

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;

      this.engineOsc1 = this.ctx.createOscillator();
      this.engineOsc1.type = 'sawtooth';
      this.engineOsc1.frequency.value = 52;

      this.engineOsc2 = this.ctx.createOscillator();
      this.engineOsc2.type = 'triangle';
      this.engineOsc2.frequency.value = 104;

      this.engineOsc3 = this.ctx.createOscillator();
      this.engineOsc3.type = 'sawtooth';
      this.engineOsc3.frequency.value = 156;
      const g3 = this.ctx.createGain();
      g3.gain.value = 0.28;

      this.engineOscSub = this.ctx.createOscillator();
      this.engineOscSub.type = 'sine';
      this.engineOscSub.frequency.value = 26;
      const gSub = this.ctx.createGain();
      gSub.gain.value = 0.55;

      this.engineOsc1.connect(shaper);
      this.engineOsc2.connect(shaper);
      this.engineOsc3.connect(g3);
      g3.connect(shaper);
      this.engineOscSub.connect(gSub);
      gSub.connect(this.engineFilter);
      shaper.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);

      this.engineOsc1.start();
      this.engineOsc2.start();
      this.engineOsc3.start();
      this.engineOscSub.start();

      // Drift tire squeal
      const tireSrc = this.ctx.createBufferSource();
      tireSrc.buffer = this.noiseBuffer;
      tireSrc.loop = true;
      this.tireFilter = this.ctx.createBiquadFilter();
      this.tireFilter.type = 'bandpass';
      this.tireFilter.frequency.value = 1180;
      this.tireFilter.Q.value = 6.5;
      this.tireGain = this.ctx.createGain();
      this.tireGain.gain.value = 0;
      tireSrc.connect(this.tireFilter);
      this.tireFilter.connect(this.tireGain);
      this.tireGain.connect(this.masterGain);
      tireSrc.start();

      // Surface-dependent tire rolling sound (asphalt hum / gravel crunch / wet hiss)
      const surfSrc = this.ctx.createBufferSource();
      surfSrc.buffer = this.noiseBuffer;
      surfSrc.loop = true;
      this.surfaceFilter = this.ctx.createBiquadFilter();
      this.surfaceFilter.type = 'bandpass';
      this.surfaceFilter.frequency.value = 380;
      this.surfaceFilter.Q.value = 1.2;
      this.surfaceGain = this.ctx.createGain();
      this.surfaceGain.gain.value = 0;
      surfSrc.connect(this.surfaceFilter);
      this.surfaceFilter.connect(this.surfaceGain);
      this.surfaceGain.connect(this.masterGain);
      surfSrc.start();

      // Wind rush
      const windSrc = this.ctx.createBufferSource();
      windSrc.buffer = this.noiseBuffer;
      windSrc.loop = true;
      const windFilter = this.ctx.createBiquadFilter();
      windFilter.type = 'lowpass';
      windFilter.frequency.value = 360;
      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0;
      windSrc.connect(windFilter);
      windFilter.connect(this.windGain);
      this.windGain.connect(this.masterGain);
      windSrc.start();

      // Rain ambience
      const rainSrc = this.ctx.createBufferSource();
      rainSrc.buffer = this.noiseBuffer;
      rainSrc.loop = true;
      const rainFilter = this.ctx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.value = 2300;
      rainFilter.Q.value = 0.7;
      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.value = 0;
      rainSrc.connect(rainFilter);
      rainFilter.connect(this.rainGain);
      this.rainGain.connect(this.masterGain);
      rainSrc.start();

      // Nitro jet
      const nitroSrc = this.ctx.createBufferSource();
      nitroSrc.buffer = this.noiseBuffer;
      nitroSrc.loop = true;
      const nitroFilter = this.ctx.createBiquadFilter();
      nitroFilter.type = 'bandpass';
      nitroFilter.frequency.value = 720;
      nitroFilter.Q.value = 1.3;
      this.nitroGain = this.ctx.createGain();
      this.nitroGain.gain.value = 0;
      nitroSrc.connect(nitroFilter);
      nitroFilter.connect(this.nitroGain);
      this.nitroGain.connect(this.masterGain);
      nitroSrc.start();

      // Ambient synthwave cruise pulse
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0;
      this.musicGain.connect(this.masterGain);
      this.startAmbientPulse();

      this.unlocked = true;
    } catch {
      // Ignore Web Audio failures gracefully
    }
  }

  private startAmbientPulse() {
    if (this.musicTimer) clearInterval(this.musicTimer);
    const notes = [110, 110, 130.81, 146.83, 98, 98, 123.47, 130.81];
    this.musicTimer = setInterval(() => {
      if (!this.ctx || !this.musicGain || this.ctx.state !== 'running') return;
      const freq = notes[this.musicStep % notes.length];
      this.musicStep++;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const filt = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(480, now);
      filt.frequency.exponentialRampToValueAtTime(140, now + 0.42);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.09, now + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.connect(filt);
      filt.connect(g);
      g.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.48);
    }, 520);
  }

  update(params: {
    active: boolean;
    rpm: number;
    gear: number;
    throttle: number;
    speedKmh: number;
    drifting: boolean;
    driftAngleDeg: number;
    nitroActive: boolean;
    revLimiter?: boolean;
    surface?: 'asphalt' | 'dirt' | 'sand' | 'grass' | 'bridge';
    wetness?: number;
    rainIntensity: number;
    volumes: AudioVolumes;
  }) {
    if (!this.unlocked || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const masterTarget = params.volumes.muted ? 0 : params.volumes.master;
    this.masterGain.gain.setTargetAtTime(masterTarget, now, 0.06);

    if (this.musicGain) {
      this.musicGain.gain.setTargetAtTime(params.volumes.music * (params.active ? 0.22 : 0.16), now, 0.15);
    }

    if (!params.active) {
      this.engineGain?.gain.setTargetAtTime(0, now, 0.08);
      this.tireGain?.gain.setTargetAtTime(0, now, 0.06);
      this.surfaceGain?.gain.setTargetAtTime(0, now, 0.08);
      this.windGain?.gain.setTargetAtTime(0, now, 0.08);
      this.nitroGain?.gain.setTargetAtTime(0, now, 0.06);
      this.rainGain?.gain.setTargetAtTime(params.rainIntensity * params.volumes.ambience * 0.09, now, 0.2);
      return;
    }

    const rpmNorm = Math.max(0, Math.min(1, (params.rpm - 900) / 7600));
    const baseFreq = 44 + rpmNorm * 158;
    // Authentic rev-limiter fuel-cut flutter
    this.limiterPhase = (this.limiterPhase + 1) % 6;
    const limiterCut = params.revLimiter && this.limiterPhase < 2 ? 0.45 : 1.0;

    this.engineOsc1?.frequency.setTargetAtTime(baseFreq, now, 0.025);
    this.engineOsc2?.frequency.setTargetAtTime(baseFreq * 1.995, now, 0.025);
    this.engineOsc3?.frequency.setTargetAtTime(baseFreq * 3.01, now, 0.025);
    this.engineOscSub?.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.03);
    this.engineFilter?.frequency.setTargetAtTime(220 + rpmNorm * 1520 + params.throttle * 420, now, 0.04);
    this.engineGain?.gain.setTargetAtTime(
      (0.055 + params.throttle * 0.085 + rpmNorm * 0.065) * limiterCut * params.volumes.engine,
      now,
      0.03
    );

    if (params.gear !== this.lastGear) {
      if (params.gear > this.lastGear && params.speedKmh > 18) {
        this.playShiftPop(params.volumes.sfx);
      }
      this.lastGear = params.gear;
    }

    // Surface-dependent tire roll sound
    const spdNorm = Math.min(1, params.speedKmh / 220);
    const surf = params.surface ?? 'asphalt';
    const isWet = (params.wetness ?? 0) > 0.35;
    if (this.surfaceFilter && this.surfaceGain) {
      if (isWet && (surf === 'asphalt' || surf === 'bridge')) {
        this.surfaceFilter.frequency.setTargetAtTime(1600, now, 0.1);
        this.surfaceGain.gain.setTargetAtTime(spdNorm * 0.075 * params.volumes.sfx, now, 0.08);
      } else if (surf === 'dirt' || surf === 'sand') {
        this.surfaceFilter.frequency.setTargetAtTime(760, now, 0.1);
        this.surfaceGain.gain.setTargetAtTime(spdNorm * 0.095 * params.volumes.sfx, now, 0.08);
      } else if (surf === 'grass') {
        this.surfaceFilter.frequency.setTargetAtTime(520, now, 0.1);
        this.surfaceGain.gain.setTargetAtTime(spdNorm * 0.065 * params.volumes.sfx, now, 0.08);
      } else {
        this.surfaceFilter.frequency.setTargetAtTime(260 + spdNorm * 220, now, 0.1);
        this.surfaceGain.gain.setTargetAtTime(spdNorm * 0.032 * params.volumes.sfx, now, 0.08);
      }
    }

    const tireLevel = params.drifting ? Math.min(1, params.driftAngleDeg / 32) * 0.095 * params.volumes.sfx : 0;
    this.tireGain?.gain.setTargetAtTime(tireLevel, now, 0.05);

    const windLevel = Math.min(1, params.speedKmh / 280) * 0.085 * params.volumes.ambience;
    this.windGain?.gain.setTargetAtTime(windLevel, now, 0.08);

    const rainLevel = params.rainIntensity * 0.14 * params.volumes.ambience;
    this.rainGain?.gain.setTargetAtTime(rainLevel, now, 0.12);

    const nitroLevel = params.nitroActive ? 0.16 * params.volumes.sfx : 0;
    this.nitroGain?.gain.setTargetAtTime(nitroLevel, now, 0.05);
  }

  private playShiftPop(sfxVol: number) {
    if (!this.ctx || !this.masterGain || sfxVol <= 0.01) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.1);
    g.gain.setValueAtTime(0.09 * sfxVol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  playSuspensionThump(intensity: number, sfxVol: number) {
    if (!this.unlocked || !this.ctx || !this.masterGain || intensity < 0.1) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(76, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.14);
    g.gain.setValueAtTime(Math.min(0.2, intensity * 0.18) * sfxVol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  playImpact(intensity: number, sfxVol: number) {
    if (!this.unlocked || !this.ctx || !this.masterGain || intensity < 0.08) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(118, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.19);
    g.gain.setValueAtTime(Math.min(0.3, intensity * 0.26) * sfxVol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  playClick(sfxVol = 0.6) {
    if (!this.unlocked || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.05);
    g.gain.setValueAtTime(0.06 * sfxVol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  playBeep(high = false, sfxVol = 0.7) {
    if (!this.unlocked || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(high ? 880 : 440, now);
    g.gain.setValueAtTime(0.11 * sfxVol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (high ? 0.26 : 0.14));
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + (high ? 0.28 : 0.16));
  }
}

export const audioEngine = new VelocityAudioEngine();
