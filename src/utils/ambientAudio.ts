import {
  DEFAULT_MUSIC_CONFIG,
  type MusicPresetId,
  type WebsiteMusicConfig,
} from '../data/studioData';

/**
 * Luxury Atelier Ambient Instrumental Engine (Web Audio API + Custom Audio File/URL)
 * Supports 4 built-in studio-grade instrumental presets AND custom uploaded/linked MP3/audio tracks.
 */

export type AmbientAudioState = 'playing' | 'muted' | 'blocked';

type StateListener = (state: AmbientAudioState) => void;

export interface MusicPresetMeta {
  id: MusicPresetId;
  name: string;
  mood: string;
  description: string;
}

export const MUSIC_PRESETS: MusicPresetMeta[] = [
  {
    id: 'piano-serenade',
    name: 'Atelier Felt Piano & Strings',
    mood: 'Soft · Romantis',
    description: 'Alunan felt piano lembut berpadu warm strings untuk nuansa bridal & luxury.',
  },
  {
    id: 'bridal-harp',
    name: 'Bridal Harp & Warm Pad',
    mood: 'Anggun · Cerah',
    description: 'Petikan harpa halus bernuansa G Major yang sakral, tenang, dan elegan.',
  },
  {
    id: 'paris-lounge',
    name: 'Parisian Velvet Rhodes',
    mood: 'Editorial · Modern',
    description: 'Sentuhan electric piano hangat ala butik fashion Paris untuk tampilan modern.',
  },
  {
    id: 'zen-spa',
    name: 'Minimalist Zen Chimes',
    mood: 'Tenang · Spa',
    description: 'Harmoni lonceng kristal pentatonik yang menenangkan dan minimalis.',
  },
  {
    id: 'custom-audio',
    name: 'Lagu Custom (URL / Upload MP3)',
    mood: 'Pilihan Sendiri',
    description: 'Gunakan lagu pilihan Anda sendiri via link audio (.mp3/.m4a) atau upload file kecil.',
  },
];

interface ChordSpec {
  bass: number;
  pad: number[];
  arp: number[];
}

interface PresetSynthProfile {
  stepSeconds: number;
  osc1Type: OscillatorType;
  osc2Type: OscillatorType;
  filterStart: number;
  filterEnd: number;
  noteDuration: number;
  attack: number;
  chords: ChordSpec[];
}

const SYNTH_PROFILES: Record<Exclude<MusicPresetId, 'custom-audio'>, PresetSynthProfile> = {
  'piano-serenade': {
    stepSeconds: 0.92,
    osc1Type: 'sine',
    osc2Type: 'triangle',
    filterStart: 1450,
    filterEnd: 420,
    noteDuration: 3.4,
    attack: 0.025,
    chords: [
      {
        bass: 130.81,
        pad: [261.63, 329.63, 392.0, 493.88],
        arp: [523.25, 587.33, 659.25, 783.99, 659.25, 587.33],
      },
      {
        bass: 110.0,
        pad: [220.0, 261.63, 329.63, 493.88],
        arp: [440.0, 523.25, 659.25, 587.33, 523.25, 493.88],
      },
      {
        bass: 87.31,
        pad: [174.61, 261.63, 329.63, 392.0],
        arp: [523.25, 659.25, 783.99, 659.25, 587.33, 523.25],
      },
      {
        bass: 98.0,
        pad: [196.0, 293.66, 329.63, 440.0],
        arp: [493.88, 587.33, 659.25, 587.33, 493.88, 440.0],
      },
    ],
  },
  'bridal-harp': {
    stepSeconds: 0.72,
    osc1Type: 'triangle',
    osc2Type: 'sine',
    filterStart: 2200,
    filterEnd: 680,
    noteDuration: 2.8,
    attack: 0.012,
    chords: [
      {
        bass: 98.0, // G2
        pad: [196.0, 246.94, 293.66, 369.99], // Gmaj7
        arp: [392.0, 493.88, 587.33, 739.99, 783.99, 587.33],
      },
      {
        bass: 82.41, // E2
        pad: [164.81, 246.94, 293.66, 369.99], // Em9
        arp: [329.63, 493.88, 587.33, 659.25, 587.33, 493.88],
      },
      {
        bass: 130.81, // C3
        pad: [261.63, 329.63, 392.0, 493.88], // Cmaj7
        arp: [523.25, 659.25, 783.99, 987.77, 783.99, 659.25],
      },
      {
        bass: 146.83, // D3
        pad: [293.66, 369.99, 440.0, 587.33], // Dadd9
        arp: [587.33, 659.25, 739.99, 880.0, 739.99, 659.25],
      },
    ],
  },
  'paris-lounge': {
    stepSeconds: 0.86,
    osc1Type: 'sine',
    osc2Type: 'sine',
    filterStart: 1200,
    filterEnd: 380,
    noteDuration: 3.1,
    attack: 0.035,
    chords: [
      {
        bass: 87.31, // F2
        pad: [174.61, 220.0, 261.63, 329.63], // Fmaj9
        arp: [349.23, 440.0, 523.25, 659.25, 587.33, 523.25],
      },
      {
        bass: 73.42, // D2
        pad: [146.83, 220.0, 261.63, 329.63], // Dm9
        arp: [440.0, 523.25, 659.25, 587.33, 440.0, 392.0],
      },
      {
        bass: 116.54, // Bb2
        pad: [233.08, 293.66, 349.23, 440.0], // Bbmaj7
        arp: [466.16, 587.33, 698.46, 659.25, 587.33, 466.16],
      },
      {
        bass: 130.81, // C3
        pad: [261.63, 329.63, 392.0, 466.16], // C9sus
        arp: [523.25, 587.33, 659.25, 587.33, 523.25, 440.0],
      },
    ],
  },
  'zen-spa': {
    stepSeconds: 1.18,
    osc1Type: 'sine',
    osc2Type: 'sine',
    filterStart: 1800,
    filterEnd: 650,
    noteDuration: 4.5,
    attack: 0.04,
    chords: [
      {
        bass: 146.83, // D3
        pad: [293.66, 329.63, 440.0, 587.33],
        arp: [587.33, 659.25, 739.99, 880.0, 739.99, 659.25],
      },
      {
        bass: 110.0, // A2
        pad: [220.0, 293.66, 329.63, 440.0],
        arp: [659.25, 739.99, 880.0, 1174.66, 880.0, 739.99],
      },
      {
        bass: 98.0, // G2
        pad: [196.0, 293.66, 369.99, 440.0],
        arp: [587.33, 739.99, 880.0, 739.99, 659.25, 587.33],
      },
      {
        bass: 123.47, // B2
        pad: [246.94, 293.66, 369.99, 440.0],
        arp: [587.33, 659.25, 880.0, 659.25, 587.33, 493.88],
      },
    ],
  },
};

const STEPS_PER_CHORD = 6;
const BASE_SYNTH_GAIN = 0.95;

// Tiny silent WAV (44 bytes) to unlock iOS Safari media playback channel even when side ringer switch is muted
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private dryGain: GainNode | null = null;
  private convolver: ConvolverNode | null = null;
  private htmlAudio: HTMLAudioElement | null = null;
  private iosUnlocker: HTMLAudioElement | null = null;
  private timerId: number | null = null;
  private chordIndex = 0;
  private stepInChord = 0;
  private isMutedByUser = false;
  private isRunning = false;
  private state: AmbientAudioState = 'blocked';
  private lastError: string | null = null;
  private listeners = new Set<StateListener>();
  private config: WebsiteMusicConfig = { ...DEFAULT_MUSIC_CONFIG };

  public getState(): AmbientAudioState {
    return this.state;
  }

  public getLastError(): string | null {
    return this.lastError;
  }

  public getConfig(): WebsiteMusicConfig {
    return this.config;
  }

  public subscribe(listener: StateListener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private setState(next: AmbientAudioState) {
    if (this.state === next) return;
    this.state = next;
    this.listeners.forEach((fn) => fn(next));
  }

  private unlockIosMediaChannel() {
    if (typeof window === 'undefined') return;
    try {
      if (!this.iosUnlocker) {
        const el = new Audio(SILENT_WAV_DATA_URI);
        el.loop = true;
        el.volume = 0.01;
        el.setAttribute('playsinline', 'true');
        this.iosUnlocker = el;
      }
      if (this.iosUnlocker.paused) {
        void this.iosUnlocker.play().catch(() => {});
      }
    } catch {
      // Ignore unlocker errors
    }
  }

  private pauseIosMediaChannel() {
    if (this.iosUnlocker) {
      try {
        this.iosUnlocker.pause();
      } catch {
        // Ignore
      }
    }
  }

  public configure(nextConfig: Partial<WebsiteMusicConfig>) {
    const prev = this.config;
    const merged: WebsiteMusicConfig = {
      ...DEFAULT_MUSIC_CONFIG,
      ...nextConfig,
      volume: Math.min(1, Math.max(0.05, Number(nextConfig.volume ?? prev.volume ?? 0.7))),
    };
    const trackChanged =
      prev.preset !== merged.preset ||
      (prev.customAudioUrl || '') !== (merged.customAudioUrl || '');

    this.config = merged;

    // Live volume update
    if (this.masterGain && this.ctx && this.state === 'playing') {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(
        BASE_SYNTH_GAIN * this.config.volume,
        now,
        0.08
      );
    }
    if (this.htmlAudio) {
      this.htmlAudio.volume = Math.min(1, Math.max(0.05, this.config.volume));
    }

    if (!merged.enabled) {
      this.stopAndRelease();
      return;
    }

    if (trackChanged && this.state === 'playing') {
      this.stopCurrentPlayback();
      this.chordIndex = 0;
      this.stepInChord = 0;
      void this.tryStart(true);
    }
  }

  private createImpulseResponse(ctx: AudioContext, duration = 2.0, decay = 2.4): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * duration);
    const impulse = ctx.createBuffer(2, length, sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let prev = 0;
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        const white = Math.random() * 2 - 1;
        prev = prev * 0.72 + white * 0.28;
        data[i] = prev * env;
      }
    }
    return impulse;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (this.ctx && this.ctx.state !== 'closed') return this.ctx;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;

    const ctx = new AudioCtx();
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-14, ctx.currentTime);
    compressor.knee.setValueAtTime(18, ctx.currentTime);
    compressor.ratio.setValueAtTime(3.5, ctx.currentTime);
    compressor.attack.setValueAtTime(0.005, ctx.currentTime);
    compressor.release.setValueAtTime(0.18, ctx.currentTime);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);

    const dryGain = ctx.createGain();
    dryGain.gain.setValueAtTime(0.85, ctx.currentTime);

    const wetGain = ctx.createGain();
    wetGain.gain.setValueAtTime(0.45, ctx.currentTime);

    const convolver = ctx.createConvolver();
    convolver.buffer = this.createImpulseResponse(ctx);

    dryGain.connect(masterGain);
    convolver.connect(wetGain);
    wetGain.connect(masterGain);
    masterGain.connect(compressor);
    compressor.connect(ctx.destination);

    this.ctx = ctx;
    this.masterGain = masterGain;
    this.dryGain = dryGain;
    this.convolver = convolver;
    return ctx;
  }

  private getActiveSynthProfile(): PresetSynthProfile {
    if (this.config.preset !== 'custom-audio' && SYNTH_PROFILES[this.config.preset]) {
      return SYNTH_PROFILES[this.config.preset];
    }
    return SYNTH_PROFILES['piano-serenade'];
  }

  private playSynthNote(
    freq: number,
    startTime: number,
    velocity: number,
    profile: PresetSynthProfile,
    durationOverride?: number
  ) {
    if (!this.ctx || !this.dryGain || !this.convolver) return;
    const ctx = this.ctx;
    const duration = durationOverride ?? profile.noteDuration;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = profile.osc1Type;
    osc2.type = profile.osc2Type;
    osc1.frequency.setValueAtTime(freq, startTime);
    osc2.frequency.setValueAtTime(freq * 2, startTime);

    const osc2Gain = ctx.createGain();
    osc2Gain.gain.setValueAtTime(0.18, startTime);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.max(2200, profile.filterStart * 1.4), startTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(750, profile.filterEnd * 1.4), startTime + duration);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(velocity, startTime + profile.attack);
    env.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc1.connect(filter);
    osc2.connect(osc2Gain);
    osc2Gain.connect(filter);
    filter.connect(env);
    env.connect(this.dryGain);
    env.connect(this.convolver);

    osc1.start(startTime);
    osc2.start(startTime);
    osc1.stop(startTime + duration + 0.05);
    osc2.stop(startTime + duration + 0.05);
  }

  private playWarmPadChord(freqs: number[], bassFreq: number, startTime: number, duration: number) {
    if (!this.ctx || !this.dryGain || !this.convolver) return;
    const ctx = this.ctx;

    const allFreqs = [bassFreq, ...freqs];
    allFreqs.forEach((freq, idx) => {
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      oscA.type = idx === 0 ? 'sine' : 'triangle';
      oscB.type = 'sine';
      oscA.frequency.setValueAtTime(freq, startTime);
      oscB.frequency.setValueAtTime(freq * 1.0025, startTime);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(idx === 0 ? 520 : 1100, startTime);

      const env = ctx.createGain();
      const peak = idx === 0 ? 0.19 : 0.095;
      env.gain.setValueAtTime(0.0001, startTime);
      env.gain.linearRampToValueAtTime(peak, startTime + 0.9);
      env.gain.setValueAtTime(peak * 0.85, startTime + Math.max(1.2, duration - 1.2));
      env.gain.exponentialRampToValueAtTime(0.0008, startTime + duration + 0.35);

      oscA.connect(filter);
      oscB.connect(filter);
      filter.connect(env);
      env.connect(this.dryGain!);
      env.connect(this.convolver!);

      oscA.start(startTime);
      oscB.start(startTime);
      oscA.stop(startTime + duration + 0.45);
      oscB.stop(startTime + duration + 0.45);
    });
  }

  private scheduleTick() {
    if (!this.ctx || !this.isRunning || this.ctx.state !== 'running') return;
    const profile = this.getActiveSynthProfile();
    const now = this.ctx.currentTime + 0.03;
    const chord = profile.chords[this.chordIndex % profile.chords.length];

    if (this.stepInChord === 0) {
      this.playWarmPadChord(chord.pad, chord.bass, now, profile.stepSeconds * STEPS_PER_CHORD);
      this.playSynthNote(chord.bass * 2, now, 0.28, profile, 3.8);
    }

    const arpFreq = chord.arp[this.stepInChord % chord.arp.length];
    if (this.stepInChord !== 4 || this.chordIndex % 2 === 0) {
      const velocity = this.stepInChord === 0 ? 0.42 : this.stepInChord === 2 ? 0.35 : 0.28;
      this.playSynthNote(arpFreq, now, velocity, profile);
    }

    if (this.stepInChord === 3 && this.chordIndex % 2 === 1) {
      this.playSynthNote(arpFreq * 2, now + 0.12, 0.16, profile, 3.4);
    }

    this.stepInChord += 1;
    if (this.stepInChord >= STEPS_PER_CHORD) {
      this.stepInChord = 0;
      this.chordIndex = (this.chordIndex + 1) % profile.chords.length;
    }
  }

  private startSynthLoop() {
    if (this.timerId !== null) return;
    const profile = this.getActiveSynthProfile();
    this.isRunning = true;
    this.scheduleTick();
    this.timerId = window.setInterval(() => {
      this.scheduleTick();
    }, profile.stepSeconds * 1000);
  }

  private stopSynthLoop() {
    this.isRunning = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  private stopHtmlAudio() {
    if (this.htmlAudio) {
      try {
        this.htmlAudio.pause();
        this.htmlAudio.currentTime = 0;
      } catch {
        // Ignore
      }
      this.htmlAudio = null;
    }
  }

  private stopCurrentPlayback() {
    this.stopSynthLoop();
    this.stopHtmlAudio();
    this.pauseIosMediaChannel();
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(0.0001, now);
    }
  }

  private async tryStartCustomAudio(url: string): Promise<boolean> {
    if (typeof window === 'undefined' || !url.trim()) return false;
    this.stopSynthLoop();
    this.stopHtmlAudio();
    this.lastError = null;

    const audio = new Audio(url.trim());
    audio.loop = true;
    audio.volume = Math.min(1, Math.max(0.05, this.config.volume));
    audio.preload = 'auto';
    audio.setAttribute('playsinline', 'true');
    this.htmlAudio = audio;

    try {
      await audio.play();
      this.setState('playing');
      return true;
    } catch (err) {
      this.lastError =
        err instanceof Error
          ? `Audio custom gagal diputar (${err.name}). Pastikan link mengarah langsung ke file .mp3 / .m4a atau upload file audio.`
          : 'Audio custom gagal diputar. Pastikan link valid (.mp3/.m4a).';
      this.setState('blocked');
      return false;
    }
  }

  public async tryStart(fromUserGesture = false): Promise<boolean> {
    this.lastError = null;
    if (!this.config.enabled && !fromUserGesture) {
      this.setState('muted');
      return false;
    }
    if (this.isMutedByUser && !fromUserGesture) {
      this.setState('muted');
      return false;
    }

    if (fromUserGesture) {
      this.isMutedByUser = false;
    }

    // Custom MP3 / audio URL mode
    if (this.config.preset === 'custom-audio') {
      if (this.config.customAudioUrl && this.config.customAudioUrl.trim()) {
        return this.tryStartCustomAudio(this.config.customAudioUrl);
      }
      this.lastError = 'URL atau file audio custom belum diisi.';
      this.setState('blocked');
      return false;
    }

    this.stopHtmlAudio();
    if (fromUserGesture) {
      this.unlockIosMediaChannel();
    }
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) {
      this.lastError = 'Browser tidak mendukung Web Audio API.';
      this.setState('muted');
      return false;
    }

    try {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
    } catch {
      this.setState('blocked');
      return false;
    }

    if (ctx.state === 'running') {
      const now = ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
      this.masterGain.gain.linearRampToValueAtTime(
        BASE_SYNTH_GAIN * this.config.volume,
        now + 0.45
      );
      this.startSynthLoop();
      this.setState('playing');
      return true;
    }

    this.setState('blocked');
    return false;
  }

  public mute(): void {
    this.isMutedByUser = true;
    this.stopHtmlAudio();
    this.pauseIosMediaChannel();
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
      this.masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.25);
    }
    this.stopSynthLoop();
    this.setState('muted');
  }

  public async toggle(): Promise<void> {
    if (this.state === 'playing') {
      this.mute();
    } else {
      await this.tryStart(true);
    }
  }

  public stopAndRelease(): void {
    this.stopCurrentPlayback();
    this.setState('muted');
    if (this.ctx && this.ctx.state === 'running') {
      try {
        void this.ctx.suspend();
      } catch {
        // Ignore suspend errors
      }
    }
  }
}

export const ambientAudio = new AmbientAudioEngine();
