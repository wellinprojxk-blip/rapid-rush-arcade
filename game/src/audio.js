// Tiny WebAudio synth: no files, every sound built from oscillators and noise.
// Starts on the first click or key, per browser autoplay rules.
export class Sfx {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.riverGain = null;
    this.riverFilter = null;
    this.muted = false;
  }

  start() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      this.buildRiver();
    } catch {
      this.ctx = null;
    }
  }

  buildRiver() {
    const ctx = this.ctx;
    if (!ctx) return;
    const seconds = 2;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      // Brown-ish noise reads as rushing water rather than hiss.
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 520;
    filter.Q.value = 0.7;
    const gain = ctx.createGain();
    gain.gain.value = 0.0;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start();
    this.riverGain = gain;
    this.riverFilter = filter;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.5, this.ctx.currentTime, 0.05);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  // The river roar follows the current speed while playing.
  river(speed, playing) {
    if (!this.ctx || !this.riverGain || !this.riverFilter) return;
    const t = this.ctx.currentTime;
    const level = playing ? 0.05 + Math.min(1, speed / 360) * 0.1 : 0.02;
    this.riverGain.gain.setTargetAtTime(level, t, 0.25);
    this.riverFilter.frequency.setTargetAtTime(380 + Math.min(1, speed / 360) * 420, t, 0.3);
  }

  tone(freq, dur, type = 'sine', gain = 0.25, slide = 0, delay = 0) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  noise(dur, gain = 0.3, freq = 900) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const length = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      const k = 1 - i / length;
      data[i] = (Math.random() * 2 - 1) * k;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(t);
  }

  pickup() {
    this.tone(660, 0.09, 'square', 0.13);
    this.tone(990, 0.12, 'square', 0.1, 0, 0.07);
  }

  fish() {
    this.tone(880, 0.08, 'triangle', 0.18);
    this.tone(1320, 0.1, 'triangle', 0.16, 0, 0.08);
    this.tone(1760, 0.14, 'triangle', 0.13, 0, 0.16);
  }

  power() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((n, i) => this.tone(n, 0.14, 'sawtooth', 0.1, 0, i * 0.06));
  }

  shieldPop() {
    this.tone(300, 0.16, 'sine', 0.2, 900);
    this.noise(0.12, 0.16, 2400);
  }

  hit() {
    this.noise(0.32, 0.5, 430);
    this.tone(90, 0.3, 'sine', 0.28, -40);
  }

  air() {
    this.noise(0.18, 0.24, 1700);
    this.tone(420, 0.18, 'sine', 0.12, 300);
  }

  near() {
    this.tone(1180, 0.05, 'triangle', 0.09);
  }

  // A paddle slap against the water: short, wet, and directional enough to feel.
  push() {
    this.noise(0.14, 0.2, 1500);
    this.tone(240, 0.12, 'sine', 0.12, 180);
  }

  rapidClear() {
    const notes = [392, 523, 659, 784, 1046];
    notes.forEach((n, i) => this.tone(n, 0.16, 'square', 0.09, 0, i * 0.055));
  }

  gameOver() {
    const notes = [392, 330, 262, 196];
    notes.forEach((n, i) => this.tone(n, 0.34, 'triangle', 0.16, 0, i * 0.16));
  }

  start() {
    this.tone(196, 0.12, 'square', 0.12);
    this.tone(392, 0.2, 'square', 0.1, 120, 0.1);
  }
}
