import { GameSettings } from './types';

export type MusicTrack = 'none' | 'menu' | 'castle' | 'hunting' | 'victory';
export type AudioStatus = 'locked' | 'running' | 'suspended' | 'unavailable' | 'error';

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbSend: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private masterVol = 0.78;
  private musicVol = 0.62;
  private sfxVol = 0.85;
  private muted = false;
  private status: AudioStatus = 'locked';
  private statusListeners = new Set<() => void>();

  private currentTrack: MusicTrack = 'none';
  private schedulerTimer: number | null = null;
  private stepIndex = 0;
  private nextStepTime = 0;
  private tension = 0; // 0..1 Lady Bertilak proximity/chase intensity
  private mutedByPause = false;
  private unlocked = false;

  // Ambient wind/hall air loop
  private ambientSource: AudioBufferSourceNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientFilter: BiquadFilterNode | null = null;

  public applySettings(settings: GameSettings): void {
    this.masterVol = settings.masterVolume;
    this.musicVol = settings.musicVolume;
    this.sfxVol = settings.sfxVolume;
    this.muted = settings.muted;
    this.syncGains();
  }

  public getStatus = (): AudioStatus => this.status;

  public subscribe = (listener: () => void): (() => void) => {
    this.statusListeners.add(listener);
    return () => this.statusListeners.delete(listener);
  };

  private setStatus(status: AudioStatus): void {
    if (this.status === status) return;
    this.status = status;
    this.statusListeners.forEach((listener) => listener());
  }

  private handleContextStateChange = (): void => {
    if (this.ctx?.state === 'running') {
      this.unlocked = true;
      this.setStatus('running');
      this.startScheduler();
    } else {
      this.unlocked = false;
      this.stopScheduler();
      this.setStatus(this.ctx?.state === 'closed' ? 'locked' : 'suspended');
    }
  };

  public async unlock(): Promise<boolean> {
    try {
      if (!this.ctx || this.ctx.state === 'closed') {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) {
          this.setStatus('unavailable');
          return false;
        }
        this.initializeContext(AudioCtx);
      }

      const ctx = this.ctx!;
      // Resume inside a click/key gesture, including Safari's interrupted state.
      // Do not report success or start music until the browser actually permits audio.
      if (ctx.state !== 'running') {
        this.setStatus('suspended');
        await ctx.resume();
      }
      this.handleContextStateChange();
      return ctx.state === 'running';
    } catch {
      this.unlocked = false;
      this.stopScheduler();
      this.setStatus('error');
      return false;
    }
  }

  public async testSound(): Promise<boolean> {
    const ready = await this.unlock();
    if (ready) this.playKeyPickup();
    return ready;
  }

  private initializeContext(AudioCtx: typeof AudioContext): void {
    this.stopScheduler();
    this.ctx = new AudioCtx();
    this.ctx.onstatechange = this.handleContextStateChange;

    this.masterGain = this.ctx.createGain();
    this.musicGain = this.ctx.createGain();
    this.sfxGain = this.ctx.createGain();

    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 18;
    comp.ratio.value = 4;
    comp.attack.value = 0.01;
    comp.release.value = 0.2;

    this.reverbNode = this.createStoneReverb(this.ctx, 2.3, 2.8);
    this.reverbSend = this.ctx.createGain();
    this.reverbSend.gain.value = 0.28;

    this.musicGain.connect(this.masterGain);
    this.musicGain.connect(this.reverbSend);
    this.sfxGain.connect(this.masterGain);
    this.reverbSend.connect(this.reverbNode);
    this.reverbNode.connect(this.masterGain);
    this.masterGain.connect(comp);
    comp.connect(this.ctx.destination);

    this.noiseBuffer = this.createNoiseBuffer(this.ctx, 2.5);
    this.startAmbientBed();
    this.syncGains();
  }

  private syncGains(): void {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const pauseFactor = this.mutedByPause ? 0.32 : 1.0;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.masterVol, now, 0.04);
    this.musicGain.gain.setTargetAtTime(this.musicVol * 0.44 * pauseFactor, now, 0.08);
    this.sfxGain.gain.setTargetAtTime(this.sfxVol * 0.75, now, 0.03);
    if (this.ambientGain) {
      // The generated white-noise ambience was perceived as harsh static on Android
      // WebView speakers. Keep the ambient layer silent until a proper recorded ambience
      // track is available; musical instruments and sound effects remain enabled.
      const bedLevel = 0.0;
      this.ambientGain.gain.setTargetAtTime(bedLevel * (this.mutedByPause ? 0.35 : 1), now, 0.4);
    }
    if (this.ambientFilter) {
      const freq =
        this.currentTrack === 'hunting' ? 460 : this.currentTrack === 'menu' ? 320 : 190;
      this.ambientFilter.frequency.setTargetAtTime(freq, now, 0.5);
    }
  }

  public setPausedDuck(paused: boolean): void {
    this.mutedByPause = paused;
    this.syncGains();
  }

  public setTension(value: number): void {
    this.tension = Math.max(0, Math.min(1, value));
  }

  public setTrack(track: MusicTrack): void {
    if (this.currentTrack === track) {
      this.startScheduler();
      return;
    }
    this.currentTrack = track;
    this.stepIndex = 0;
    this.syncGains();
    if (!this.ctx || !this.unlocked) return;
    if (track === 'none') {
      this.stopScheduler();
    } else {
      this.nextStepTime = this.ctx.currentTime + 0.08;
      if (this.schedulerTimer === null) {
        this.startScheduler();
      }
    }
  }

  private createNoiseBuffer(ctx: AudioContext, duration: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * duration);
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  private createStoneReverb(ctx: AudioContext, seconds: number, decay: number): ConvolverNode {
    const len = Math.floor(ctx.sampleRate * seconds);
    const impulse = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const env = Math.pow(1 - i / len, decay);
        const white = Math.random() * 2 - 1;
        lp = lp * 0.72 + white * 0.28; // warm stone damping
        data[i] = lp * env;
      }
    }
    const conv = ctx.createConvolver();
    conv.buffer = impulse;
    return conv;
  }

  private startAmbientBed(): void {
    if (!this.ctx || !this.noiseBuffer || !this.musicGain) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 260;
    filter.Q.value = 0.8;

    const gain = this.ctx.createGain();
    gain.gain.value = 0;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    src.start();

    this.ambientSource = src;
    this.ambientFilter = filter;
    this.ambientGain = gain;
  }

  private startScheduler(): void {
    if (
      this.schedulerTimer !== null ||
      !this.ctx ||
      this.ctx.state !== 'running' ||
      this.currentTrack === 'none'
    ) return;
    this.nextStepTime = this.ctx.currentTime + 0.08;
    this.scheduleAhead();
    this.schedulerTimer = window.setInterval(() => {
      this.scheduleAhead();
    }, 90);
  }

  private stopScheduler(): void {
    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }

  private getStepDuration(): number {
    switch (this.currentTrack) {
      case 'menu':
        return 0.42; // slow, contemplative 3/4 feel
      case 'castle':
        return this.tension > 0.55 ? 0.30 : 0.36; // D Dorian mysterious chamber waltz
      case 'hunting':
        return 0.33; // brisk, warm pastoral medieval town feel
      case 'victory':
        return 0.38; // dignified stately cadence
      default:
        return 0.4;
    }
  }

  private scheduleAhead(): void {
    if (!this.ctx || !this.musicGain || this.currentTrack === 'none') return;
    if (this.ctx.state !== 'running') return;
    // Background tabs can throttle timers. Drop stale notes instead of replaying a burst.
    if (this.nextStepTime < this.ctx.currentTime - 0.1) {
      this.nextStepTime = this.ctx.currentTime + 0.04;
    }
    const lookAhead = 0.26;
    while (this.nextStepTime < this.ctx.currentTime + lookAhead) {
      this.playMusicStep(this.currentTrack, this.stepIndex, this.nextStepTime);
      this.stepIndex = (this.stepIndex + 1) % 64;
      this.nextStepTime += this.getStepDuration();
    }
  }

  private playMusicStep(track: MusicTrack, step: number, t: number): void {
    // Original Hautdesert modal compositions (D Dorian & G Mixolydian)
    if (track === 'menu') {
      // 8 bars of 8 eighth-ish steps (slow atmospheric harp/lute & distant bowed viola)
      const bassBar = [38, 38, 41, 40, 38, 43, 45, 38]; // D2, D2, F2, E2, D2, G2, A2, D2
      const bar = Math.floor(step / 8);
      const beat = step % 8;
      if (beat === 0) {
        this.playStringPad(midiToFreq(bassBar[bar]), 3.4, 0.14, t, 460);
        this.playStringPad(midiToFreq(bassBar[bar] + 7), 3.2, 0.075, t, 540);
      }
      const arps: Array<Array<number | null>> = [
        [50, 57, 62, 57, 60, 57, 53, 57], // Dm7
        [50, 57, 62, 65, 64, 62, 57, null],
        [53, 60, 65, 60, 64, 60, 57, 60], // Fmaj7
        [52, 59, 64, 59, 62, 59, 55, null], // Em7
        [50, 57, 62, 57, 65, 62, 57, 53], // Dm
        [55, 62, 67, 62, 65, 62, 59, 62], // G (Dorian bright VI->IV)
        [57, 64, 67, 64, 62, 60, 57, null], // Am7
        [50, 57, 62, 57, 50, null, 57, null], // D open 5th
      ];
      const note = arps[bar][beat];
      if (note !== null) {
        this.playLutePluck(midiToFreq(note), 1.4, beat === 0 ? 0.17 : 0.11, t);
      }
      // Subtle wistful recorder phrase on alternating bars
      const flute: Record<number, [number, number]> = {
        8: [74, 1.5],
        12: [72, 0.9],
        14: [69, 1.4],
        24: [76, 1.4],
        28: [74, 1.6],
        40: [71, 1.5], // Dorian B natural — unmistakably medieval!
        44: [69, 1.2],
        48: [69, 1.5],
        52: [67, 0.9],
        56: [69, 2.4],
      };
      if (flute[step]) {
        const [m, dur] = flute[step];
        this.playRecorder(midiToFreq(m), dur, 0.055, t);
      }
      return;
    }

    if (track === 'castle') {
      // Slightly eerie, mysterious medieval chamber soundtrack in D Dorian
      const bar = Math.floor(step / 8);
      const beat = step % 8;
      const bass = [38, 38, 43, 38, 41, 40, 38, 36]; // D, D, G, D, F, E, D, C
      if (beat === 0) {
        const padGain = 0.11 + this.tension * 0.06;
        this.playStringPad(midiToFreq(bass[bar]), 2.8, padGain, t, 360 + this.tension * 180);
        if (bar % 2 === 1) {
          // Subtle minor second/fifth eerie shimmer
          const shimmer = this.tension > 0.35 ? bass[bar] + 18 : bass[bar] + 19;
          this.playStringPad(midiToFreq(shimmer), 2.4, 0.032 + this.tension * 0.03, t, 780);
        }
      }

      const luteSeq: Array<Array<number | null>> = [
        [50, null, 57, 62, 57, null, 53, 57],
        [50, 57, null, 60, 57, 53, 52, null],
        [55, null, 59, 62, 59, null, 55, 59], // G major in D dorian
        [50, 57, 62, null, 64, 62, 57, null],
        [53, null, 57, 60, 64, null, 60, 57],
        [52, null, 55, 59, 62, null, 57, 55],
        [50, 57, 62, 57, 60, 57, 53, 52],
        [48, null, 55, 60, 59, null, 55, null],
      ];
      const note = luteSeq[bar][beat];
      if (note !== null) {
        const vel = beat === 0 ? 0.14 : 0.09;
        this.playLutePluck(midiToFreq(note), 1.15, vel * (1 - this.tension * 0.2), t);
      }

      // Mysterious quiet wooden flute / celesta echoes
      const motif: Record<number, [number, number]> = {
        4: [69, 1.0],
        6: [72, 0.8],
        8: [74, 1.5],
        18: [71, 1.2],
        22: [69, 1.3],
        34: [72, 1.1],
        38: [76, 1.1],
        42: [74, 1.4],
        52: [69, 1.2],
        58: [67, 1.3],
      };
      if (motif[step] && this.tension < 0.72) {
        const [m, dur] = motif[step];
        this.playRecorder(midiToFreq(m), dur, 0.042, t);
      }

      // Subtle medieval frame drum pulse (only barely heard during roam, rises smoothly on chase)
      if (beat === 0 || beat === 4 || (this.tension > 0.5 && (beat === 2 || beat === 6))) {
        const drumVol = beat === 0 ? 0.035 + this.tension * 0.14 : 0.015 + this.tension * 0.095;
        this.playFrameDrum(beat === 0 ? 78 : 96, drumVol, t);
      }
      // Subtle eerie high bowed harmonic pulse when Lady Bertilak approaches
      if (this.tension > 0.25 && (beat === 0 || beat === 3 || beat === 6)) {
        const tNote = beat === 3 ? 63 : 62; // D / Eb slight stealth tension
        this.playLutePluck(midiToFreq(tNote - 12), 0.38, this.tension * 0.11, t);
      }
      return;
    }

    if (track === 'hunting') {
      // Open, rustic medieval hunting-grounds pastoral variation (D Mixolydian / major fifths)
      const bar = Math.floor(step / 8);
      const beat = step % 8;
      const bass = [38, 45, 43, 38, 43, 40, 45, 38]; // D, A, G, D, G, E, A, D
      if (beat === 0) {
        this.playStringPad(midiToFreq(bass[bar]), 2.6, 0.12, t, 640);
        if (bar === 0 || bar === 4 || bar === 6) {
          // Warm distant hunting horn fifth!
          this.playHorn(midiToFreq(bass[bar] + 12), 1.9, 0.065, t);
          this.playHorn(midiToFreq(bass[bar] + 19), 1.9, 0.045, t + 0.08);
        }
      }
      const harp: Array<Array<number | null>> = [
        [50, 57, 62, 66, 62, 57, 64, 57],
        [57, 64, 69, 64, 67, 64, 61, 64],
        [55, 62, 67, 71, 67, 62, 64, 62],
        [50, 57, 62, 66, 64, 62, 57, null],
        [55, 62, 67, 62, 69, 67, 64, 62],
        [52, 59, 64, 67, 64, 59, 62, 59],
        [57, 64, 67, 64, 69, 64, 67, 64],
        [50, 57, 62, 66, 62, 57, 50, null],
      ];
      const n = harp[bar][beat];
      if (n !== null) {
        this.playLutePluck(midiToFreq(n), 1.25, beat === 0 ? 0.16 : 0.1, t);
      }
      // Rustic melody echoing Hautdesert motif in bright major
      const mel: Record<number, [number, number]> = {
        0: [74, 0.9],
        4: [76, 0.8],
        8: [78, 1.3],
        12: [76, 0.8],
        16: [74, 1.1],
        20: [71, 1.0],
        24: [69, 1.6],
        32: [71, 0.9],
        36: [74, 0.9],
        40: [76, 1.2],
        48: [73, 0.9],
        52: [76, 0.9],
        56: [74, 2.1],
      };
      if (mel[step]) {
        const [m, dur] = mel[step];
        this.playRecorder(midiToFreq(m), dur, 0.058, t);
      }
      if (beat === 0 || beat === 5) {
        this.playFrameDrum(beat === 0 ? 86 : 112, beat === 0 ? 0.048 : 0.025, t);
      }
      return;
    }

    if (track === 'victory') {
      // Stately noble D major resolution for victory & credits
      const bar = Math.floor(step / 8);
      const beat = step % 8;
      const chords = [
        [38, 50, 57, 62, 66], // D
        [43, 55, 62, 67, 71], // G
        [45, 57, 64, 69, 73], // A
        [47, 59, 66, 71, 74], // Bm
        [43, 55, 62, 67, 71], // G
        [38, 50, 57, 62, 66], // D
        [45, 57, 62, 67, 69], // Asus4
        [38, 50, 57, 62, 66], // D
      ];
      const ch = chords[bar];
      if (beat === 0) {
        this.playStringPad(midiToFreq(ch[0]), 3.1, 0.14, t, 760);
        this.playStringPad(midiToFreq(ch[2]), 3.0, 0.08, t, 880);
        this.playHorn(midiToFreq(ch[1]), 2.4, 0.055, t);
      }
      const order = [1, 2, 3, 4, 3, 2, 4, 2];
      const note = ch[order[beat]];
      this.playLutePluck(midiToFreq(note), 1.6, beat === 0 ? 0.17 : 0.11, t);
      if (beat === 4 && bar % 2 === 0) {
        this.playRecorder(midiToFreq(ch[4] + 12), 1.6, 0.04, t);
      }
    }
  }

  private playLutePluck(freq: number, dur: number, vol: number, t: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    osc2.type = 'sawtooth';
    osc2.frequency.setValueAtTime(freq * 2, t);

    const g2 = this.ctx.createGain();
    g2.gain.value = 0.18;

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 5.2, t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(180, freq * 1.4), t + dur * 0.65);

    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    osc.connect(filter);
    osc2.connect(g2);
    g2.connect(filter);
    filter.connect(g);
    g.connect(this.musicGain);

    osc.start(t);
    osc2.start(t);
    osc.stop(t + dur + 0.04);
    osc2.stop(t + dur + 0.04);
  }

  private playStringPad(
    freq: number,
    dur: number,
    vol: number,
    t: number,
    cutoff: number
  ): void {
    if (!this.ctx || !this.musicGain) return;
    const o1 = this.ctx.createOscillator();
    const o2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();

    o1.type = 'sawtooth';
    o1.frequency.setValueAtTime(freq * 0.997, t);
    o2.type = 'sawtooth';
    o2.frequency.setValueAtTime(freq * 1.003, t);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, t);
    filter.Q.value = 0.7;

    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.55);
    g.gain.setValueAtTime(vol * 0.88, t + dur - 0.8);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    o1.connect(filter);
    o2.connect(filter);
    filter.connect(g);
    g.connect(this.musicGain);

    o1.start(t);
    o2.start(t);
    o1.stop(t + dur + 0.06);
    o2.stop(t + dur + 0.06);
  }

  private playRecorder(freq: number, dur: number, vol: number, t: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const vib = this.ctx.createOscillator();
    const vibG = this.ctx.createGain();
    const g = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);

    vib.type = 'sine';
    vib.frequency.setValueAtTime(4.8, t);
    vibG.gain.setValueAtTime(freq * 0.0045, t);
    vib.connect(vibG);
    vibG.connect(osc.frequency);

    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.14);
    g.gain.setValueAtTime(vol * 0.82, t + Math.max(0.18, dur - 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    osc.connect(g);
    g.connect(this.musicGain);

    osc.start(t);
    vib.start(t);
    osc.stop(t + dur + 0.05);
    vib.stop(t + dur + 0.05);
  }

  private playHorn(freq: number, dur: number, vol: number, t: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, t);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 1.4, t);
    filter.frequency.linearRampToValueAtTime(freq * 3.1, t + 0.35);
    filter.frequency.exponentialRampToValueAtTime(freq * 1.3, t + dur);

    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.22);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    osc.connect(filter);
    filter.connect(g);
    g.connect(this.musicGain);

    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  private playFrameDrum(freq: number, vol: number, t: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 1.3, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.55, t + 0.22);

    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);

    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + 0.28);
  }

  // ==================== SOUND EFFECTS ====================

  private connectSfx(node: AudioNode, pan = 0, reverb = false): void {
    if (!this.ctx || !this.sfxGain) return;
    let target: AudioNode = this.sfxGain;
    if (Math.abs(pan) > 0.01 && typeof this.ctx.createStereoPanner === 'function') {
      const p = this.ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      p.connect(this.sfxGain);
      target = p;
    }
    node.connect(target);
    if (reverb && this.reverbSend) {
      const r = this.ctx.createGain();
      r.gain.value = 0.4;
      node.connect(r);
      r.connect(this.reverbSend);
    }
  }

  public playFootstep(surface: 'stone' | 'wood' | 'grass', sprinting = false): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    const jitter = 0.88 + Math.random() * 0.26;
    const vol = (sprinting ? 0.14 : 0.085) * (0.85 + Math.random() * 0.3);

    if (surface === 'stone') {
      filter.type = 'bandpass';
      filter.frequency.value = 920 * jitter;
      filter.Q.value = 2.2;
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.065);
    } else if (surface === 'wood') {
      filter.type = 'bandpass';
      filter.frequency.value = 420 * jitter;
      filter.Q.value = 1.6;
      g.gain.setValueAtTime(vol * 1.1, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
    } else {
      filter.type = 'bandpass';
      filter.frequency.value = 1350 * jitter;
      filter.Q.value = 0.9;
      g.gain.setValueAtTime(vol * 0.8, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    }

    src.connect(filter);
    filter.connect(g);
    this.connectSfx(g, 0, surface === 'stone');
    src.start(t, Math.random() * 1.5, 0.11);

    // Subtle soft boot heel thump on stone/wood
    if (surface !== 'grass') {
      const th = this.ctx.createOscillator();
      const tg = this.ctx.createGain();
      th.type = 'sine';
      th.frequency.setValueAtTime((surface === 'wood' ? 115 : 155) * jitter, t);
      th.frequency.exponentialRampToValueAtTime(52, t + 0.045);
      tg.gain.setValueAtTime(vol * 0.45, t);
      tg.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
      th.connect(tg);
      this.connectSfx(tg);
      th.start(t);
      th.stop(t + 0.055);
    }
  }

  public playLadyFootstep(pan: number, gain: number, chasing: boolean): void {
    if (!this.ctx || !this.noiseBuffer || gain <= 0.01) return;
    const t = this.ctx.currentTime;
    const jitter = 0.92 + Math.random() * 0.16;

    // Distinct crisp noblewoman heeled click on castle stone
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime((chasing ? 1180 : 980) * jitter, t);
    osc.frequency.exponentialRampToValueAtTime(240, t + 0.042);
    og.gain.setValueAtTime(gain * (chasing ? 0.24 : 0.17), t);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
    osc.connect(og);
    this.connectSfx(og, pan, true);
    osc.start(t);
    osc.stop(t + 0.06);

    // Silk gown rustle hint
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'highpass';
    bp.frequency.value = 2600;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(gain * 0.045, t);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
    src.connect(bp);
    bp.connect(ng);
    this.connectSfx(ng, pan, false);
    src.start(t, Math.random(), 0.12);
  }

  public playDoor(open: boolean, pan = 0, attenuation = 1): void {
    if (!this.ctx || !this.noiseBuffer || attenuation < 0.05) return;
    const t = this.ctx.currentTime;
    const vol = 0.18 * attenuation;

    // Iron latch click
    const latch = this.ctx.createOscillator();
    const lg = this.ctx.createGain();
    latch.type = 'square';
    latch.frequency.setValueAtTime(open ? 320 : 210, t);
    latch.frequency.exponentialRampToValueAtTime(open ? 140 : 85, t + 0.06);
    lg.gain.setValueAtTime(vol * 0.4, t);
    lg.gain.exponentialRampToValueAtTime(0.0001, t + 0.065);
    latch.connect(lg);
    this.connectSfx(lg, pan, true);
    latch.start(t);
    latch.stop(t + 0.07);

    // Soft wooden creak
    const creak = this.ctx.createOscillator();
    const cf = this.ctx.createBiquadFilter();
    const cg = this.ctx.createGain();
    creak.type = 'sawtooth';
    creak.frequency.setValueAtTime(open ? 165 : 225, t + 0.03);
    creak.frequency.linearRampToValueAtTime(open ? 245 : 135, t + 0.24);
    cf.type = 'bandpass';
    cf.frequency.value = 540;
    cf.Q.value = 4.5;
    cg.gain.setValueAtTime(0.0001, t + 0.02);
    cg.gain.linearRampToValueAtTime(vol * 0.35, t + 0.08);
    cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.27);
    creak.connect(cf);
    cf.connect(cg);
    this.connectSfx(cg, pan, true);
    creak.start(t + 0.02);
    creak.stop(t + 0.29);
  }

  public playHeavyGate(): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(92, t);
    osc.frequency.linearRampToValueAtTime(64, t + 0.55);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 280;
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.26, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.62);
    osc.connect(lp);
    lp.connect(g);
    this.connectSfx(g, 0, true);
    osc.start(t);
    osc.stop(t + 0.65);
  }

  public playInteract(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(690, t + 0.07);
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
    osc.connect(g);
    this.connectSfx(g, 0, true);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  public playKeyPickup(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    // Metallic brass jingle + emerald harp triad (D5 - F#5 - A5 - D6)
    const notes = [74, 78, 81, 86];
    notes.forEach((m, i) => {
      if (!this.ctx) return;
      const st = t + i * 0.065;
      const o = this.ctx.createOscillator();
      const o2 = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(midiToFreq(m), st);
      o2.type = 'sine';
      o2.frequency.setValueAtTime(midiToFreq(m + 12), st);
      const g2 = this.ctx.createGain();
      g2.gain.value = 0.35;
      g.gain.setValueAtTime(0.0001, st);
      g.gain.linearRampToValueAtTime(0.2, st + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 0.72);
      o.connect(g);
      o2.connect(g2);
      g2.connect(g);
      this.connectSfx(g, 0, true);
      o.start(st);
      o2.start(st);
      o.stop(st + 0.75);
      o2.stop(st + 0.75);
    });
  }

  public playChestLocked(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [0, 0.11].forEach((offset) => {
      if (!this.ctx) return;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'square';
      o.frequency.setValueAtTime(160, t + offset);
      o.frequency.exponentialRampToValueAtTime(75, t + offset + 0.07);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 500;
      g.gain.setValueAtTime(0.18, t + offset);
      g.gain.exponentialRampToValueAtTime(0.0001, t + offset + 0.085);
      o.connect(lp);
      lp.connect(g);
      this.connectSfx(g, 0, true);
      o.start(t + offset);
      o.stop(t + offset + 0.09);
    });
  }

  public playChestUnlock(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    // Three satisfying mechanical key-turns
    [0, 0.15, 0.3].forEach((offset, idx) => {
      if (!this.ctx) return;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(420 + idx * 140, t + offset);
      o.frequency.exponentialRampToValueAtTime(220 + idx * 80, t + offset + 0.08);
      g.gain.setValueAtTime(0.22, t + offset);
      g.gain.exponentialRampToValueAtTime(0.0001, t + offset + 0.11);
      o.connect(g);
      this.connectSfx(g, 0, true);
      o.start(t + offset);
      o.stop(t + offset + 0.12);
    });
    // Heavy lid creak & open chord
    this.playDoor(true, 0, 1.15);
    [62, 69, 74, 78].forEach((m, i) => {
      if (!this.ctx) return;
      const st = t + 0.42 + i * 0.05;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(midiToFreq(m), st);
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(0.16, st + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 1.1);
      o.connect(g);
      this.connectSfx(g, 0, true);
      o.start(st);
      o.stop(st + 1.15);
    });
  }

  public playSashCollect(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    // Luminous medieval emerald harp shimmer
    const scale = [62, 66, 69, 74, 78, 81, 86, 90];
    scale.forEach((m, i) => {
      if (!this.ctx) return;
      const st = t + i * 0.055;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(midiToFreq(m), st);
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(0.18, st + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 1.4);
      o.connect(g);
      this.connectSfx(g, (i - 3.5) * 0.12, true);
      o.start(st);
      o.stop(st + 1.45);
    });
  }

  public playOldWomanSilence(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    // Barely audible, ghostly pale bell breath
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(midiToFreq(81), t);
    o.frequency.linearRampToValueAtTime(midiToFreq(80.8), t + 1.6);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.045, t + 0.15);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.7);
    o.connect(g);
    this.connectSfx(g, 0, true);
    o.start(t);
    o.stop(t + 1.75);
  }

  public playSuspicionCue(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const f = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(midiToFreq(57), t);
    o.frequency.linearRampToValueAtTime(midiToFreq(60), t + 0.28);
    f.type = 'lowpass';
    f.frequency.value = 620;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.13, t + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
    o.connect(f);
    f.connect(g);
    this.connectSfx(g, 0, true);
    o.start(t);
    o.stop(t + 0.46);
  }

  public playChaseWarning(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    // Tense dark medieval bowed swell + subtle chime — dramatic without harsh jump scare
    [45, 51, 57].forEach((m, idx) => {
      if (!this.ctx) return;
      const o = this.ctx.createOscillator();
      const f = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(midiToFreq(m), t);
      f.type = 'lowpass';
      f.frequency.setValueAtTime(240, t);
      f.frequency.linearRampToValueAtTime(880, t + 0.16);
      f.frequency.exponentialRampToValueAtTime(260, t + 0.9);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(idx === 0 ? 0.22 : 0.12, t + 0.07);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.95);
      o.connect(f);
      f.connect(g);
      this.connectSfx(g, 0, true);
      o.start(t);
      o.stop(t + 1.0);
    });
  }

  public playChaseEscape(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [69, 64, 62].forEach((m, i) => {
      if (!this.ctx) return;
      const st = t + i * 0.11;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(midiToFreq(m), st);
      g.gain.setValueAtTime(0.0001, st);
      g.gain.linearRampToValueAtTime(0.09, st + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 0.55);
      o.connect(g);
      this.connectSfx(g, 0, true);
      o.start(st);
      o.stop(st + 0.6);
    });
  }

  public playSashDeliver(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const notes = [50, 57, 62, 66, 69, 74];
    notes.forEach((m, i) => {
      if (!this.ctx) return;
      const st = t + i * 0.08;
      const o = this.ctx.createOscillator();
      const f = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      o.type = i < 2 ? 'sawtooth' : 'triangle';
      o.frequency.setValueAtTime(midiToFreq(m), st);
      f.type = 'lowpass';
      f.frequency.value = 1100;
      g.gain.setValueAtTime(0.0001, st);
      g.gain.linearRampToValueAtTime(i < 2 ? 0.16 : 0.18, st + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 1.8);
      o.connect(f);
      f.connect(g);
      this.connectSfx(g, 0, true);
      o.start(st);
      o.stop(st + 1.85);
    });
  }

  public playVictoryFanfare(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const chord = [
      [50, 0.0, 2.8, 0.16],
      [57, 0.0, 2.8, 0.14],
      [62, 0.18, 2.6, 0.16],
      [66, 0.36, 2.5, 0.15],
      [69, 0.54, 2.4, 0.16],
      [74, 0.72, 2.8, 0.19],
    ] as const;
    chord.forEach(([m, off, dur, vol]) => {
      if (!this.ctx) return;
      const o = this.ctx.createOscillator();
      const f = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(midiToFreq(m), t + off);
      f.type = 'lowpass';
      f.frequency.setValueAtTime(520, t + off);
      f.frequency.linearRampToValueAtTime(1400, t + off + 0.4);
      f.frequency.exponentialRampToValueAtTime(480, t + off + dur);
      g.gain.setValueAtTime(0.0001, t + off);
      g.gain.linearRampToValueAtTime(vol, t + off + 0.15);
      g.gain.exponentialRampToValueAtTime(0.0001, t + off + dur);
      o.connect(f);
      f.connect(g);
      this.connectSfx(g, 0, true);
      o.start(t + off);
      o.stop(t + off + dur + 0.08);
    });
  }

  /** Original weighty, dark, reverberant Souls-inspired "YOU DIED" impact sound */
  public playYouDied(): void {
    if (!this.ctx || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;

    // 1. Massive low sub-bass doom drop
    const sub = this.ctx.createOscillator();
    const subG = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(112, t);
    sub.frequency.exponentialRampToValueAtTime(31, t + 1.8);
    subG.gain.setValueAtTime(0.001, t);
    subG.gain.linearRampToValueAtTime(0.55, t + 0.045);
    subG.gain.exponentialRampToValueAtTime(0.0001, t + 3.4);
    sub.connect(subG);
    this.connectSfx(subG, 0, true);
    sub.start(t);
    sub.stop(t + 3.5);

    // 2. Dark bronze cathedral bell / gong partials (inharmonic original ratios)
    const base = 73.42; // D2
    const partials = [
      [1.0, 0.22, 3.6],
      [1.498, 0.15, 3.1], // fifth
      [2.11, 0.11, 2.7], // dark metallic
      [2.83, 0.08, 2.3],
      [3.56, 0.06, 1.9],
      [4.71, 0.04, 1.5],
    ];
    partials.forEach(([ratio, vol, dur]) => {
      if (!this.ctx) return;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = ratio < 2 ? 'sawtooth' : 'triangle';
      o.frequency.setValueAtTime(base * ratio, t);
      o.frequency.exponentialRampToValueAtTime(base * ratio * 0.96, t + dur);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(920, t);
      lp.frequency.exponentialRampToValueAtTime(180, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(lp);
      lp.connect(g);
      this.connectSfx(g, 0, true);
      o.start(t);
      o.stop(t + dur + 0.1);
    });

    // 3. Impact whoosh / metallic iron scrape decay
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(480, t);
    bp.frequency.exponentialRampToValueAtTime(110, t + 2.2);
    bp.Q.value = 1.4;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.001, t);
    ng.gain.linearRampToValueAtTime(0.32, t + 0.03);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
    src.connect(bp);
    bp.connect(ng);
    this.connectSfx(ng, 0, true);
    src.start(t, 0, 2.5);
  }

  public playUiHover(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(640, t);
    o.frequency.exponentialRampToValueAtTime(760, t + 0.035);
    g.gain.setValueAtTime(0.055, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
    o.connect(g);
    this.connectSfx(g);
    o.start(t);
    o.stop(t + 0.05);
  }

  public playUiClick(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(420, t);
    o.frequency.exponentialRampToValueAtTime(620, t + 0.06);
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    o.connect(g);
    this.connectSfx(g, 0, true);
    o.start(t);
    o.stop(t + 0.1);
  }

  public playPause(opening: boolean): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const seq = opening ? [62, 57] : [57, 62];
    seq.forEach((m, i) => {
      if (!this.ctx) return;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(midiToFreq(m), t + i * 0.05);
      g.gain.setValueAtTime(0.11, t + i * 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.05 + 0.14);
      o.connect(g);
      this.connectSfx(g, 0, true);
      o.start(t + i * 0.05);
      o.stop(t + i * 0.05 + 0.16);
    });
  }

  public dispose(): void {
    this.stopScheduler();
    try {
      if (this.ctx) this.ctx.onstatechange = null;
      this.ambientSource?.stop();
      void this.ctx?.close().catch(() => {});
    } catch {
      // ignore
    }
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.reverbNode = null;
    this.reverbSend = null;
    this.noiseBuffer = null;
    this.ambientSource = null;
    this.ambientGain = null;
    this.ambientFilter = null;
    this.unlocked = false;
    this.setStatus('locked');
  }
}

export const audio = new AudioManager();
