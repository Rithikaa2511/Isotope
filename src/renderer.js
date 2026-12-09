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
    ctx.fill();

    // Core inner ring
    ctx.strokeStyle = `rgba(${coreColor}, 0.65)`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.13, 0, TAU);
    ctx.stroke();

    // Combo core label
    ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(game.combo >= 4 ? `OVERDRIVE x${game.combo}` : `CORE // S0${game.sector}`, cx, cy);
  }

  _drawContainmentRings(ctx, cx, cy, game) {
    const activeRings = new Set(game.rigs.map((r) => r.ring));

    for (let ring = 0; ring < 3; ring++) {
      const r = game.getRingRadius(ring);
      const isActive = activeRings.has(ring);

      // Base ring track
      ctx.save();
      ctx.strokeStyle = isActive
        ? game.combo >= 4
          ? 'rgba(34, 211, 238, 0.36)'
          : 'rgba(56, 189, 248, 0.22)'
        : 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = isActive ? 2.2 : 1;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, TAU);
      ctx.stroke();

      // Rotating segmented field arc
      if (isActive) {
        ctx.strokeStyle = game.combo >= 4 ? 'rgba(34, 211, 238, 0.45)' : 'rgba(56, 189, 248, 0.24)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([16, 22]);
        ctx.lineDashOffset = -game.ringRotations[ring] * r;
        ctx.beginPath();
        ctx.arc(cx, cy, r - 6, 0, TAU);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy, r + 6, 0, TAU);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    }

    // Cyclotron magnetic beam particles
    for (const bp of game.beamParticles) {
      if (!activeRings.has(bp.ring)) continue;
      const r = game.getRingRadius(bp.ring);
      const x = cx + Math.cos(bp.angle) * r;
      const y = cy + Math.sin(bp.angle) * r;
      ctx.fillStyle = game.combo >= 4 ? 'rgba(34, 211, 238, 0.78)' : 'rgba(125, 211, 252, 0.5)';
      ctx.beginPath();
      ctx.arc(x, y, bp.size, 0, TAU);
      ctx.fill();
    }
  }

  _drawJoltTelegraphs(ctx, cx, cy, game) {
    for (const jolt of game.jolts) {
      const progress = clamp(1 - jolt.timeLeft / jolt.totalTime, 0, 1);

      if (!jolt.resolved && jolt.type === 'RING_SHOCKWAVE') {
        const ringR = game.getRingRadius(jolt.ring);
        const waveR = ringR * (1.28 - progress * 0.28);
        ctx.save();
        ctx.strokeStyle = `rgba(245, 158, 11, ${0.25 + progress * 0.55})`;
        ctx.lineWidth = 2.5;
        ctx.setLineDash([10, 8]);
        ctx.beginPath();
        ctx.arc(cx, cy, waveR, 0, TAU);
        ctx.stroke();
        ctx.restore();
      }

      for (const rigId of jolt.targetRigIds) {
        const rig = game.rigs.find((r) => r.id === rigId);
        if (!rig) continue;
        const pos = game.getRigScreenPos(rig);

        if (!jolt.resolved) {
          const isParryReady = jolt.timeLeft <= 0.75;
          const color = isParryReady ? '34, 211, 238' : '245, 158, 11';
          const retR = 54 - progress * 14;

          ctx.save();
          ctx.strokeStyle = `rgba(${color}, ${0.4 + progress * 0.55})`;
          ctx.lineWidth = isParryReady ? 2.4 : 1.8;
          ctx.beginPath();
          ctx.arc(pos.x, pos.y, retR, -Math.PI / 2, -Math.PI / 2 + progress * TAU);
          ctx.stroke();

          // Incoming jolt direction arrow
          const ax = pos.x + Math.cos(jolt.angle + Math.PI) * (retR + 14);
          const ay = pos.y + Math.sin(jolt.angle + Math.PI) * (retR + 14);
          ctx.fillStyle = `rgba(${color}, 0.9)`;
          ctx.beginPath();
          ctx.arc(ax, ay, 3.5, 0, TAU);
          ctx.fill();
          ctx.restore();
        }
      }
    }
  }

  _drawResonanceEffects(ctx, game) {
    for (const w of game.resonanceWaves) {
      ctx.save();
      ctx.strokeStyle = w.color;
      ctx.globalAlpha = w.alpha * 0.75;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(w.x, w.y, w.radius, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }

    for (const arc of game.comboArcs) {
      const alpha = clamp(arc.life / arc.maxLife, 0, 1);
      ctx.save();
      ctx.strokeStyle = arc.color;
      ctx.globalAlpha = alpha * 0.85;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(arc.x1, arc.y1);
      const mx = (arc.x1 + arc.x2) * 0.5 + (Math.random() - 0.5) * 18;
      const my = (arc.y1 + arc.y2) * 0.5 + (Math.random() - 0.5) * 18;
      ctx.quadraticCurveTo(mx, my, arc.x2, arc.y2);
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawRig(ctx, rig, isSelected, isHovered, game) {
    const pos = game.getRigScreenPos(rig);
    const rigRadius = 35;

    ctx.save();
    ctx.translate(pos.x, pos.y);

    // 0. Selection / Hover halo & Precession Guide
    if (isSelected || isHovered) {
      ctx.strokeStyle = isSelected ? 'rgba(34, 211, 238, 0.78)' : 'rgba(148, 163, 184, 0.45)';
      ctx.lineWidth = isSelected ? 1.8 : 1.2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, rigRadius + 15, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Counter-Tilt Target Arc on selected or unstable rig
    if (isSelected && rig.tiltMag > 0.08) {
      const counterAngle = Math.atan2(-rig.tiltY, -rig.tiltX);
      ctx.save();
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 4.5;
      ctx.shadowColor = '#22d3ee';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(0, 0, rigRadius + 11, counterAngle - 0.55, counterAngle + 0.55);
      ctx.stroke();

      // Small target chevron
      const tx = Math.cos(counterAngle) * (rigRadius + 18);
      const ty = Math.sin(counterAngle) * (rigRadius + 18);
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.arc(tx, ty, 3, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    // Lock progress arc
    if (rig.lockProgress > 0.02) {
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, rigRadius + 7, -Math.PI / 2, -Math.PI / 2 + rig.lockProgress * TAU);
      ctx.stroke();
    }

    // Critical overload countdown ring
    if (rig.criticalTimer > 0.02) {
      const ratio = clamp(rig.criticalTimer / 2.8, 0, 1);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, rigRadius + 20, -Math.PI / 2, -Math.PI / 2 + ratio * TAU);
      ctx.stroke();
    }

    // 1. Half-Life Isotope Spin Ring (bottom-outer collar)
    const spinColor =
      rig.spinEnergy > 0.55 ? '#22d3ee' : rig.spinEnergy > 0.28 ? '#f59e0b' : '#ef4444';
    ctx.strokeStyle = 'rgba(255,255,255,0.09)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, rigRadius + 2, 0, TAU);
    ctx.stroke();

    ctx.strokeStyle = spinColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, rigRadius + 2, -Math.PI / 2, -Math.PI / 2 + rig.spinEnergy * TAU);
    ctx.stroke();

    // 2. Tilting Platform Disc (3D projected ellipse tilted by tiltX/tiltY)
    const tiltRx = rig.tiltY * 0.72;
    const tiltRy = -rig.tiltX * 0.72;
    const platPts = sampleGimbalRing3D(rigRadius - 3, tiltRx, tiltRy, 0, 32, 0.42);

    const platColor =
      rig.tiltMag >= 0.95
        ? 'rgba(239, 68, 68, 0.26)'
        : rig.tiltMag >= 0.55
        ? 'rgba(245, 158, 11, 0.2)'
        : 'rgba(15, 28, 46, 0.85)';

    ctx.beginPath();
    platPts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.fillStyle = platColor;
    ctx.fill();
    ctx.strokeStyle =
      rig.tiltMag >= 0.95 ? '#ef4444' : rig.tiltMag >= 0.55 ? '#f59e0b' : 'rgba(148, 163, 184, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Platform Tilt Needle / Spirit Bubble
    const bubbleX = rig.tiltX * (rigRadius * 0.68);
    const bubbleY = rig.tiltY * (rigRadius * 0.68);
    ctx.strokeStyle = rig.tiltMag >= 0.7 ? '#f59e0b' : 'rgba(148, 163, 184, 0.5)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(bubbleX, bubbleY);
    ctx.stroke();

    ctx.fillStyle = rig.tiltMag >= 0.95 ? '#ef4444' : rig.tiltMag >= 0.55 ? '#f59e0b' : '#94a3b8';
    ctx.beginPath();
    ctx.arc(bubbleX, bubbleY, 3.2, 0, TAU);
    ctx.fill();

    // 3. Nested 3D Gimbal Rings (Outer Gimbal + Inner Gimbal)
    const outerPts = sampleGimbalRing3D(
      rigRadius * 0.78,
      tiltRx + Math.sin(rig.gimbalAlpha) * rig.gimbalBeta,
      tiltRy + Math.cos(rig.gimbalAlpha) * rig.gimbalBeta,
      rig.gimbalAlpha * 0.5,
      30,
      0.42
    );
    ctx.beginPath();
    outerPts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.strokeStyle = rig.isPrecessing ? '#38bdf8' : 'rgba(226, 232, 240, 0.75)';
    ctx.lineWidth = 2.0;
    ctx.stroke();

    const innerPts = sampleGimbalRing3D(
      rigRadius * 0.54,
      tiltRx - Math.cos(rig.gimbalAlpha * 1.3) * (rig.gimbalBeta + 0.35),
      tiltRy + Math.sin(rig.gimbalAlpha * 1.3) * (rig.gimbalBeta + 0.35),
      -rig.gimbalAlpha,
      26,
      0.42
    );
    ctx.beginPath();
    innerPts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.strokeStyle = rig.isPrecessing ? '#22d3ee' : spinColor;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // 4. Spinning Isotope Flywheel Rotor
    const bladeCount = 3;
    ctx.strokeStyle = spinColor;
    ctx.lineWidth = 2;
    for (let b = 0; b < bladeCount; b++) {
      const a = rig.spinPhase + (b * TAU) / bladeCount;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 11, Math.sin(a) * 11);
      ctx.stroke();
    }
    ctx.fillStyle = spinColor;
    ctx.beginPath();
    ctx.arc(0, 0, 4.2, 0, TAU);
    ctx.fill();

    // Parry shield or stabilize flash
    if (rig.parryShield > 0) {
      ctx.strokeStyle = `rgba(34, 211, 238, ${clamp(rig.parryShield, 0, 1) * 0.85})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, rigRadius + 13, 0, TAU);
      ctx.stroke();
    }
    if (rig.stabilizeFlash > 0) {
      ctx.fillStyle = `rgba(16, 185, 129, ${rig.stabilizeFlash * 0.35})`;
      ctx.beginPath();
      ctx.arc(0, 0, rigRadius + 8, 0, TAU);
      ctx.fill();
    }
    if (rig.joltFlash > 0) {
      ctx.fillStyle = `rgba(245, 158, 11, ${rig.joltFlash * 0.35})`;
      ctx.beginPath();
      ctx.arc(0, 0, rigRadius + 6, 0, TAU);
      ctx.fill();
    }

    // Keybind & Unit ID badge
    ctx.fillStyle = isSelected ? '#22d3ee' : 'rgba(203, 213, 225, 0.78)';
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`[${rig.id}]`, 0, rigRadius + 17);

    ctx.restore();
  }

  _drawParticlesAndText(ctx, game) {
    for (const p of game.particles) {
      const alpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.textAlign = 'center';
    ctx.font = '700 12px "JetBrains Mono", monospace';
    for (const t of game.floatingTexts) {
      const alpha = clamp(t.life / t.maxLife, 0, 1);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  }

  _drawScope(ctx, rig, game) {
    const size = 124;
    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    const cx = size / 2;
    const cy = size / 2;

    // Crosshairs
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx, 8);
    ctx.lineTo(cx, size - 8);
    ctx.moveTo(8, cy);
    ctx.lineTo(size - 8, cy);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 42, 0, TAU);
    ctx.stroke();

    if (!rig) {
      ctx.restore();
      return;
    }

    ctx.translate(cx, cy);
    const tiltRx = rig.tiltY * 0.85;
    const tiltRy = -rig.tiltX * 0.85;

    // Counter target arc
    if (rig.tiltMag > 0.08) {
      const ca = Math.atan2(-rig.tiltY, -rig.tiltX);
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, 52, ca - 0.5, ca + 0.5);
      ctx.stroke();
    }

    // Outer gimbal 3D
    const outer = sampleGimbalRing3D(
      40,
      tiltRx + Math.sin(rig.gimbalAlpha) * rig.gimbalBeta,
      tiltRy + Math.cos(rig.gimbalAlpha) * rig.gimbalBeta,
      rig.gimbalAlpha * 0.5,
      34,
      0.45
    );
    ctx.beginPath();
    outer.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Inner gimbal 3D
    const inner = sampleGimbalRing3D(
      27,
      tiltRx - Math.cos(rig.gimbalAlpha * 1.3) * (rig.gimbalBeta + 0.4),
      tiltRy + Math.sin(rig.gimbalAlpha * 1.3) * (rig.gimbalBeta + 0.4),
      -rig.gimbalAlpha,
      28,
      0.45
    );
    ctx.beginPath();
    inner.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.strokeStyle = rig.isPrecessing ? '#22d3ee' : '#38bdf8';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Tilt vector dot
    const bx = rig.tiltX * 32;
    const by = rig.tiltY * 32;
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(bx, by);
    ctx.stroke();

    ctx.fillStyle = rig.tiltMag >= 0.95 ? '#ef4444' : '#f59e0b';
    ctx.beginPath();
    ctx.arc(bx, by, 4, 0, TAU);
    ctx.fill();

    // Rotor
    const spinColor =
      rig.spinEnergy > 0.55 ? '#22d3ee' : rig.spinEnergy > 0.28 ? '#f59e0b' : '#ef4444';
    for (let b = 0; b < 3; b++) {
      const a = rig.spinPhase + (b * TAU) / 3;
      ctx.strokeStyle = spinColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 14, Math.sin(a) * 14);
      ctx.stroke();
    }

    ctx.restore();
  }
}
