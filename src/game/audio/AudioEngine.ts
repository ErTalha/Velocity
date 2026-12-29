// Procedural Web Audio API synthesizer — zero external audio downloads!
// Generates RPM-linked engine harmonics, gear shifts, tire drift screech,
// nitro whoosh, wind rush, rain ambience, collision thuds, and UI clicks.

export interface AudioVolumes {
  master: number;
  engine: number;
  sfx: number;
  ambience: number;
  music: number;
  muted: boolean;
}

class VelocityAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;

  private noiseBuffer: AudioBuffer | null = null;
  private tireGain: GainNode | null = null;
  private tireFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private nitroGain: GainNode | null = null;

  private musicTimer: ReturnType<typeof setInterval> | null = null;
  private musicGain: GainNode | null = null;
  private musicStep = 0;

  private lastGear = 1;
  private unlocked = false;

  unlock() {
    if (this.unlocked) {
      if (this.ctx?.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.0;
      this.masterGain.connect(this.ctx.destination);

      // Shared white noise buffer
      const sr = this.ctx.sampleRate;
      this.noiseBuffer = this.ctx.createBuffer(1, sr * 2, sr);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

      // Engine dual oscillator with warm low-pass filter
      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 420;
      this.engineFilter.Q.value = 2.2;

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;

      this.engineOsc1 = this.ctx.createOscillator();
      this.engineOsc1.type = 'sawtooth';
      this.engineOsc1.frequency.value = 55;

      this.engineOsc2 = this.ctx.createOscillator();
      this.engineOsc2.type = 'triangle';
      this.engineOsc2.frequency.value = 110;

      this.engineOsc1.connect(this.engineFilter);
      this.engineOsc2.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);
      this.engineOsc1.start();
      this.engineOsc2.start();

      // Tire screech loop
      const tireSrc = this.ctx.createBufferSource();
      tireSrc.buffer = this.noiseBuffer;
      tireSrc.loop = true;
      this.tireFilter = this.ctx.createBiquadFilter();
      this.tireFilter.type = 'bandpass';
      this.tireFilter.frequency.value = 1200;
      this.tireFilter.Q.value = 6;
      this.tireGain = this.ctx.createGain();
      this.tireGain.gain.value = 0;
      tireSrc.connect(this.tireFilter);
      this.tireFilter.connect(this.tireGain);
      this.tireGain.connect(this.masterGain);
      tireSrc.start();

      // Wind rush loop
      const windSrc = this.ctx.createBufferSource();
      windSrc.buffer = this.noiseBuffer;
      windSrc.loop = true;
      const windFilter = this.ctx.createBiquadFilter();
      windFilter.type = 'lowpass';
      windFilter.frequency.value = 340;
      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0;
      windSrc.connect(windFilter);
      windFilter.connect(this.windGain);
      this.windGain.connect(this.masterGain);
      windSrc.start();

      // Rain ambience loop
      const rainSrc = this.ctx.createBufferSource();
      rainSrc.buffer = this.noiseBuffer;
      rainSrc.loop = true;
      const rainFilter = this.ctx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.value = 2200;
      rainFilter.Q.value = 0.7;
      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.value = 0;
      rainSrc.connect(rainFilter);
      rainFilter.connect(this.rainGain);
      this.rainGain.connect(this.masterGain);
      rainSrc.start();

      // Nitro jet loop
      const nitroSrc = this.ctx.createBufferSource();
      nitroSrc.buffer = this.noiseBuffer;
      nitroSrc.loop = true;
      const nitroFilter = this.ctx.createBiquadFilter();
      nitroFilter.type = 'bandpass';
      nitroFilter.frequency.value = 680;
      nitroFilter.Q.value = 1.4;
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
      // Ignore audio failures gracefully
    }
  }

  private startAmbientPulse() {
    if (this.musicTimer) clearInterval(this.musicTimer);
    const notes = [110, 110, 130.81, 146.83, 98, 98, 123.47, 130.81]; // Am-F-C-G vibe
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
      g.gain.linearRampToValueAtTime(0.11, now + 0.025);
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
    rainIntensity: number;
    volumes: AudioVolumes;
  }) {
    if (!this.unlocked || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const masterTarget = params.volumes.muted ? 0 : params.volumes.master;
    this.masterGain.gain.setTargetAtTime(masterTarget, now, 0.06);

    if (this.musicGain) {
      this.musicGain.gain.setTargetAtTime(params.volumes.music * (params.active ? 0.25 : 0.18), now, 0.15);
    }

    if (!params.active) {
      this.engineGain?.gain.setTargetAtTime(0, now, 0.08);
      this.tireGain?.gain.setTargetAtTime(0, now, 0.06);
      this.windGain?.gain.setTargetAtTime(0, now, 0.08);
      this.nitroGain?.gain.setTargetAtTime(0, now, 0.06);
      this.rainGain?.gain.setTargetAtTime(params.rainIntensity * params.volumes.ambience * 0.09, now, 0.2);
      return;
    }

    const rpmNorm = Math.max(0, Math.min(1, (params.rpm - 900) / 7600));
    const baseFreq = 46 + rpmNorm * 145;
    this.engineOsc1?.frequency.setTargetAtTime(baseFreq, now, 0.03);
    this.engineOsc2?.frequency.setTargetAtTime(baseFreq * 1.99, now, 0.03);
    this.engineFilter?.frequency.setTargetAtTime(240 + rpmNorm * 1350 + params.throttle * 380, now, 0.04);
    this.engineGain?.gain.setTargetAtTime((0.06 + params.throttle * 0.09 + rpmNorm * 0.06) * params.volumes.engine, now, 0.05);

    if (params.gear !== this.lastGear) {
      if (params.gear > this.lastGear && params.speedKmh > 15) {
        this.playShiftPop(params.volumes.sfx);
      }
      this.lastGear = params.gear;
    }

    const tireLevel = params.drifting ? Math.min(1, params.driftAngleDeg / 35) * 0.09 * params.volumes.sfx : 0;
    this.tireGain?.gain.setTargetAtTime(tireLevel, now, 0.05);

    const windLevel = Math.min(1, params.speedKmh / 280) * 0.08 * params.volumes.ambience;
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
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.09);
    g.gain.setValueAtTime(0.08 * sfxVol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  playImpact(intensity: number, sfxVol: number) {
    if (!this.unlocked || !this.ctx || !this.masterGain || intensity < 0.08) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.18);
    g.gain.setValueAtTime(Math.min(0.28, intensity * 0.25) * sfxVol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.24);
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
