import { IsotopeGame } from './game.js';
import { IsotopeRenderer } from './renderer.js';
import { sound } from './audio.js';

const canvas = document.getElementById('game-canvas');
const scopeCanvas = document.getElementById('scope-canvas');

const game = new IsotopeGame();
const renderer = new IsotopeRenderer(canvas, scopeCanvas);

// DOM references
const hudScore = document.getElementById('hud-score');
const hudSector = document.getElementById('hud-sector');
const hudHalflife = document.getElementById('hud-halflife');
const hudCombo = document.getElementById('hud-combo');
const hudComboBar = document.getElementById('hud-combo-bar');
const comboContainer = document.getElementById('combo-container');
const hudStabilized = document.getElementById('hud-stabilized');
const hudSeals = document.getElementById('hud-seals');

const inspectorRigId = document.getElementById('inspector-rig-id');
const metricTilt = document.getElementById('metric-tilt');
const metricSpin = document.getElementById('metric-spin');
const metricLock = document.getElementById('metric-lock');
const metricRing = document.getElementById('metric-ring');

const joltStatus = document.getElementById('jolt-status');
const joltAlertText = document.getElementById('jolt-alert-text');

const overlayStart = document.getElementById('overlay-start');
const overlayPause = document.getElementById('overlay-pause');
const overlayOver = document.getElementById('overlay-gameover');
const startBestScore = document.getElementById('start-best-score');

const btnStart = document.getElementById('btn-start');
const btnResume = document.getElementById('btn-resume');
const btnRestartPause = document.getElementById('btn-restart-pause');
const btnRetry = document.getElementById('btn-retry');
const btnMute = document.getElementById('btn-mute');
const muteIcon = document.getElementById('mute-icon');
const btnPause = document.getElementById('btn-pause');

// Difficulty buttons
document.querySelectorAll('.diff-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.diff-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    game.setDifficulty(btn.dataset.diff);
  });
});

function startRun() {
  overlayStart.classList.add('hidden');
  overlayPause.classList.add('hidden');
  overlayOver.classList.add('hidden');
  game.startNewGame();
  syncHUD();
}

btnStart.addEventListener('click', startRun);
btnRetry.addEventListener('click', startRun);
btnRestartPause.addEventListener('click', startRun);

btnResume.addEventListener('click', () => {
  if (game.state === 'paused') {
    game.togglePause();
    overlayPause.classList.add('hidden');
  }
});

btnPause.addEventListener('click', () => {
  if (game.state === 'playing' || game.state === 'paused') {
    game.togglePause();
    overlayPause.classList.toggle('hidden', game.state !== 'paused');
  }
});

btnMute.addEventListener('click', () => {
  sound.init();
  sound.setMuted(!sound.muted);
  muteIcon.textContent = sound.muted ? '🔇' : '🔊';
});

// Pointer input on main canvas
function updatePointerCoords(e) {
  const rect = canvas.getBoundingClientRect();
  game.pointer.x = e.clientX - rect.left;
  game.pointer.y = e.clientY - rect.top;
}

canvas.addEventListener('pointerdown', (e) => {
  updatePointerCoords(e);
  if (game.state !== 'playing') return;
  sound.init();
  const hit = game.findRigAt(game.pointer.x, game.pointer.y, 64);
  if (hit !== -1) {
    game.selectRig(hit);
    game.pointer.dragRigIndex = hit;
  }
  game.pointer.down = true;
  canvas.setPointerCapture(e.pointerId);
});

canvas.addEventListener('pointermove', (e) => {
  updatePointerCoords(e);
  if (game.state !== 'playing') return;
  const hit = game.findRigAt(game.pointer.x, game.pointer.y, 58);
  game.hoveredRigIndex = hit;
  if (!game.pointer.down && hit !== -1) {
    game.selectRig(hit);
  }
});

canvas.addEventListener('pointerup', (e) => {
  game.pointer.down = false;
  game.pointer.dragRigIndex = -1;
  try {
    canvas.releasePointerCapture(e.pointerId);
  } catch {
    // Ignore if not captured
  }
});

canvas.addEventListener('pointercancel', () => {
  game.pointer.down = false;
  game.pointer.dragRigIndex = -1;
});

// Keyboard controls
window.addEventListener('keydown', (e) => {
  game.keys.add(e.code);

  if (e.code === 'KeyM') {
    sound.init();
    sound.setMuted(!sound.muted);
    muteIcon.textContent = sound.muted ? '🔇' : '🔊';
    return;
  }

  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (game.state === 'playing' || game.state === 'paused') {
      game.togglePause();
      overlayPause.classList.toggle('hidden', game.state !== 'paused');
    }
    return;
  }

  if (game.state !== 'playing') {
    if (e.code === 'Enter' && game.state === 'start') {
      startRun();
    }
    return;
  }

  // Number keys 1-6 select rig directly
  if (e.code >= 'Digit1' && e.code <= 'Digit6') {
    const idx = Number(e.code.replace('Digit', '')) - 1;
    game.selectRig(idx);
    return;
  }

  if (e.code === 'Tab' || e.code === 'KeyE') {
    e.preventDefault();
    game.cycleRig(e.shiftKey ? -1 : 1);
    return;
  }
  if (e.code === 'KeyQ') {
    e.preventDefault();
    game.cycleRig(-1);
    return;
  }

  if (e.code === 'Space') {
    e.preventDefault();
    game.snapActiveRig();
  }
});

window.addEventListener('keyup', (e) => {
  game.keys.delete(e.code);
});

window.addEventListener('resize', () => {
  renderer.resize(game);
});

function syncHUD() {
  startBestScore.textContent = String(game.bestScore).padStart(6, '0');
  hudScore.textContent = String(game.score).padStart(6, '0');
  hudSector.textContent = String(game.sector).padStart(2, '0');
  hudHalflife.textContent = `${game.getHalfLifeSeconds().toFixed(1)}s`;
  hudCombo.textContent = `x${game.combo}`;
  hudStabilized.textContent = String(game.stabilizedCount);

  comboContainer.classList.toggle('overdrive', game.combo >= 4);
  const comboPct =
    game.combo > 1 && game.comboWindow > 0
      ? Math.max(0, Math.min(100, (game.comboTimer / game.comboWindow) * 100))
      : 0;
  hudComboBar.style.width = `${comboPct}%`;

  // Seals rendering
  if (hudSeals.children.length !== game.maxSeals) {
    hudSeals.innerHTML = '';
    for (let i = 0; i < game.maxSeals; i++) {
      const span = document.createElement('span');
      span.className = 'seal';
      hudSeals.appendChild(span);
    }
  }
  for (let i = 0; i < game.maxSeals; i++) {
    const sealEl = hudSeals.children[i];
    sealEl.className = i < game.seals ? 'seal active' : 'seal damaged';
  }

  // Active rig metrics
  const rig = game.getActiveRig();
  if (rig) {
    inspectorRigId.textContent = `UNIT 0${rig.id}`;
    metricTilt.textContent = `${(rig.tiltMag * 45).toFixed(1)}°`;
    metricTilt.style.color =
      rig.tiltMag >= 0.95 ? '#ef4444' : rig.tiltMag >= 0.55 ? '#f59e0b' : '#f1f5f9';
    metricSpin.textContent = `${Math.round(rig.spinEnergy * 100)}%`;
    metricSpin.style.color =
      rig.spinEnergy > 0.55 ? '#22d3ee' : rig.spinEnergy > 0.28 ? '#f59e0b' : '#ef4444';
    metricLock.textContent = `${Math.round(rig.lockProgress * 100)}%`;
    metricRing.textContent = rig.ringName;
  }

  // Jolt status
  joltStatus.className = `status-pill ${game.joltStatus}`;
  joltStatus.textContent =
    game.joltStatus === 'critical'
      ? 'CRITICAL'
      : game.joltStatus === 'warning'
      ? 'ALERT'
      : 'NOMINAL';
  joltAlertText.textContent = game.lastJoltMessage;

  // Game Over overlay sync
  if (game.state === 'gameover' && overlayOver.classList.contains('hidden')) {
    document.getElementById('over-score').textContent = game.score.toLocaleString();
    document.getElementById('over-best').textContent = game.bestScore.toLocaleString();
    document.getElementById('over-combo').textContent = `x${game.maxCombo}`;
    document.getElementById('over-sector').textContent = String(game.sector).padStart(2, '0');
    document.getElementById('over-stabilized').textContent = String(game.stabilizedCount);
    document.getElementById('over-parries').textContent = String(game.parryCount);
    overlayOver.classList.remove('hidden');
  }
}

// Main animation loop
renderer.resize(game);
syncHUD();

let lastTs = performance.now();
function frame(ts) {
  const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
  lastTs = ts;

  game.update(dt);
  renderer.render(game);
  syncHUD();

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
