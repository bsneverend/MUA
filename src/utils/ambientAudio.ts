/**
 * Luxury Atelier Ambient Instrumental Engine (Web Audio API)
 * Generates a warm, spa/salon-grade felt-piano & airy strings pad loop
 * with algorithmic stereo reverb — zero external audio dependencies, instant playback.
 */

export type AmbientAudioState = 'playing' | 'muted' | 'blocked';

type StateListener = (state: AmbientAudioState) => void;

// Lush quiet-luxury chord progression in C Major / A Minor 9th (Hz)
// Cmaj9 -> Am9 -> Fmaj9 -> G6/9
const CHORDS: {
  pad: number[];
  arp: number[];
  bass: number;
}[] = [
  {
    bass: 130.81, // C3
    pad: [261.63, 329.63, 392.0, 493.88], // C4 E4 G4 B4
    arp: [523.25, 587.33, 659.25, 783.99, 659.25, 587.33], // C5 D5 E5 G5 E5 D5
  },
  {
    bass: 110.0, // A2
    pad: [220.0, 261.63, 329.63, 493.88], // A3 C4 E4 B4
    arp: [440.0, 523.25, 659.25, 587.33, 523.25, 493.88], // A4 C5 E5 D5 C5 B4
  },
  {
    bass: 87.31, // F2
    pad: [174.61, 261.63, 329.63, 392.0], // F3 C4 E4 G4
    arp: [523.25, 659.25, 783.99, 659.25, 587.33, 523.25], // C5 E5 G5 E5 D5 C5
  },
  {
    bass: 98.0, // G2
    pad: [196.0, 293.66, 329.63, 440.0], // G3 D4 E4 A4
    arp: [493.88, 587.33, 659.25, 587.33, 493.88, 440.0], // B4 D5 E5 D5 B4 A4
  },
];

const MASTER_VOLUME = 0.28;
const STEP_SECONDS = 0.92; // Gentle ~65 BPM meditative pulse
const STEPS_PER_CHORD = 6;

class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private dryGain: GainNode | null = null;
  private convolver: ConvolverNode | null = null;
  private timerId: number | null = null;
  private chordIndex = 0;
  private stepInChord = 0;
  private isMutedByUser = false;
  private isRunning = false;
  private state: AmbientAudioState = 'blocked';
  private listeners = new Set<StateListener>();

  public getState(): AmbientAudioState {
    return this.state;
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

  private createImpulseResponse(ctx: AudioContext, duration = 2.6, decay = 2.8): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * duration);
    const impulse = ctx.createBuffer(2, length, sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let prev = 0;
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        // Smooth warm low-passed noise for silky room ambience
        const white = Math.random() * 2 - 1;
        prev = prev * 0.72 + white * 0.28;
        data[i] = prev * env;
      }
    }
    return impulse;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (this.ctx) return this.ctx;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;

    const ctx = new AudioCtx();
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);

    const dryGain = ctx.createGain();
    dryGain.gain.setValueAtTime(0.58, ctx.currentTime);

    const wetGain = ctx.createGain();
    wetGain.gain.setValueAtTime(0.52, ctx.currentTime);

    const convolver = ctx.createConvolver();
    convolver.buffer = this.createImpulseResponse(ctx);

    dryGain.connect(masterGain);
    convolver.connect(wetGain);
    wetGain.connect(masterGain);
    masterGain.connect(ctx.destination);

    this.ctx = ctx;
    this.masterGain = masterGain;
    this.dryGain = dryGain;
    this.convolver = convolver;
    return ctx;
  }

  private playFeltPianoNote(freq: number, startTime: number, velocity = 0.22, duration = 3.4) {
    if (!this.ctx || !this.dryGain || !this.convolver) return;
    const ctx = this.ctx;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, startTime);
    osc2.frequency.setValueAtTime(freq * 2, startTime);

    const osc2Gain = ctx.createGain();
    osc2Gain.gain.setValueAtTime(0.11, startTime);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1450, startTime);
    filter.frequency.exponentialRampToValueAtTime(420, startTime + duration);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(velocity, startTime + 0.025);
    env.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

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
      oscB.frequency.setValueAtTime(freq * 1.0025, startTime); // Warm subtle chorus detune

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(idx === 0 ? 320 : 620, startTime);

      const env = ctx.createGain();
      const peak = idx === 0 ? 0.095 : 0.042;
      env.gain.setValueAtTime(0.0001, startTime);
      env.gain.linearRampToValueAtTime(peak, startTime + 1.8);
      env.gain.setValueAtTime(peak * 0.85, startTime + Math.max(2.0, duration - 1.6));
      env.gain.exponentialRampToValueAtTime(0.0005, startTime + duration + 0.4);

      oscA.connect(filter);
      oscB.connect(filter);
      filter.connect(env);
      env.connect(this.dryGain!);
      env.connect(this.convolver!);

      oscA.start(startTime);
      oscB.start(startTime);
      oscA.stop(startTime + duration + 0.5);
      oscB.stop(startTime + duration + 0.5);
    });
  }

  private scheduleTick() {
    if (!this.ctx || !this.isRunning || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + 0.04;
    const chord = CHORDS[this.chordIndex];

    // On first beat of each bar, swell the warm luxury string pad
    if (this.stepInChord === 0) {
      this.playWarmPadChord(chord.pad, chord.bass, now, STEP_SECONDS * STEPS_PER_CHORD);
      // Soft warm bass piano touch
      this.playFeltPianoNote(chord.bass * 2, now, 0.14, 4.2);
    }

    // Play delicate felt-piano arpeggio note with slight musical breathing
    const arpFreq = chord.arp[this.stepInChord % chord.arp.length];
    if (this.stepInChord !== 4 || this.chordIndex % 2 === 0) {
      const velocity = this.stepInChord === 0 ? 0.21 : this.stepInChord === 2 ? 0.17 : 0.13;
      this.playFeltPianoNote(arpFreq, now, velocity, 3.3);
    }

    // Occasional high shimmer harmonic on beat 3
    if (this.stepInChord === 3 && this.chordIndex % 2 === 1) {
      this.playFeltPianoNote(arpFreq * 2, now + 0.12, 0.065, 3.8);
    }

    this.stepInChord += 1;
    if (this.stepInChord >= STEPS_PER_CHORD) {
      this.stepInChord = 0;
      this.chordIndex = (this.chordIndex + 1) % CHORDS.length;
    }
  }

  private startLoop() {
    if (this.timerId !== null) return;
    this.isRunning = true;
    this.scheduleTick();
    this.timerId = window.setInterval(() => {
      this.scheduleTick();
    }, STEP_SECONDS * 1000);
  }

  private stopLoop() {
    this.isRunning = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  /**
   * Attempts to start ambient music automatically.
   * Returns true if playing immediately, or false if browser autoplay policy requires a gesture.
   */
  public async tryStart(fromUserGesture = false): Promise<boolean> {
    if (this.isMutedByUser && !fromUserGesture) {
      this.setState('muted');
      return false;
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) {
      this.setState('muted');
      return false;
    }

    if (fromUserGesture) {
      this.isMutedByUser = false;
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
      this.masterGain.gain.linearRampToValueAtTime(MASTER_VOLUME, now + 1.2);
      this.startLoop();
      this.setState('playing');
      return true;
    }

    this.setState('blocked');
    return false;
  }

  public mute(): void {
    this.isMutedByUser = true;
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
      this.masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.35);
    }
    this.stopLoop();
    this.setState('muted');
  }

  public async toggle(): Promise<void> {
    if (this.state === 'playing') {
      this.mute();
    } else {
      await this.tryStart(true);
    }
  }

  /**
   * Cleanly pauses audio when leaving the public website (e.g., entering Studio Admin).
   */
  public stopAndRelease(): void {
    this.stopLoop();
    if (this.ctx && this.masterGain) {
      try {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setValueAtTime(0.0001, now);
        void this.ctx.suspend();
      } catch {
        // Ignore suspend errors
      }
    }
  }
}

export const ambientAudio = new AmbientAudioEngine();
