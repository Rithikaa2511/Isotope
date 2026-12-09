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
