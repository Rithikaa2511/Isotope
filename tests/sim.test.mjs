import { IsotopeGame } from '../src/game.js';
import { halfLifeDecay } from '../src/math.js';

globalThis.window = { AudioContext: null };
globalThis.localStorage = { getItem: () => null, setItem: () => {} };

const dec = halfLifeDecay(1.0, 10, 10);
if (Math.abs(dec - 0.5) > 1e-9) {
  throw new Error(`Half-life math failed: ${dec}`);
}

const g = new IsotopeGame();
g.startNewGame();
const rig = g.getActiveRig();
rig.tiltX = 0.6;
rig.tiltY = 0.0;
rig.tiltMag = 0.6;
g.keys.add('KeyA');
for (let i = 0; i < 60; i++) g.update(1 / 60);
g.keys.delete('KeyA');

if (g.stabilizedCount < 1) throw new Error('Expected rig to stabilize via precession');
if (g.score <= 0) throw new Error('Expected positive score after stabilize');

for (let k = 0; k < 6; k++) {
  g.selectRig(k % g.rigs.length);
  const r = g.getActiveRig();
  r.lockProgress = 0.99;
  r.tiltX = 0.4;
  r.tiltY = 0;
  r.tiltMag = 0.4;
  g.snapActiveRig();
}
if (g.combo < 5) throw new Error(`Expected combo >= 5, got ${g.combo}`);
if (g.sector < 2) throw new Error(`Expected sector >= 2, got ${g.sector}`);

g._spawnJolt();
const j = g.jolts[0];
j.timeLeft = 0.3;
const targetRig = g.rigs.find((r) => r.id === j.targetRigIds[0]);
targetRig.lockProgress = 0.99;
g.selectRig(g.rigs.indexOf(targetRig));
g.snapActiveRig();
if (g.parryCount < 1) throw new Error('Expected jolt parry to register');

console.log('SIM_TESTS_PASSED', {
  score: g.score,
  combo: g.combo,
  sector: g.sector,
  parries: g.parryCount,
});
