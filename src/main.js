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
