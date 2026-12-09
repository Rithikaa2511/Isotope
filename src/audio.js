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
