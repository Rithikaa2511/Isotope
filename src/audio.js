class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.humGain = null;
    this.humOsc = null;
    this.lastPrecessTone = 0;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();
    this._setupHum();
  }

  _setupHum() {
    if (!this.ctx || this.humOsc) return;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc1.type = 'sawtooth';
    osc1.frequency.value = 55;
    osc2.type = 'sine';
    osc2.frequency.value = 110.5;

    filter.type = 'lowpass';
    filter.frequency.value = 180;

    gain.gain.value = this.muted ? 0 : 0.025;

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    osc1.start();
    osc2.start();

    this.humOsc = osc1;
    this.humGain = gain;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.humGain && this.ctx) {
      this.humGain.gain.setTargetAtTime(muted ? 0 : 0.025, this.ctx.currentTime, 0.08);
    }
  }

  setActive(active) {
    if (!this.humGain || !this.ctx) return;
    const target = !this.muted && active ? 0.028 : 0.0;
    this.humGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.15);
  }

  playPrecessStep(progress) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastPrecessTone < 0.075) return;
    this.lastPrecessTone = now;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240 + progress * 420, now);

    gain.gain.setValueAtTime(0.035, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  playStabilize(combo = 1, isParry = false) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    // Pentatonic frequencies ascending with combo
    const scale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const idx = Math.min(scale.length - 1, Math.max(0, combo - 1));
    const root = scale[idx];

    const freqs = isParry ? [root, root * 1.25, root * 1.5, root * 2] : [root, root * 1.5];
    freqs.forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.025);

      gain.gain.setValueAtTime(isParry ? 0.09 : 0.075, now + i * 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.025 + (isParry ? 0.35 : 0.22));

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + i * 0.025);
      osc.stop(now + i * 0.025 + 0.38);
    });
  }

  playTelegraph() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(720, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.14);

    gain.gain.setValueAtTime(0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  playJoltImpact(severity = 1) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(125 * severity, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.26);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340;

    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  playSealLost() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    [220, 165, 110].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now + i * 0.09);

      gain.gain.setValueAtTime(0.11, now + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.25);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.27);
    });
  }
}

export const sound = new SoundEngine();
