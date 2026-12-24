/**
 * Self-contained procedural Web Audio synthesizer for SpaceHunter.
 * Gothic pipe-organ/harpsichord ambiance + crisp sci-fi armor & beam SFX.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private suspended = false;

  // Jetpack loop nodes
  private jetGain: GainNode | null = null;
  private jetFilter: BiquadFilterNode | null = null;
  private jetActive = false;

  // Simple gothic arpeggio music timer
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private bgmRunning = false;
  private bossMode = false;

  unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.48;
      this.masterGain.connect(this.ctx.destination);
      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
      this.initJetpackLoop();
    }
    if (this.ctx.state === 'suspended' && !this.suspended) {
      this.ctx.resume().catch(() => {});
    }
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 1.5;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private initJetpackLoop(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 420;
    filter.Q.value = 1.4;

    const gain = this.ctx.createGain();
    gain.gain.value = 0;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start();

    this.jetFilter = filter;
    this.jetGain = gain;
  }

  isMuted(): boolean {
    return this.muted;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.48, this.ctx.currentTime, 0.03);
    }
    return this.muted;
  }

  setSuspended(paused: boolean): void {
    this.suspended = paused;
    if (paused) {
      this.setJetpackActive(false, false);
    }
    if (!this.ctx) return;
    if (paused) {
      this.ctx.suspend().catch(() => {});
    } else if (!this.muted) {
      this.ctx.resume().catch(() => {});
    }
  }

  setBossMode(active: boolean): void {
    this.bossMode = active;
  }

  startBgm(): void {
    if (this.bgmRunning) return;
    this.bgmRunning = true;
    // D-minor / Phrygian gothic harpsichord-organ arpeggio
    const normalNotes = [
      146.83, 220.0, 261.63, 293.66, 220.0, 261.63, 233.08, 220.0,
      130.81, 196.0, 233.08, 261.63, 196.0, 233.08, 220.0, 174.61,
    ];
    const bossNotes = [
      146.83, 155.56, 220.0, 293.66, 233.08, 220.0, 155.56, 146.83,
      110.0, 146.83, 220.0, 329.63, 293.66, 220.0, 174.61, 155.56,
    ];
    this.bgmTimer = window.setInterval(() => {
      if (!this.ctx || !this.masterGain || this.muted || this.suspended) return;
      if (this.ctx.state !== 'running') return;
      const seq = this.bossMode ? bossNotes : normalNotes;
      const freq = seq[this.bgmStep % seq.length];
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      osc.type = this.bgmStep % 4 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, t);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = this.bossMode ? 980 : 680;

      const gain = this.ctx.createGain();
      const peak = this.bgmStep % 4 === 0 ? 0.085 : 0.05;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(peak, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.26);

      // Deep gothic bass pedal on beat 0 / 8
      if (this.bgmStep % 8 === 0) {
        const bass = this.ctx.createOscillator();
        bass.type = 'sawtooth';
        bass.frequency.setValueAtTime(freq * 0.5, t);
        const bFilter = this.ctx.createBiquadFilter();
        bFilter.type = 'lowpass';
        bFilter.frequency.value = 260;
        const bGain = this.ctx.createGain();
        bGain.gain.setValueAtTime(0.0001, t);
        bGain.gain.linearRampToValueAtTime(0.09, t + 0.04);
        bGain.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
        bass.connect(bFilter);
        bFilter.connect(bGain);
        bGain.connect(this.masterGain);
        bass.start(t);
        bass.stop(t + 1.15);
      }

      this.bgmStep++;
    }, 190);
  }

  stopBgm(): void {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    this.bgmRunning = false;
  }

  setJetpackActive(active: boolean, enhanced: boolean): void {
    if (!this.ctx || !this.jetGain || !this.jetFilter) return;
    const t = this.ctx.currentTime;
    if (active) {
      this.jetFilter.frequency.setTargetAtTime(enhanced ? 680 : 420, t, 0.05);
      this.jetGain.gain.setTargetAtTime(enhanced ? 0.14 : 0.09, t, 0.05);
      this.jetActive = true;
    } else if (this.jetActive) {
      this.jetGain.gain.setTargetAtTime(0.0001, t, 0.06);
      this.jetActive = false;
    }
  }

  playNormalShot(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(860, t);
    osc.frequency.exponentialRampToValueAtTime(190, t + 0.095);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  playEnhancedShot(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(520, t);
    osc1.frequency.exponentialRampToValueAtTime(110, t + 0.14);

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'square';
    osc2.frequency.setValueAtTime(1040, t);
    osc2.frequency.exponentialRampToValueAtTime(280, t + 0.12);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2400, t);
    filter.frequency.exponentialRampToValueAtTime(600, t + 0.14);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    osc1.start(t);
    osc2.start(t);
    osc1.stop(t + 0.17);
    osc2.stop(t + 0.17);
  }

  playMeleeSlash(enhanced: boolean): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;

    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(enhanced ? 1800 : 1200, t);
    f.frequency.exponentialRampToValueAtTime(340, t + 0.16);
    f.Q.value = 1.6;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(enhanced ? 0.28 : 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);

    n.connect(f);
    f.connect(g);
    g.connect(this.masterGain);
    n.start(t);
    n.stop(t + 0.19);
  }

  playJump(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.11);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.13);
  }

  playHit(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(240, t);
    osc.frequency.exponentialRampToValueAtTime(90, t + 0.06);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.1, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.065);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.07);
  }

  playEnemyDeath(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(210, t);
    osc.frequency.exponentialRampToValueAtTime(48, t + 0.24);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.27);
  }

  playCandelabraBreak(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1040, t);
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.08);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  playPlayerHurt(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.linearRampToValueAtTime(65, t + 0.22);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.25);
  }

  playOrbCollect(count: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const base = count === 1 ? 523.25 : count === 2 ? 659.25 : 783.99;
    [base, base * 1.25, base * 1.5].forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + i * 0.055);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.18, t + i * 0.055);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.055 + 0.28);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t + i * 0.055);
      osc.stop(t + i * 0.055 + 0.3);
    });
  }

  playTransformFanfare(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const chord = [293.66, 369.99, 440.0, 587.33, 739.99];
    chord.forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t + i * 0.04);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(500, t);
      filter.frequency.exponentialRampToValueAtTime(3600, t + 0.25);
      filter.frequency.exponentialRampToValueAtTime(1100, t + 0.95);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t + i * 0.04);
      g.gain.linearRampToValueAtTime(0.13, t + i * 0.04 + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.05);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain);
      osc.start(t + i * 0.04);
      osc.stop(t + 1.08);
    });
  }

  playRevertToNormal(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const notes = [587.33, 440.0, 329.63, 220.0];
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + i * 0.055);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.85, t + i * 0.055 + 0.14);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t + i * 0.055);
      g.gain.linearRampToValueAtTime(0.14, t + i * 0.055 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.055 + 0.18);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t + i * 0.055);
      osc.stop(t + i * 0.055 + 0.2);
    });
  }

  playSuperBeamCharge(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(1480, t + 0.22);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.05, t);
    g.gain.linearRampToValueAtTime(0.28, t + 0.2);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.25);
  }

  playSuperBeamFire(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;

    // Sub-bass cannon roar
    const sub = this.ctx.createOscillator();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(110, t);
    sub.frequency.exponentialRampToValueAtTime(52, t + 0.95);
    const sf = this.ctx.createBiquadFilter();
    sf.type = 'lowpass';
    sf.frequency.value = 380;
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.32, t);
    sg.gain.setValueAtTime(0.28, t + 0.72);
    sg.gain.exponentialRampToValueAtTime(0.0001, t + 1.02);
    sub.connect(sf);
    sf.connect(sg);
    sg.connect(this.masterGain);
    sub.start(t);
    sub.stop(t + 1.05);

    // High crackling energy hiss
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const nf = this.ctx.createBiquadFilter();
    nf.type = 'bandpass';
    nf.frequency.setValueAtTime(1500, t);
    nf.frequency.exponentialRampToValueAtTime(700, t + 0.95);
    nf.Q.value = 0.8;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.26, t);
    ng.gain.setValueAtTime(0.22, t + 0.7);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.98);
    noise.connect(nf);
    nf.connect(ng);
    ng.connect(this.masterGain);
    noise.start(t);
    noise.stop(t + 1.0);
  }

  playBossRoar(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(125, t);
    osc.frequency.exponentialRampToValueAtTime(55, t + 0.7);
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 420;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.28, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.78);
    osc.connect(f);
    f.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.8);
  }

  playStageClear(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const notes = [293.66, 369.99, 440.0, 587.33, 880.0];
    notes.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t + idx * 0.11);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.2, t + idx * 0.11);
      g.gain.exponentialRampToValueAtTime(0.0001, t + idx * 0.11 + 0.65);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t + idx * 0.11);
      osc.stop(t + idx * 0.11 + 0.7);
    });
  }
}
