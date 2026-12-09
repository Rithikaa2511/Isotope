import { TAU, clamp, lerp, halfLifeDecay, angleDiff, vecLen } from './math.js';
import { sound } from './audio.js';

export const DIFFICULTIES = {
  standard: {
    label: 'STANDARD',
    halfLifeScale: 1.0,
    joltIntervalScale: 1.0,
    joltForceScale: 1.0,
    comboWindow: 4.5,
    seals: 4,
  },
  critical: {
    label: 'CRITICAL',
    halfLifeScale: 0.72,
    joltIntervalScale: 0.78,
    joltForceScale: 1.2,
    comboWindow: 3.6,
    seals: 3,
  },
  zen: {
    label: 'ENDLESS CALM',
    halfLifeScale: 1.55,
    joltIntervalScale: 1.35,
    joltForceScale: 0.75,
    comboWindow: 6.0,
    seals: 5,
  },
};

const RING_NAMES = ['INNER', 'MIDDLE', 'OUTER'];

const RIG_LAYOUTS = [
  // Sector 1: 3 rigs (Inner x1, Outer x2)
  [
    { ring: 0, angle: -Math.PI / 2 },
    { ring: 2, angle: Math.PI / 6 },
    { ring: 2, angle: (5 * Math.PI) / 6 },
  ],
  // Sector 2: 4 rigs (Inner x2, Outer x2)
  [
    { ring: 0, angle: -Math.PI / 2 },
    { ring: 0, angle: Math.PI / 2 },
    { ring: 2, angle: 0 },
    { ring: 2, angle: Math.PI },
  ],
  // Sector 3: 5 rigs (Inner x1, Mid x2, Outer x2)
  [
    { ring: 0, angle: -Math.PI / 2 },
    { ring: 1, angle: Math.PI / 5 },
    { ring: 1, angle: (4 * Math.PI) / 5 },
    { ring: 2, angle: -Math.PI / 6 },
    { ring: 2, angle: (-5 * Math.PI) / 6 },
  ],
  // Sector 4+: 6 rigs (Inner x2, Mid x2, Outer x2)
  [
    { ring: 0, angle: -Math.PI / 2 },
    { ring: 0, angle: Math.PI / 2 },
    { ring: 1, angle: -Math.PI / 6 },
    { ring: 1, angle: (5 * Math.PI) / 6 },
    { ring: 2, angle: Math.PI / 6 },
    { ring: 2, angle: (-5 * Math.PI) / 6 },
  ],
];

export class IsotopeGame {
  constructor() {
    this.state = 'start'; // 'start' | 'playing' | 'paused' | 'gameover'
    this.difficultyKey = 'standard';
    this.bestScore = Number(localStorage.getItem('isotope_best_score') || 0);

    this.time = 0;
    this.score = 0;
    this.combo = 1;
    this.maxCombo = 1;
    this.comboTimer = 0;
    this.comboWindow = 4.5;
    this.stabilizedCount = 0;
    this.parryCount = 0;
    this.sector = 1;
    this.seals = 4;
    this.maxSeals = 4;

    this.rigs = [];
    this.selectedRigIndex = 0;
    this.hoveredRigIndex = -1;

    this.jolts = [];
    this.nextJoltTimer = 3.2;
    this.lastJoltMessage = 'Cyclotron rings stable. Precess gimbals to counter tilt & chain combos.';
    this.joltStatus = 'nominal'; // 'nominal' | 'warning' | 'critical'

    this.resonanceWaves = [];
    this.comboArcs = [];
    this.particles = [];
    this.floatingTexts = [];
    this.beamParticles = [];

    this.screenShake = 0;
    this.ringRotations = [0, 0, 0];

    // Input state
    this.keys = new Set();
    this.pointer = {
      x: 0,
      y: 0,
      down: false,
      dragRigIndex: -1,
      lastX: 0,
      lastY: 0,
      orbitAngle: null,
    };

    // Layout cache (updated by renderer/main)
    this.viewport = { cx: 400, cy: 300, radius: 240 };

    this._initBeamParticles();
    this._setupSector(1, true);
  }

  _initBeamParticles() {
    this.beamParticles = [];
    for (let ring = 0; ring < 3; ring++) {
      const count = 14 + ring * 8;
      for (let i = 0; i < count; i++) {
        this.beamParticles.push({
          ring,
          angle: (i / count) * TAU + Math.random() * 0.2,
          speed: (ring % 2 === 0 ? 1 : -1) * (0.55 + ring * 0.22),
          size: 1.5 + Math.random() * 1.8,
        });
      }
    }
  }

  setDifficulty(key) {
    if (DIFFICULTIES[key]) {
      this.difficultyKey = key;
    }
  }

  startNewGame() {
    const cfg = DIFFICULTIES[this.difficultyKey];
    this.state = 'playing';
    this.time = 0;
    this.score = 0;
    this.combo = 1;
    this.maxCombo = 1;
    this.comboTimer = 0;
    this.comboWindow = cfg.comboWindow;
    this.stabilizedCount = 0;
    this.parryCount = 0;
    this.sector = 1;
    this.seals = cfg.seals;
    this.maxSeals = cfg.seals;

    this.jolts = [];
    this.resonanceWaves = [];
    this.comboArcs = [];
    this.particles = [];
    this.floatingTexts = [];
    this.nextJoltTimer = 2.6 * cfg.joltIntervalScale;
    this.lastJoltMessage = 'Cyclotron initialized. Precess glowing gimbals to stabilize platforms.';
    this.joltStatus = 'nominal';
    this.screenShake = 0;

    this._setupSector(1, true);
    sound.init();
    sound.setActive(true);
  }

  togglePause() {
    if (this.state === 'playing') {
      this.state = 'paused';
      sound.setActive(false);
    } else if (this.state === 'paused') {
      this.state = 'playing';
      sound.setActive(true);
    }
  }

  getHalfLifeSeconds() {
    const cfg = DIFFICULTIES[this.difficultyKey];
    const base = Math.max(8.5, 19.0 - (this.sector - 1) * 1.8);
    return base * cfg.halfLifeScale;
  }

  getRingRadius(ringIndex) {
    const factors = [0.35, 0.64, 0.92];
    return this.viewport.radius * (factors[ringIndex] || 0.92);
  }

  getRigScreenPos(rig) {
    const r = this.getRingRadius(rig.ring);
    return {
      x: this.viewport.cx + Math.cos(rig.angle) * r,
      y: this.viewport.cy + Math.sin(rig.angle) * r,
    };
  }

  _setupSector(sector, resetAll = false) {
    const layoutIdx = Math.min(RIG_LAYOUTS.length - 1, sector - 1);
    const layout = RIG_LAYOUTS[layoutIdx];
    const prevRigs = resetAll ? [] : this.rigs;

    this.rigs = layout.map((slot, idx) => {
      const prev = prevRigs[idx];
      const initAngle = Math.random() * TAU;
      const initTilt = prev ? prev.tiltMag * 0.4 : 0.16 + Math.random() * 0.12;
      return {
        id: idx + 1,
        ring: slot.ring,
        ringName: RING_NAMES[slot.ring],
        angle: slot.angle,
        tiltX: prev ? prev.tiltX * 0.5 : Math.cos(initAngle) * initTilt,
        tiltY: prev ? prev.tiltY * 0.5 : Math.sin(initAngle) * initTilt,
        tiltMag: initTilt,
        velX: 0,
        velY: 0,
        spinEnergy: prev ? Math.max(0.75, prev.spinEnergy) : 0.95,
        spinPhase: prev ? prev.spinPhase : Math.random() * TAU,
        gimbalAlpha: Math.random() * TAU,
        gimbalBeta: 0.35,
        precessAngle: initAngle + Math.PI,
        lockProgress: 0,
        criticalTimer: 0,
        stabilizeFlash: 0,
        parryShield: 0,
        joltFlash: 0,
        isPrecessing: false,
      };
    });

    if (this.selectedRigIndex >= this.rigs.length) {
      this.selectedRigIndex = 0;
    }
  }

  selectRig(index) {
    if (index >= 0 && index < this.rigs.length) {
      this.selectedRigIndex = index;
    }
  }

  cycleRig(dir = 1) {
    if (this.rigs.length === 0) return;
    this.selectedRigIndex = (this.selectedRigIndex + dir + this.rigs.length) % this.rigs.length;
  }

  getActiveRig() {
    return this.rigs[this.selectedRigIndex] || this.rigs[0] || null;
  }

  snapActiveRig() {
    if (this.state !== 'playing') return;
    const rig = this.getActiveRig();
    if (!rig) return;
    if (rig.lockProgress >= 0.42) {
      this._triggerStabilize(rig);
    } else {
      // Quick excitation pulse gives a small lock boost & spin nudge
      rig.lockProgress = clamp(rig.lockProgress + 0.18, 0, 1);
      rig.spinEnergy = clamp(rig.spinEnergy + 0.08, 0, 1);
      rig.gimbalAlpha += 0.65;
      sound.playPrecessStep(rig.lockProgress);
      if (rig.lockProgress >= 0.98) {
        this._triggerStabilize(rig);
      }
    }
  }

  update(dt) {
    // Always animate background particles gently
    for (const bp of this.beamParticles) {
      bp.angle = (bp.angle + bp.speed * dt * (this.state === 'playing' ? 1 : 0.35)) % TAU;
    }
    this.ringRotations[0] += dt * 0.16;
    this.ringRotations[1] -= dt * 0.11;
    this.ringRotations[2] += dt * 0.07;

    if (this.state !== 'playing') return;

    this.time += dt;
    this.screenShake = Math.max(0, this.screenShake - dt * 28);

    const cfg = DIFFICULTIES[this.difficultyKey];
    const halfLife = this.getHalfLifeSeconds();

    // Update combo decay timer
    if (this.combo > 1) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 1;
        this.comboTimer = 0;
      }
    }

    // Read keyboard torque input
    const keyTorque = this._getKeyboardTorque();

    // Update each gyroscope rig
    let maxCriticalRatio = 0;
    for (let i = 0; i < this.rigs.length; i++) {
      const rig = this.rigs[i];
      const isSelected = i === this.selectedRigIndex;

      // 1. Half-Life Isotope Spin Decay: N(t) = N0 * 0.5^(dt / T½)
      rig.spinEnergy = halfLifeDecay(rig.spinEnergy, dt, halfLife);
      rig.spinEnergy = clamp(rig.spinEnergy, 0.04, 1.0);

      // Rotor speed scales with spinEnergy
      const rotorSpeed = 2.0 + rig.spinEnergy * 11.5;
      rig.spinPhase = (rig.spinPhase + rotorSpeed * dt) % TAU;

      // Decay visual flashes & shields
      rig.stabilizeFlash = Math.max(0, rig.stabilizeFlash - dt * 2.6);
      rig.parryShield = Math.max(0, rig.parryShield - dt);
      rig.joltFlash = Math.max(0, rig.joltFlash - dt * 3.0);

      // 2. Ambient instability & precession wobble (stronger when spinEnergy is low!)
      const weakness = 1.0 - rig.spinEnergy;
      const driftStrength = (0.045 + weakness * 0.16 + this.sector * 0.008) * cfg.joltForceScale;
      const driftAngle = Math.atan2(rig.tiltY, rig.tiltX) + Math.sin(this.time * 1.7 + rig.id * 2.1) * 0.45;
      rig.velX += Math.cos(driftAngle) * driftStrength * dt;
      rig.velY += Math.sin(driftAngle) * driftStrength * dt;

      // Gyroscopic damping from high spinEnergy
      const gyroDamp = 0.8 + rig.spinEnergy * 1.7;
      rig.velX *= Math.exp(-gyroDamp * dt);
      rig.velY *= Math.exp(-gyroDamp * dt);

      rig.tiltX += rig.velX * dt;
      rig.tiltY += rig.velY * dt;

      // Clamp tilt magnitude slightly above critical so overload timer runs cleanly
      rig.tiltMag = vecLen(rig.tiltX, rig.tiltY);
      if (rig.tiltMag > 1.25) {
        const s = 1.25 / rig.tiltMag;
        rig.tiltX *= s;
        rig.tiltY *= s;
        rig.tiltMag = 1.25;
      }

      // 3. Player Gimbal Precession Input on active rig
      rig.isPrecessing = false;
      let inputVec = null;
      if (isSelected) {
        if (this.pointer.down) {
          inputVec = this._getPointerPrecessionInput(rig);
        } else if (keyTorque.mag > 0.1) {
          inputVec = keyTorque;
        }
      }

      if (inputVec && inputVec.mag > 0.05) {
        rig.isPrecessing = true;
        const targetAngle = Math.atan2(inputVec.y, inputVec.x);
        const counterAngle = Math.atan2(-rig.tiltY, -rig.tiltX);

        // Smoothly steer gimbal precession vector
        const diffToInput = angleDiff(rig.precessAngle, targetAngle);
        rig.precessAngle += diffToInput * Math.min(1, dt * 12);

        // Animate 3D gimbal rings precessing
        const precessSpeed = 5.5 + inputVec.mag * 4.5;
        rig.gimbalAlpha += precessSpeed * dt;
        rig.gimbalBeta = lerp(rig.gimbalBeta, 0.78, dt * 6);

        // Alignment quality: if platform is tilted, reward countering tilt; if mostly level, any precession charges lock!
        let alignFactor = 1.0;
        if (rig.tiltMag > 0.12) {
          const err = Math.abs(angleDiff(targetAngle, counterAngle));
          // Forgiving 95-degree cone, strongest when dead-on counter vector
          alignFactor = clamp(1.15 - err / 1.75, 0.15, 1.15);
        }

        const chargeRate = (1.65 + rig.spinEnergy * 0.45) * alignFactor;
        rig.lockProgress = clamp(rig.lockProgress + chargeRate * dt, 0, 1);

        // Active precession directly resists & counters platform tilt!
        const counterForce = 0.85 * alignFactor;
        rig.tiltX = lerp(rig.tiltX, 0, counterForce * dt);
        rig.tiltY = lerp(rig.tiltY, 0, counterForce * dt);
        rig.velX *= Math.exp(-3.5 * dt);
        rig.velY *= Math.exp(-3.5 * dt);

        // Slowly excite isotope rotor while precessing
        rig.spinEnergy = clamp(rig.spinEnergy + 0.14 * dt, 0, 1);

        sound.playPrecessStep(rig.lockProgress);

        if (rig.lockProgress >= 1.0) {
          this._triggerStabilize(rig);
        }
      } else {
        // Idle gimbal precession decays gently
        rig.gimbalAlpha += (0.5 + rig.spinEnergy * 1.4) * dt;
        rig.gimbalBeta = lerp(rig.gimbalBeta, 0.28 + rig.tiltMag * 0.45, dt * 4);
        rig.lockProgress = Math.max(0, rig.lockProgress - dt * 0.45);
      }

      // 4. Critical Overload check
      if (rig.tiltMag >= 0.96) {
        rig.criticalTimer += dt;
        maxCriticalRatio = Math.max(maxCriticalRatio, rig.criticalTimer / 2.8);
        if (rig.criticalTimer >= 2.8) {
          this._onContainmentBreach(rig);
          if (this.state !== 'playing') return;
        }
      } else {
        rig.criticalTimer = Math.max(0, rig.criticalTimer - dt * 1.6);
      }
    }

    // Update External Jolts
    this._updateJolts(dt);

    // Update visual effects
    this._updateEffects(dt);

    // Update jolt telemetry status
    if (maxCriticalRatio > 0.45) {
      this.joltStatus = 'critical';
    } else if (this.jolts.some((j) => !j.resolved) || maxCriticalRatio > 0.1) {
      this.joltStatus = 'warning';
    } else {
      this.joltStatus = 'nominal';
    }
  }

  _getKeyboardTorque() {
    let x = 0;
    let y = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    const mag = vecLen(x, y);
    if (mag > 0) {
      x /= mag;
      y /= mag;
    }
    return { x, y, mag };
  }

  _getPointerPrecessionInput(rig) {
    const pos = this.getRigScreenPos(rig);
    const dx = this.pointer.x - pos.x;
    const dy = this.pointer.y - pos.y;
    const dist = vecLen(dx, dy);

    // If user is moving cursor in a circle or dragging away from center:
    if (dist > 10) {
      return { x: dx / dist, y: dy / dist, mag: clamp(dist / 45, 0.35, 1.0) };
    }
    // If clicking right on the center of the rig, auto-assist toward counter-tilt!
    if (rig.tiltMag > 0.08) {
      return {
        x: -rig.tiltX / rig.tiltMag,
        y: -rig.tiltY / rig.tiltMag,
        mag: 0.72,
      };
    }
    return { x: Math.cos(this.time * 4), y: Math.sin(this.time * 4), mag: 0.72 };
  }

  _triggerStabilize(rig) {
    const pos = this.getRigScreenPos(rig);

    // Check if an incoming jolt targeting this rig is about to hit -> JOLT PARRY!
    let isParry = false;
    for (const jolt of this.jolts) {
      if (!jolt.resolved && jolt.targetRigIds.includes(rig.id) && jolt.timeLeft <= 0.75) {
        isParry = true;
        break;
      }
    }

    // Increment combo if within window or starting fresh
    const comboGain = isParry ? 2 : 1;
    if (this.comboTimer > 0 || this.stabilizedCount > 0) {
      this.combo = Math.min(16, this.combo + comboGain);
    } else {
      this.combo = 1 + (isParry ? 1 : 0);
    }
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    // Slightly tighter combo window at higher combos to keep excitement up, minimum 2.3s
    this.comboTimer = Math.max(2.3, this.comboWindow - (this.combo - 1) * 0.1);

    // Snap platform upright & recharge half-life isotope spin!
    const prevTilt = rig.tiltMag;
    rig.tiltX = 0;
    rig.tiltY = 0;
    rig.velX = 0;
    rig.velY = 0;
    rig.tiltMag = 0;
    rig.spinEnergy = 1.0;
    rig.lockProgress = 0;
    rig.criticalTimer = 0;
    rig.stabilizeFlash = 1.0;
    if (isParry) {
      rig.parryShield = 1.65;
      this.parryCount += 1;
    }

    this.stabilizedCount += 1;

    // Score calculation
    const basePts = 120 + Math.round(prevTilt * 140);
    const parryMult = isParry ? 2.5 : 1.0;
    const gained = Math.round(basePts * this.combo * parryMult);
    this.score += gained;
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      localStorage.setItem('isotope_best_score', String(this.bestScore));
    }

    // Resonance Pulse: Damps neighboring rigs on the containment ring (and across rings at combo >= 3)
    const dampRatio = clamp(0.18 + this.combo * 0.035, 0.18, 0.55);
    const spinBoost = clamp(0.08 + this.combo * 0.015, 0.08, 0.25);

    this.resonanceWaves.push({
      x: pos.x,
      y: pos.y,
      ring: rig.ring,
      radius: 18,
      maxRadius: this.combo >= 3 ? 210 : 125,
      alpha: 1.0,
      color: isParry ? '#22d3ee' : '#10b981',
    });

    for (const other of this.rigs) {
      if (other.id === rig.id) continue;
      const sameRing = other.ring === rig.ring;
      if (sameRing || this.combo >= 3) {
        const factor = sameRing ? dampRatio : dampRatio * 0.55;
        other.tiltX *= 1 - factor;
        other.tiltY *= 1 - factor;
        other.velX *= 1 - factor;
        other.velY *= 1 - factor;
        other.spinEnergy = clamp(other.spinEnergy + (sameRing ? spinBoost : spinBoost * 0.5), 0, 1);

        const oPos = this.getRigScreenPos(other);
        this.comboArcs.push({
          x1: pos.x,
          y1: pos.y,
          x2: oPos.x,
          y2: oPos.y,
          life: 0.42,
          maxLife: 0.42,
          color: isParry ? '#22d3ee' : '#38bdf8',
        });
      }
    }

    // Particle burst
    this._spawnParticles(pos.x, pos.y, isParry ? 26 : 16, isParry ? '#22d3ee' : '#10b981');

    // Floating callout
    const label = isParry ? `JOLT PARRY! +${gained}` : `STABILIZED x${this.combo} +${gained}`;
    this.floatingTexts.push({
      x: pos.x,
      y: pos.y - 34,
      text: label,
      color: isParry ? '#22d3ee' : this.combo >= 4 ? '#f59e0b' : '#10b981',
      life: 1.15,
      maxLife: 1.15,
    });

    sound.playStabilize(this.combo, isParry);

    // Auto-advance selection to the most unstable rig next if current rig is now 0% tilt!
    // Wait: only jump if keyboard-driven or let player choose; actually let's NOT hijack mouse hover,
    // only highlight the next urgent rig visually on canvas!

    // Check sector progression
    this._checkSectorUpgrade();
  }

  _checkSectorUpgrade() {
    let targetSector = 1;
    if (this.stabilizedCount >= 24) targetSector = 4 + Math.floor((this.stabilizedCount - 24) / 10);
    else if (this.stabilizedCount >= 14) targetSector = 3;
    else if (this.stabilizedCount >= 6) targetSector = 2;

    if (targetSector > this.sector) {
      this.sector = targetSector;
      this._setupSector(this.sector, false);
      this.lastJoltMessage = `SECTOR 0${this.sector} ONLINE — Half-Life T½ accelerated to ${this.getHalfLifeSeconds().toFixed(1)}s!`;
      this.floatingTexts.push({
        x: this.viewport.cx,
        y: this.viewport.cy - 20,
        text: `SECTOR 0${this.sector} ENGAGED`,
        color: '#22d3ee',
        life: 1.8,
        maxLife: 1.8,
      });
    }
  }

  _updateJolts(dt) {
    const cfg = DIFFICULTIES[this.difficultyKey];
    this.nextJoltTimer -= dt;
    if (this.nextJoltTimer <= 0) {
      this._spawnJolt();
      const baseInterval = Math.max(2.3, 4.9 - (this.sector - 1) * 0.55);
      this.nextJoltTimer = baseInterval * cfg.joltIntervalScale * (0.85 + Math.random() * 0.3);
    }

    for (let i = this.jolts.length - 1; i >= 0; i--) {
      const j = this.jolts[i];
      j.timeLeft -= dt;
      if (!j.resolved && j.timeLeft <= 0) {
        j.resolved = true;
        this._executeJolt(j);
      }
      if (j.resolved && j.timeLeft < -0.45) {
        this.jolts.splice(i, 1);
      }
    }
  }

  _spawnJolt() {
    const types = ['SECTOR_JOLT', 'RING_SHOCKWAVE'];
    if (this.sector >= 2) types.push('BEAM_SHEAR');
    if (this.sector >= 3) types.push('QUENCH_SURGE');

    const type = types[Math.floor(Math.random() * types.length)];
    const telegraph = Math.max(1.05, 1.55 - (this.sector - 1) * 0.08);
    let targetRigs = [];
    let ring = Math.floor(Math.random() * (this.sector >= 3 ? 3 : 2));
    if (this.sector < 3 && ring === 1) ring = 2; // sectors 1-2 use inner(0) and outer(2)
    let desc = '';

    if (type === 'SECTOR_JOLT') {
      const r = this.rigs[Math.floor(Math.random() * this.rigs.length)];
      targetRigs = [r.id];
      ring = r.ring;
      desc = `INCOMING JOLT // UNIT 0${r.id} (${r.ringName} RING)`;
    } else if (type === 'RING_SHOCKWAVE') {
      targetRigs = this.rigs.filter((r) => r.ring === ring).map((r) => r.id);
      if (targetRigs.length === 0) {
        const r = this.rigs[0];
        targetRigs = [r.id];
        ring = r.ring;
      }
      desc = `MAGNETIC SHOCKWAVE // ${RING_NAMES[ring]} RING`;
    } else if (type === 'BEAM_SHEAR') {
      // Hits 2 random rigs across rings
      const shuffled = [...this.rigs].sort(() => Math.random() - 0.5);
      targetRigs = shuffled.slice(0, Math.min(2, shuffled.length)).map((r) => r.id);
      desc = `CYCLOTRON BEAM SHEAR // UNITS ${targetRigs.map((id) => '0' + id).join(' & ')}`;
    } else {
      // QUENCH_SURGE hits up to 3 rigs lightly
      const shuffled = [...this.rigs].sort(() => Math.random() - 0.5);
      targetRigs = shuffled.slice(0, Math.min(3, shuffled.length)).map((r) => r.id);
      desc = `QUENCH SURGE // MULTI-RING DISTURBANCE`;
    }

    this.jolts.push({
      type,
      ring,
      targetRigIds: targetRigs,
      totalTime: telegraph,
      timeLeft: telegraph,
      angle: Math.random() * TAU,
      resolved: false,
    });

    this.lastJoltMessage = desc;
    sound.playTelegraph();
  }

  _executeJolt(jolt) {
    const cfg = DIFFICULTIES[this.difficultyKey];
    const baseForce = (0.34 + (this.sector - 1) * 0.04) * cfg.joltForceScale;
    const comboShield = this.combo >= 4 ? clamp(1 - (this.combo - 3) * 0.08, 0.5, 0.92) : 1.0;

    let anyHit = false;
    for (const rig of this.rigs) {
      if (!jolt.targetRigIds.includes(rig.id)) continue;
      const pos = this.getRigScreenPos(rig);

      if (rig.parryShield > 0) {
        this._spawnParticles(pos.x, pos.y, 12, '#22d3ee');
        this.floatingTexts.push({
          x: pos.x,
          y: pos.y - 26,
          text: 'DEFLECTED!',
          color: '#22d3ee',
          life: 0.85,
          maxLife: 0.85,
        });
        continue;
      }

      anyHit = true;
      // Low spinEnergy rigs get knocked around much harder!
      const vulnerability = 1.35 - rig.spinEnergy * 0.55;
      const force = baseForce * vulnerability * comboShield;
      const joltAngle = jolt.angle + (Math.random() - 0.5) * 0.85;

      rig.velX += Math.cos(joltAngle) * force * 2.1;
      rig.velY += Math.sin(joltAngle) * force * 2.1;
      rig.tiltX += Math.cos(joltAngle) * force * 0.48;
      rig.tiltY += Math.sin(joltAngle) * force * 0.48;
      rig.joltFlash = 1.0;

      this._spawnParticles(pos.x, pos.y, 14, '#f59e0b');
    }

    if (anyHit) {
      this.screenShake = Math.min(12, 5 + this.sector * 1.2);
      sound.playJoltImpact(1 + this.sector * 0.08);
    }
  }

  _onContainmentBreach(rig) {
    const pos = this.getRigScreenPos(rig);
    this.seals -= 1;
    this.combo = 1;
    this.comboTimer = 0;
    this.screenShake = 16;

    // Emergency vent stabilizes that rig
    rig.tiltX = 0;
    rig.tiltY = 0;
    rig.velX = 0;
    rig.velY = 0;
    rig.tiltMag = 0;
    rig.criticalTimer = 0;
    rig.spinEnergy = 0.65;
    rig.joltFlash = 1.0;

    this._spawnParticles(pos.x, pos.y, 32, '#ef4444');
    this.floatingTexts.push({
      x: pos.x,
      y: pos.y - 30,
      text: 'CONTAINMENT SEAL LOST!',
      color: '#ef4444',
      life: 1.4,
      maxLife: 1.4,
    });
    this.lastJoltMessage = `BREACH ON UNIT 0${rig.id}! ${this.seals} magnetic seal(s) remaining.`;
    sound.playSealLost();

    if (this.seals <= 0) {
      this.state = 'gameover';
      sound.setActive(false);
    }
  }

  _spawnParticles(x, y, count, color) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU;
      const spd = 45 + Math.random() * 165;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0.35 + Math.random() * 0.4,
        maxLife: 0.75,
        size: 1.8 + Math.random() * 2.5,
        color,
      });
    }
  }

  _updateEffects(dt) {
    for (let i = this.resonanceWaves.length - 1; i >= 0; i--) {
      const w = this.resonanceWaves[i];
      w.radius += dt * 360;
      w.alpha = Math.max(0, 1 - w.radius / w.maxRadius);
      if (w.alpha <= 0) this.resonanceWaves.splice(i, 1);
    }

    for (let i = this.comboArcs.length - 1; i >= 0; i--) {
      this.comboArcs[i].life -= dt;
      if (this.comboArcs[i].life <= 0) this.comboArcs.splice(i, 1);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-4.5 * dt);
      p.vy *= Math.exp(-4.5 * dt);
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const t = this.floatingTexts[i];
      t.y -= dt * 28;
      t.life -= dt;
      if (t.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  findRigAt(x, y, maxDist = 56) {
    let best = -1;
    let bestDist = maxDist;
    for (let i = 0; i < this.rigs.length; i++) {
      const p = this.getRigScreenPos(this.rigs[i]);
      const d = vecLen(x - p.x, y - p.y);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
    return best;
  }
}
