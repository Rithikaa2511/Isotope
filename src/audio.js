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
