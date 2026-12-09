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

/**
 * Shortest signed angular difference from angle a to angle b in [-PI, PI].
 */
export function angleDiff(a, b) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

export function vecLen(x, y) {
  return Math.hypot(x, y);
}

/**
 * Rotate a 3D point (x, y, z) by Euler rotations:
 * Rx(tiltX) -> Ry(tiltY) -> Rz(spinZ)
 */
export function rotate3D(x, y, z, rx, ry, rz) {
  // Rotate around Z
  const cz = Math.cos(rz);
  const sz = Math.sin(rz);
  let x1 = x * cz - y * sz;
  let y1 = x * sz + y * cz;
  let z1 = z;

  // Rotate around Y
  const cy = Math.cos(ry);
  const sy = Math.sin(ry);
  let x2 = x1 * cy + z1 * sy;
  let y2 = y1;
  let z2 = -x1 * sy + z1 * cy;

  // Rotate around X
  const cx = Math.cos(rx);
  const sx = Math.sin(rx);
  let x3 = x2;
  let y3 = y2 * cx - z2 * sx;
  let z3 = y2 * sx + z2 * cx;

  return { x: x3, y: y3, z: z3 };
}

/**
 * Project a 3D ring of radius R into 2D screen-space points,
 * with subtle perspective depth scaling.
 */
export function sampleGimbalRing3D(radius, rx, ry, rz, segments = 36, cameraPitch = 0.55) {
  const pts = [];
  const cp = Math.cos(cameraPitch);
  const sp = Math.sin(cameraPitch);

  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * TAU;
    const lx = Math.cos(a) * radius;
    const ly = Math.sin(a) * radius;
    const p = rotate3D(lx, ly, 0, rx, ry, rz);

    // Apply fixed camera elevation pitch so flat rings appear as clean isometric ellipses
    const py = p.y * cp - p.z * sp;
    const pz = p.y * sp + p.z * cp;
    const persp = 1 / (1 - pz * 0.0022);
    pts.push({
      x: p.x * persp,
      y: py * persp,
      z: pz,
    });
  }
  return pts;
}
