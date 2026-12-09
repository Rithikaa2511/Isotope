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
