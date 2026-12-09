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
    this._drawContainmentRings(ctx, cx, cy, game);

    // 3. Jolt Telegraphs (before rigs so reticles layer cleanly)
    this._drawJoltTelegraphs(ctx, cx, cy, game);

    // 4. Combo Resonance Waves & Lightning Arcs
    this._drawResonanceEffects(ctx, game);

    // 5. Gyroscope Rigs
    for (let i = 0; i < game.rigs.length; i++) {
      this._drawRig(ctx, game.rigs[i], i === game.selectedRigIndex, i === game.hoveredRigIndex, game);
    }

    // 6. Particles & Floating Callouts
    this._drawParticlesAndText(ctx, game);

    ctx.restore();

    // 7. Magnified Gimbal Precession Scope
    if (this.scopeCtx) {
      this._drawScope(this.scopeCtx, game.getActiveRig(), game);
    }
  }

  _drawBackground(ctx, w, h, cx, cy, radius, game) {
    const bgGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.max(w, h) * 0.72);
    bgGrad.addColorStop(0, game.combo >= 4 ? '#0c1b2b' : '#0a121f');
    bgGrad.addColorStop(0.55, '#070b12');
    bgGrad.addColorStop(1, '#04060a');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Polar calibration radial lines
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.05)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 32, cy + Math.sin(a) * 32);
      ctx.lineTo(cx + Math.cos(a) * (radius * 1.15), cy + Math.sin(a) * (radius * 1.15));
      ctx.stroke();
    }
    ctx.restore();

    // Central Cyclotron Reactor Core
    const corePulse = 0.85 + Math.sin(game.time * 4.2) * 0.15;
    const coreRadius = radius * 0.14 * corePulse;
    const coreColor = game.combo >= 5 ? '34, 211, 238' : game.combo >= 3 ? '56, 189, 248' : '14, 165, 233';

    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, coreRadius * 2.5);
    glow.addColorStop(0, `rgba(${coreColor}, 0.55)`);
    glow.addColorStop(0.5, `rgba(${coreColor}, 0.14)`);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, coreRadius * 2.5, 0, TAU);
