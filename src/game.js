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
