import type { WeaponId } from '@shared/types';

/**
 * Procedural Web Audio API sound synthesizer — zero external audio assets!
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private hoverOsc: OscillatorNode | null = null;
  private hoverGain: GainNode | null = null;
  private driftNoise: AudioBufferSourceNode | null = null;
  private driftFilter: BiquadFilterNode | null = null;
  private driftGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private initialized = false;

  public unlock() {
    if (!this.initialized) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.34;
      this.masterGain.connect(this.ctx.destination);

      // Shared white-noise buffer for drift sizzle, boosts, explosions
      const sampleRate = this.ctx.sampleRate;
      this.noiseBuffer = this.ctx.createBuffer(1, sampleRate * 2, sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

      this.setupContinuousLoops();
      this.initialized = true;
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private setupContinuousLoops() {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;

    // 1. Engine hum (sawtooth through lowpass)
    const engFilter = this.ctx.createBiquadFilter();
    engFilter.type = 'lowpass';
    engFilter.frequency.value = 340;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0.0;
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 72;
    this.engineOsc.connect(engFilter);
    engFilter.connect(this.engineGain);
    this.engineGain.connect(this.masterGain);
    this.engineOsc.start();

    // 2. Anti-Gravity hover hum (clean futuristic sine/triangle shimmer)
    this.hoverGain = this.ctx.createGain();
    this.hoverGain.gain.value = 0.0;
    this.hoverOsc = this.ctx.createOscillator();
    this.hoverOsc.type = 'triangle';
    this.hoverOsc.frequency.value = 180;
    this.hoverOsc.connect(this.hoverGain);
    this.hoverGain.connect(this.masterGain);
    this.hoverOsc.start();

    // 3. Drift tire sizzle (bandpass filtered noise)
    this.driftFilter = this.ctx.createBiquadFilter();
    this.driftFilter.type = 'bandpass';
    this.driftFilter.frequency.value = 1200;
    this.driftFilter.Q.value = 2.6;
    this.driftGain = this.ctx.createGain();
    this.driftGain.gain.value = 0;
    this.driftNoise = this.ctx.createBufferSource();
    this.driftNoise.buffer = this.noiseBuffer;
    this.driftNoise.loop = true;
    this.driftNoise.connect(this.driftFilter);
    this.driftFilter.connect(this.driftGain);
    this.driftGain.connect(this.masterGain);
    this.driftNoise.start();
  }

  public setMuted(mute: boolean) {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.34, this.ctx.currentTime, 0.03);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public updateDriving(speed: number, hoverBlend: number, driftDir: number, driftTier: number, active: boolean) {
    if (!this.ctx || !this.engineOsc || !this.engineGain || !this.hoverOsc || !this.hoverGain || !this.driftGain || !this.driftFilter) {
      return;
    }
    const now = this.ctx.currentTime;
    if (!active) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.hoverGain.gain.setTargetAtTime(0, now, 0.08);
      this.driftGain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }

    const speedRatio = Math.max(0, Math.min(1.6, speed / 55));
    this.engineOsc.frequency.setTargetAtTime(62 + speedRatio * 145, now, 0.05);
    this.engineGain.gain.setTargetAtTime(0.08 + speedRatio * 0.08 * (1 - hoverBlend * 0.45), now, 0.06);

    this.hoverOsc.frequency.setTargetAtTime(175 + speedRatio * 185, now, 0.05);
    this.hoverGain.gain.setTargetAtTime(hoverBlend * (0.09 + speedRatio * 0.06), now, 0.06);

    const drifting = driftDir !== 0 && speed > 14;
    this.driftGain.gain.setTargetAtTime(drifting ? 0.09 + driftTier * 0.035 : 0, now, 0.04);
    this.driftFilter.frequency.setTargetAtTime(1100 + driftTier * 550, now, 0.05);
  }

  private playTone(freqStart: number, freqEnd: number, dur: number, type: OscillatorType = 'sine', vol = 0.25) {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + dur);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  private playNoiseBurst(dur: number, filterFreq: number, vol = 0.25) {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.frequency.exponentialRampToValueAtTime(filterFreq * 2.2, now + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  public playHop() {
    this.playTone(190, 340, 0.11, 'triangle', 0.2);
  }

  public playBoost(tier: 1 | 2 | 3 | 4 = 1) {
    const base = 240 + tier * 95;
    this.playTone(base, base * 2.1, 0.28 + tier * 0.08, 'sawtooth', 0.22);
    this.playNoiseBurst(0.32 + tier * 0.09, 900 + tier * 350, 0.24);
  }

  public playSpinBoost() {
    this.playTone(320, 920, 0.24, 'square', 0.2);
    this.playTone(640, 1280, 0.2, 'sine', 0.18);
  }

  public playRouletteTick(step: number) {
    this.playTone(460 + (step % 5) * 75, 520 + (step % 5) * 75, 0.045, 'square', 0.12);
  }

  public playItemLocked() {
    this.playTone(523, 784, 0.14, 'triangle', 0.24);
    setTimeout(() => this.playTone(784, 1046, 0.2, 'triangle', 0.26), 80);
  }

  public playWeaponFire(weaponId: WeaponId) {
    switch (weaponId) {
      case 'emp_mine':
        this.playTone(420, 140, 0.18, 'square', 0.24);
        break;
      case 'aegis_shield':
        this.playTone(280, 680, 0.32, 'sine', 0.25);
        break;
      case 'homing_orb':
        this.playTone(620, 1180, 0.25, 'sawtooth', 0.22);
        break;
      case 'ricochet_disc':
        this.playTone(880, 440, 0.18, 'triangle', 0.25);
        break;
      case 'gravity_bomb':
        this.playTone(220, 65, 0.42, 'sine', 0.3);
        break;
      case 'polarity_scrambler':
        this.playTone(900, 180, 0.35, 'sawtooth', 0.25);
        this.playTone(250, 950, 0.35, 'square', 0.18);
        break;
      case 'overdrive_nitro':
        this.playBoost(4);
        break;
      case 'grapple_tether':
        this.playTone(360, 1020, 0.22, 'triangle', 0.25);
        break;
      case 'apex_drone':
        this.playTone(540, 940, 0.38, 'sawtooth', 0.28);
        break;
      case 'hyper_warp':
        this.playTone(220, 1400, 0.55, 'sine', 0.28);
        this.playNoiseBurst(0.5, 1600, 0.22);
        break;
    }
  }

  public playHit() {
    this.playTone(180, 48, 0.34, 'sawtooth', 0.34);
    this.playNoiseBurst(0.32, 420, 0.32);
  }

  public playShieldBlock() {
    this.playTone(680, 1180, 0.22, 'sine', 0.26);
  }

  public playCountdownBeep(isGo: boolean) {
    if (isGo) {
      this.playTone(880, 1320, 0.42, 'triangle', 0.32);
      this.playTone(660, 990, 0.42, 'sawtooth', 0.18);
    } else {
      this.playTone(440, 440, 0.16, 'triangle', 0.26);
    }
  }

  public playLapFanfare(isFinalLap: boolean) {
    const notes = isFinalLap ? [523, 659, 784, 1046] : [523, 659, 784];
    notes.forEach((n, i) => {
      setTimeout(() => this.playTone(n, n * 1.02, 0.16, 'triangle', 0.24), i * 85);
    });
  }

  public playFinishFanfare() {
    const notes = [523, 659, 784, 1046, 1318];
    notes.forEach((n, i) => {
      setTimeout(() => this.playTone(n, n, 0.28, 'triangle', 0.26), i * 110);
    });
  }
}

export const soundEngine = new SoundEngine();
