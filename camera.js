// ============================================================================
// Real-time camera card reader — detects ALL cards in one view via the
// on-device YOLOv8 model (see detector.js). Draws boxes, reads ranks
// left-to-right, and fills the hand. No server, no API.
// If the model isn't installed yet, it falls back to "use manual entry".
// ============================================================================

import { loadDetector, detect, detectorState, INPUT_SIZE } from './detector.js';

const modal = document.getElementById('cameraModal');
const video = document.getElementById('cam');
const overlay = document.getElementById('camOverlay');
const guessesEl = document.getElementById('camGuesses');
const useBtn = document.getElementById('camUse');
const closeBtn = document.getElementById('camClose');
const noteEl = document.getElementById('camNote');
const octx = overlay.getContext('2d');

let stream = null;
let running = false;
let busy = false;
let lastRanks = [];
let onResultCallback = null;

function sizeOverlay() {
  overlay.width = video.clientWidth || 0;
  overlay.height = video.clientHeight || 0;
}

function drawOverlay(dets) {
  octx.clearRect(0, 0, overlay.width, overlay.height);
  if (!overlay.width) return;
  const sx = overlay.width / INPUT_SIZE;
  const sy = overlay.height / INPUT_SIZE;
  octx.lineWidth = 2;
  octx.strokeStyle = '#f59e0b';
  octx.fillStyle = '#f59e0b';
  octx.font = 'bold 16px sans-serif';
  for (const d of dets) {
    const x = d.x1 * sx, y = d.y1 * sy, w = (d.x2 - d.x1) * sx, h = (d.y2 - d.y1) * sy;
    octx.strokeRect(x, y, w, h);
    octx.fillText(d.rank, x + 3, Math.max(15, y - 4));
  }
}

function renderChips(ranks) {
  guessesEl.innerHTML = '';
  ranks.forEach((r) => {
    const chip = document.createElement('div');
    chip.className = 'cam-chip got';
    chip.textContent = r;
    guessesEl.appendChild(chip);
  });
  useBtn.disabled = ranks.length === 0;
  useBtn.textContent = ranks.length
    ? `Use ${ranks.length} card${ranks.length === 1 ? '' : 's'}`
    : 'Use these cards';
}

async function loop() {
  if (!running) return;
  if (!busy) {
    busy = true;
    try {
      const dets = await detect(video);
      sizeOverlay();
      drawOverlay(dets);
      lastRanks = dets.map((d) => d.rank).filter(Boolean);
      renderChips(lastRanks);
    } catch (e) {
      /* ignore a failed frame */
    }
    busy = false;
  }
  setTimeout(loop, 350);
}

export async function openCamera(onResult) {
  onResultCallback = onResult;
  lastRanks = [];
  renderChips([]);
  noteEl.textContent = '';
  modal.hidden = false;

  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' } },
      audio: false,
    });
    video.srcObject = stream;
    await video.play();
    sizeOverlay();
  } catch {
    noteEl.textContent = 'Could not open the camera. Use the tap buttons below instead.';
    return;
  }

  noteEl.textContent = 'Loading card model…';
  const ok = await loadDetector();
  if (!ok) {
    noteEl.textContent = detectorState() === 'error'
      ? 'Card model not installed yet (see README → Camera model setup). Use the tap buttons below for now.'
      : 'Model unavailable — use the tap buttons below.';
    return;
  }

  noteEl.textContent = 'Spread the 5 cards in a row. Boxes mark what it sees — tap “Use” when all show, then fix any if needed.';
  running = true;
  loop();
}

function stopCamera() {
  running = false;
  if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; }
  video.srcObject = null;
  octx.clearRect(0, 0, overlay.width, overlay.height);
  modal.hidden = true;
}

useBtn.addEventListener('click', () => {
  const ranks = lastRanks.slice();
  stopCamera();
  if (onResultCallback) onResultCallback(ranks);
});

closeBtn.addEventListener('click', stopCamera);
