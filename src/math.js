export const TAU = Math.PI * 2;

export function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

/**
 * Exponential half-life decay: N(t + dt) = N(t) * 0.5^(dt / halfLife)
 */
export function halfLifeDecay(value, dt, halfLifeSeconds) {
  if (halfLifeSeconds <= 0) return 0;
  return value * Math.pow(0.5, dt / halfLifeSeconds);
}

