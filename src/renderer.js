import { TAU, clamp, sampleGimbalRing3D } from './math.js';

export class IsotopeRenderer {
  constructor(canvas, scopeCanvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.scopeCanvas = scopeCanvas;
    this.scopeCtx = scopeCanvas ? scopeCanvas.getContext('2d') : null;
    this.dpr = window.devicePixelRatio || 1;
  }

  resize(game) {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.canvas.width = Math.floor(w * this.dpr);
    this.canvas.height = Math.floor(h * this.dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;

    // Center cyclotron cleanly between top HUD and bottom side panels
    const usableH = h - 76;
    const radius = Math.min(w * 0.36, usableH * 0.43, 300);
    game.viewport = {
      w,
      h,
      cx: w * 0.5,
      cy: 64 + usableH * 0.5,
      radius: Math.max(150, radius),
    };

    if (this.scopeCanvas) {
      const sSize = 124;
      this.scopeCanvas.width = Math.floor(sSize * this.dpr);
      this.scopeCanvas.height = Math.floor(sSize * this.dpr);
    }
  }

  render(game) {
    const ctx = this.ctx;
    const { w, h, cx, cy, radius } = game.viewport;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Apply subtle screen shake on impacts
    if (game.screenShake > 0.2) {
      const sx = (Math.random() - 0.5) * game.screenShake;
      const sy = (Math.random() - 0.5) * game.screenShake;
      ctx.translate(sx, sy);
    }

    // 1. Background vacuum chamber
    this._drawBackground(ctx, w, h, cx, cy, radius, game);

    // 2. Cyclotron Containment Rings & Beam Particles
