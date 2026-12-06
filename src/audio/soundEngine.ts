import { SwordId } from '../types/game';

/**
 * Cinema-grade procedural Web Audio API engine:
 * - Master Bus: Soft-clip Saturator -> DynamicsCompressor -> Stereo Procedural Reverb
 * - Formant-synthesized comical character voice reactions (aim, beg, tease relief, smug taunt, launch scream, ragdoll poke!)
 * - 3-Stage Evolving Party BGM (Stage 1: Groovy -> Stage 2: Arcade Riff -> Stage 3: High-BPM Danger Finale)
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterIn: GainNode | null = null;
  private reverbSend: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private brownNoiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private tension = 0;
  private bgmRunning = false;
  private nextBeatTime = 0;
  private beatStep = 0;
  private bgmTimer: number | null = null;
  private lastCreakAt = 0;
  private lastBegVoiceAt = 0;

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.initAudioGraph(this.ctx);
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private initAudioGraph(ctx: AudioContext): void {
    const masterIn = ctx.createGain();
    masterIn.gain.value = 0.88;

    const shaper = ctx.createWaveShaper();
    shaper.curve = this.makeSaturationCurve(1.55);
    shaper.oversample = '2x';

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 18;
    compressor.ratio.value = 6;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.16;

    const convolver = ctx.createConvolver();
    convolver.buffer = this.createReverbImpulse(ctx, 1.15, 2.8);

    const reverbFilter = ctx.createBiquadFilter();
    reverbFilter.type = 'lowpass';
    reverbFilter.frequency.value = 3400;

    const reverbSend = ctx.createGain();
    reverbSend.gain.value = 0.32;

    const reverbWet = ctx.createGain();
    reverbWet.gain.value = 0.52;

    masterIn.connect(shaper);
    shaper.connect(compressor);

    reverbSend.connect(convolver);
    convolver.connect(reverbFilter);
    reverbFilter.connect(reverbWet);
    reverbWet.connect(compressor);

    compressor.connect(ctx.destination);

    this.masterIn = masterIn;
    this.reverbSend = reverbSend;
    this.noiseBuffer = this.createNoiseBuffer(ctx, 2.0, false);
    this.brownNoiseBuffer = this.createNoiseBuffer(ctx, 2.0, true);
  }

  private makeSaturationCurve(drive: number): Float32Array<ArrayBuffer> {
    const samples = 1024;
    const curve = new Float32Array(new ArrayBuffer(samples * 4));
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      curve[i] = Math.tanh(x * drive);
    }
    return curve;
  }

  private createReverbImpulse(ctx: AudioContext, durationSec: number, decay: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        data[i] = (Math.random() * 2 - 1) * env;
      }
    }
    return buffer;
  }

  private createNoiseBuffer(ctx: AudioContext, durationSec: number, brown: boolean): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      if (brown) {
        last = (last + 0.05 * white) / 1.05;
        data[i] = Math.max(-1, Math.min(1, last * 3.8));
      } else {
        data[i] = white;
      }
    }
    return buffer;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.stopTensionLoop();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public vibrate(pattern: number | number[]): void {
    if (this.muted) return;
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore on unsupported browsers
      }
    }
  }

  public setTension(value: number): void {
    this.tension = Math.max(0, Math.min(1, value));
  }

  // ---- 3-Stage Evolving Dynamic Party BGM ----

  public startTensionLoop(): void {
    if (this.muted) return;
    this.unlock();
    if (this.bgmRunning) return;
    this.bgmRunning = true;
    this.beatStep = 0;
    this.nextBeatTime = this.ctx ? this.ctx.currentTime + 0.08 : 0;

    const tick = () => {
      if (!this.bgmRunning || !this.ctx || this.muted) return;
      const now = this.ctx.currentTime;
      // Smoothly accelerates from groovy 104 BPM -> intense 168 BPM!
      const bpm = 104 + this.tension * 64;
      const sixteenthDur = 60 / bpm / 4;

      while (this.nextBeatTime < now + 0.14) {
        this.scheduleBgmStep(this.nextBeatTime, this.beatStep);
        this.nextBeatTime += sixteenthDur;
        this.beatStep = (this.beatStep + 1) % 16;
      }
      this.bgmTimer = window.setTimeout(tick, 38);
    };
    tick();
  }

  public stopTensionLoop(): void {
    this.bgmRunning = false;
    if (this.bgmTimer !== null) {
      clearTimeout(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private scheduleBgmStep(time: number, step: number): void {
    if (!this.ctx || !this.masterIn) return;
    const t = this.tension;
    const stage = t < 0.35 ? 1 : t < 0.68 ? 2 : 3;

    // 1. Kick / Taiko Heartbeat foundation (every beat in stage 1-2, driving pulse in stage 3)
    if (step % 4 === 0 || (stage === 3 && (step === 2 || step === 14))) {
      const accent = step % 4 === 0 ? 1 : 0.68;
      this.playSubDrop(time, 88 + t * 18, 34, 0.16, (0.12 + t * 0.09) * accent, 0.22);
    }

    // 2. Groovy Funky Bassline (A minor / Dorian party groove!)
    const bassPattern: (number | null)[] = [
      110, null, null, 110, null, null, 130.81, null,
      146.83, null, null, 130.81, null, 98.0, null, 103.83,
    ];
    const bassNote = bassPattern[step];
    if (bassNote) {
      const oct = stage === 3 ? 0.5 : 1; // Drop octave for heavier finale bass!
      this.playFilteredTone(
        time,
        bassNote * oct,
        bassNote * oct * 0.995,
        0.14,
        'sawtooth',
        260 + t * 440,
        0.075 + t * 0.04,
        0.18
      );
    }

    // 3. Crisp Percussion (Stage 1: offbeat shaker; Stage 2+: punchy snare/clap; Stage 3: rapid hats!)
    if (step === 4 || step === 12) {
      this.playFilteredNoise(time, 0.065, 'bandpass', 1850, 1.4, stage >= 2 ? 0.085 : 0.045, false, 0.32);
    }
    if ((stage >= 2 && step % 2 === 1) || (stage === 3 && step % 2 === 0)) {
      this.playFilteredNoise(time, 0.025, 'highpass', 5800, 1.2, 0.03 + t * 0.025, false, 0.12);
    }

    // 4. Playful Arcade Marimba/Synth Melody Riff (kicks in Stage 2 & intensifies in Stage 3!)
    if (stage >= 2) {
      const riff2: (number | null)[] = [
        440, null, 523.25, null, null, 587.33, 523.25, null,
        659.25, null, 587.33, null, 523.25, null, 392.0, null,
      ];
      const riff3: (number | null)[] = [
        440, 523.25, 659.25, 523.25, 587.33, 659.25, 783.99, 659.25,
        880, 783.99, 659.25, 587.33, 659.25, 523.25, 493.88, 523.25,
      ];
      const melNote = stage === 3 ? riff3[step] : riff2[step];
      if (melNote) {
        this.playFilteredTone(
          time,
          melNote,
          melNote,
          stage === 3 ? 0.095 : 0.13,
          stage === 3 ? 'sawtooth' : 'triangle',
          stage === 3 ? 2400 : 1900,
          stage === 3 ? 0.055 : 0.048,
          0.35
        );
      }
    }
  }

  // ---- Formant-Synthesized Comical Character Voices ----

  private playFormantVoice(
    startTime: number,
    startPitch: number,
    midPitch: number,
    endPitch: number,
    duration: number,
    f1Hz: number,
    f2Hz: number,
    volume: number,
    vibratoRate = 0,
    vibratoDepth = 0
  ): void {
    if (!this.ctx || !this.masterIn) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(startPitch, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, midPitch), startTime + duration * 0.45);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endPitch), startTime + duration);

    if (vibratoRate > 0 && vibratoDepth > 0) {
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.frequency.setValueAtTime(vibratoRate, startTime);
      lfoGain.gain.setValueAtTime(vibratoDepth, startTime);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      lfo.start(startTime);
      lfo.stop(startTime + duration + 0.02);
    }

    const f1 = this.ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.setValueAtTime(f1Hz, startTime);
    f1.Q.value = 5.2;

    const f2 = this.ctx.createBiquadFilter();
    f2.type = 'bandpass';
    f2.frequency.setValueAtTime(f2Hz, startTime);
    f2.Q.value = 6.5;

    const sumGain = this.ctx.createGain();
    sumGain.gain.setValueAtTime(0.0001, startTime);
    sumGain.gain.linearRampToValueAtTime(volume, startTime + Math.min(0.025, duration * 0.2));
    sumGain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(f1);
    osc.connect(f2);
    f1.connect(sumGain);
    f2.connect(sumGain);
    this.connectOut(sumGain, 0.36);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.03);
  }

  public playVoiceAim(): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    // Cute inquisitive "Hmm?!" upward grunt
    this.playFormantVoice(now + 0.02, 235, 290, 410, 0.12, 540, 1450, 0.24);
  }

  public playVoiceBeg(progress: number): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const nowMs = performance.now();
    if (nowMs - this.lastBegVoiceAt < 250) return;
    this.lastBegVoiceAt = nowMs;

    const now = this.ctx.currentTime;
    // Rapid trembling "uwawa!" vocal whimper rising in pitch with lever push!
    const base = 270 + progress * 220;
    this.playFormantVoice(now, base, base * 1.16, base * 0.94, 0.16, 680, 1720, 0.2 + progress * 0.08, 22, 28);
  }

  public playVoiceRelieved(): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    // Comical exhaling "Hooo~..." sigh when teased!
    this.playFilteredNoise(now, 0.34, 'bandpass', 1200, 2.0, 0.16, false, 0.45);
    this.playFormantVoice(now, 360, 250, 175, 0.34, 420, 960, 0.24);
  }

  public playVoiceSmug(): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    // Cheeky 2-beat "He-heh!" smug taunt!
    this.playFormantVoice(now + 0.08, 310, 410, 360, 0.09, 640, 1850, 0.22);
    this.playFormantVoice(now + 0.19, 370, 520, 460, 0.12, 700, 2050, 0.25);
  }

  public playVoiceScream(): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    // Hilarious cartoon launch scream "GYAAAAAH!!"
    this.playFormantVoice(now + 0.05, 340, 760, 410, 0.85, 820, 2100, 0.36, 16, 48);
  }

  public playRagdollPoke(): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.playSubDrop(now, 190, 62, 0.12, 0.34, 0.3);
    const base = 280 + Math.random() * 160;
    this.playFormantVoice(now, base, base * 1.4, base * 0.9, 0.14, 660, 1780, 0.24);
    this.vibrate(18);
  }

  // ---- Core Impact & Game SFX ----

  public playAimClick(): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.playSubDrop(now, 180, 68, 0.075, 0.26, 0.15);
    this.playFilteredNoise(now, 0.03, 'bandpass', 2400, 3.5, 0.18, false, 0.15);
    this.playMetallicRing(now, 880, 0.06, 0.06, 0.2);
    this.vibrate(14);
  }

  public playPushCreak(progress: number): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const nowMs = performance.now();
    const interval = Math.max(55, 140 - progress * 85);
    if (nowMs - this.lastCreakAt < interval) return;
    this.lastCreakAt = nowMs;

    const now = this.ctx.currentTime;
    const resonantFreq = 190 + progress * 260;
    this.playFilteredNoise(now, 0.065, 'bandpass', resonantFreq, 5.5, 0.16 + progress * 0.14, true, 0.22);
    this.playSubDrop(now, 120 + progress * 45, 58, 0.055, 0.14 + progress * 0.1, 0.1);
    if (progress > 0.28) {
      this.playVoiceBeg(progress);
    }
    if (progress > 0.35) {
      this.vibrate(Math.round(9 + progress * 14));
    }
  }

  public playSwordStab(swordId: SwordId, combo: number): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const comboStep = Math.min(combo, 10);

    // Weighty hardwood impact foundation
    this.playSubDrop(now, 145, 36, 0.24, 0.44, 0.3);
    this.playFilteredNoise(now, 0.11, 'lowpass', 720, 1.2, 0.32, true, 0.25);

    switch (swordId) {
      case 'pirate': {
        this.playFilteredNoise(now, 0.09, 'bandpass', 3200, 1.8, 0.26, false, 0.4);
        this.playMetallicRing(now, 640 + comboStep * 28, 0.32, 0.17, 0.55);
        this.playMetallicRing(now + 0.015, 1120 + comboStep * 35, 0.24, 0.1, 0.5);
        break;
      }
      case 'laser': {
        this.playFilteredTone(now, 96, 62, 0.32, 'sawtooth', 520, 0.26, 0.4);
        this.playFilteredTone(now, 98.5, 64, 0.32, 'sawtooth', 460, 0.22, 0.4);
        this.playFilteredTone(now, 1320 + comboStep * 45, 340, 0.18, 'sawtooth', 2600, 0.14, 0.45);
        this.playFilteredNoise(now, 0.12, 'bandpass', 4200, 2.2, 0.22, false, 0.35);
        break;
      }
      case 'leek': {
        this.playFilteredNoise(now, 0.085, 'bandpass', 1450, 2.4, 0.34, false, 0.3);
        this.playSubDrop(now, 310, 115, 0.15, 0.34, 0.35);
        this.playFilteredTone(now + 0.02, 460, 230, 0.12, 'triangle', 950, 0.2, 0.3);
        break;
      }
      case 'hammer': {
        this.playSubDrop(now, 165, 34, 0.28, 0.55, 0.38);
        this.playFilteredTone(now + 0.015, 420, 1180 + comboStep * 35, 0.12, 'triangle', 2200, 0.22, 0.45);
        this.playFilteredTone(now + 0.11, 1180 + comboStep * 35, 520, 0.18, 'triangle', 1600, 0.18, 0.45);
        break;
      }
      case 'banana': {
        this.playFilteredNoise(now, 0.07, 'bandpass', 1100, 1.5, 0.28, false, 0.25);
        this.playFilteredTone(now, 155, 460 + comboStep * 25, 0.14, 'triangle', 1200, 0.28, 0.38);
        this.playFilteredTone(now + 0.12, 460 + comboStep * 25, 195, 0.16, 'triangle', 950, 0.22, 0.38);
        break;
      }
      case 'holy': {
        this.playSubDrop(now, 125, 30, 0.36, 0.52, 0.45);
        this.playMetallicRing(now, 523.25, 0.55, 0.16, 0.8);
        [261.63, 392.0, 523.25, 659.25, 783.99].forEach((f, idx) => {
          this.playFilteredTone(now + idx * 0.022, f, f * 1.003, 0.52, 'triangle', 2200, 0.1, 0.85);
        });
        break;
      }
    }

    // Dopamine reward cascade: ascending pentatonic shimmer + cheeky smug voice!
    const pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98];
    const baseIdx = Math.min(pentatonic.length - 3, Math.max(0, comboStep - 1));
    const rootNote = pentatonic[baseIdx];
    const fifthNote = pentatonic[Math.min(pentatonic.length - 1, baseIdx + 2)];
    const octaveNote = rootNote * 2;

    this.playFilteredTone(now + 0.045, rootNote, rootNote * 1.004, 0.28, 'triangle', 3200, 0.16, 0.65);
    this.playMetallicRing(now + 0.055, fifthNote, 0.24, 0.085, 0.72);

    if (combo >= 2) {
      const notes =
        combo >= 5 ? [rootNote, fifthNote, octaveNote, fifthNote * 2] : [rootNote, fifthNote, octaveNote];
      notes.forEach((freq, i) => {
        const t = now + 0.06 + i * 0.036;
        this.playFilteredTone(t, freq, freq, 0.22, 'sine', 4500, 0.12, 0.8);
        this.playMetallicRing(t, freq * 1.5, 0.16, 0.045, 0.75);
      });
    }

    this.playVoiceSmug();
    this.vibrate(combo >= 3 ? [36, 18, 28, 16, 20] : [32, 20, 18]);
  }

  public playFeintWobble(): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.playSubDrop(now, 95, 42, 0.48, 0.42, 0.4);
    this.playFilteredNoise(now, 0.46, 'bandpass', 620, 3.0, 0.24, true, 0.4);
    this.playFormantVoice(now, 320, 560, 440, 0.42, 740, 1950, 0.26, 26, 36);
    for (let i = 0; i < 6; i++) {
      const t = now + i * 0.072;
      this.playMetallicRing(t, 290 + i * 58, 0.09, 0.12, 0.35);
    }
    this.vibrate([38, 28, 42, 28, 52]);
  }

  public playFeintRelief(): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.playFilteredNoise(now, 0.26, 'bandpass', 1350, 1.4, 0.2, false, 0.45);
    this.playSubDrop(now, 150, 75, 0.22, 0.24, 0.35);
    [293.66, 369.99, 440.0].forEach((f, idx) => {
      this.playFilteredTone(now + 0.1 + idx * 0.025, f, f, 0.35, 'triangle', 1500, 0.11, 0.6);
    });
    this.vibrate(22);
  }

  public playStartConfirm(): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.playSubDrop(now, 150, 48, 0.22, 0.34, 0.35);
    [261.63, 329.63, 392.0, 523.25].forEach((f, i) => {
      this.playFilteredTone(now + i * 0.04, f, f, 0.26, 'sawtooth', 1450, 0.09, 0.55);
    });
    this.vibrate([22, 24, 30]);
  }

  public playExplosion(): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    this.playSubDrop(now, 150, 22, 1.05, 0.78, 0.7);
    this.playSubDrop(now + 0.03, 95, 20, 1.25, 0.62, 0.8);
    this.playSweepNoise(now, 1.25, 2200, 160, 0.68, true, 0.85);

    for (let i = 0; i < 7; i++) {
      const t = now + 0.02 + i * 0.048;
      this.playFilteredNoise(t, 0.075, 'bandpass', 900 + i * 320, 2.2, 0.28, false, 0.55);
    }

    this.playMetallicRing(now + 0.04, 420, 0.55, 0.16, 0.75);
    this.playMetallicRing(now + 0.11, 690, 0.45, 0.12, 0.7);

    [73.42, 110.0, 146.83].forEach((f) => {
      this.playFilteredTone(now + 0.02, f, f * 0.94, 0.75, 'sawtooth', 920, 0.14, 0.8);
    });

    // Launch cartoon scream right over the blast!
    this.playVoiceScream();
    this.vibrate([100, 35, 150, 35, 200]);
  }

  public playCameraSplat(): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.playSubDrop(now, 190, 40, 0.24, 0.48, 0.4);
    this.playFilteredNoise(now, 0.16, 'highpass', 2400, 1.2, 0.34, false, 0.65);
    [1680, 2340, 3120, 1950, 2780].forEach((freq, i) => {
      this.playMetallicRing(now + i * 0.018, freq, 0.14, 0.08, 0.7);
    });
    this.vibrate([75, 25, 50]);
  }

  public playDebrisBounce(intensity: number): void {
    if (this.muted || intensity < 0.25) return;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const vol = Math.min(0.22, intensity * 0.11);
    this.playSubDrop(now, 140 + Math.random() * 65, 52, 0.08, vol, 0.35);
    this.playFilteredNoise(now, 0.045, 'bandpass', 780 + Math.random() * 480, 2.8, vol * 0.85, true, 0.3);
  }

  // ---- Layered DSP Primitives ----

  private connectOut(node: AudioNode, reverbAmount: number): void {
    if (!this.masterIn) return;
    node.connect(this.masterIn);
    if (this.reverbSend && reverbAmount > 0) {
      const send = this.ctx!.createGain();
      send.gain.value = reverbAmount;
      node.connect(send);
      send.connect(this.reverbSend);
    }
  }

  private playSubDrop(
    startTime: number,
    startHz: number,
    endHz: number,
    duration: number,
    volume: number,
    reverbAmount: number
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(Math.max(20, startHz), startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(18, endHz), startTime + duration);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    this.connectOut(gain, reverbAmount);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private playFilteredTone(
    startTime: number,
    startHz: number,
    endHz: number,
    duration: number,
    type: OscillatorType,
    cutoffHz: number,
    volume: number,
    reverbAmount: number
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, startHz), startTime);
    if (endHz !== startHz) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endHz), startTime + duration);
    }

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoffHz, startTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(120, cutoffHz * 0.35), startTime + duration);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(filter);
    filter.connect(gain);
    this.connectOut(gain, reverbAmount);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private playMetallicRing(
    startTime: number,
    baseHz: number,
    duration: number,
    volume: number,
    reverbAmount: number
  ): void {
    if (!this.ctx) return;
    const partials = [
      { ratio: 1.0, amp: 1.0, dur: 1.0 },
      { ratio: 2.756, amp: 0.55, dur: 0.7 },
      { ratio: 4.07, amp: 0.32, dur: 0.45 },
    ];
    partials.forEach((p) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(Math.min(12000, baseHz * p.ratio), startTime);
      const d = duration * p.dur;
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(volume * p.amp, startTime + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + d);
      osc.connect(gain);
      this.connectOut(gain, reverbAmount);
      osc.start(startTime);
      osc.stop(startTime + d + 0.02);
    });
  }

  private playFilteredNoise(
    startTime: number,
    duration: number,
    filterType: BiquadFilterType,
    freqHz: number,
    q: number,
    volume: number,
    useBrown: boolean,
    reverbAmount: number
  ): void {
    if (!this.ctx) return;
    const buf = useBrown ? this.brownNoiseBuffer : this.noiseBuffer;
    if (!buf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freqHz, startTime);
    filter.Q.value = q;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    this.connectOut(gain, reverbAmount);

    const maxOffset = Math.max(0, buf.duration - duration - 0.05);
    src.start(startTime, Math.random() * maxOffset, duration + 0.02);
  }

  private playSweepNoise(
    startTime: number,
    duration: number,
    startHz: number,
    endHz: number,
    volume: number,
    useBrown: boolean,
    reverbAmount: number
  ): void {
    if (!this.ctx) return;
    const buf = useBrown ? this.brownNoiseBuffer : this.noiseBuffer;
    if (!buf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(startHz, startTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, endHz), startTime + duration);
    filter.Q.value = 1.4;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    this.connectOut(gain, reverbAmount);

    src.start(startTime, 0, duration + 0.02);
  }
}

export const soundEngine = new SoundEngine();
