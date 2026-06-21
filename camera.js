// ============================================================================
// Real-time camera card reader — reads ALL 5 cards in a row at once.
// Runs 100% on-device using Tesseract.js (loaded from a CDN as window.Tesseract).
// No server, no API. The user lays the 5 cards in a row under 5 guide columns;
// each column is OCR'd for its rank. Best-effort — the user confirms before it
// fills the hand, and manual tap entry is always available as backup.
// ============================================================================

const SLOTS = 5;

const modal = document.getElementById('cameraModal');
const video = document.getElementById('cam');
const guessesEl = document.getElementById('camGuesses');
const useBtn = document.getElementById('camUse');
const closeBtn = document.getElementById('camClose');
const noteEl = document.getElementById('camNote');

let stream = null;
let worker = null;
let running = false;       // scan loop active
let busy = false;         // an OCR pass is in flight
let guesses = new Array(SLOTS).fill(null);
let onResultCallback = null;

// Turn raw OCR text into a single card rank, or null.
function parseRank(text) {
  const s = (text || '').toUpperCase().replace(/[^0-9AKQJ]/g, '');
  if (!s) return null;
  if (s.includes('0')) return '10';           // only "10" contains a 0
  for (const ch of s) {
    if ('AKQJ'.includes(ch)) return ch;
    if (ch >= '2' && ch <= '9') return ch;
  }
  if (s.includes('1')) return '10';
  return null;
}

async function ensureWorker() {
  if (worker) return worker;
  if (!window.Tesseract) return null;
  worker = await window.Tesseract.createWorker('eng');
  await worker.setParameters({
    tessedit_char_whitelist: '0123456789AKQJakqj',
    tessedit_pageseg_mode: '6', // a uniform block of text
  });
  return worker;
}

// Build the 5 live result chips.
function renderChips() {
  guessesEl.innerHTML = '';
  for (let i = 0; i < SLOTS; i++) {
    const chip = document.createElement('div');
    chip.className = 'cam-chip' + (guesses[i] ? ' got' : '');
    chip.textContent = guesses[i] || '–';
    guessesEl.appendChild(chip);
  }
  const found = guesses.filter(Boolean).length;
  useBtn.disabled = found === 0;
  useBtn.textContent = found === SLOTS ? 'Use these 5 cards'
    : found > 0 ? `Use ${found} card${found === 1 ? '' : 's'}`
    : 'Use these cards';
}

// Crop the guide band into 5 column canvases (matches .cam-guide5: 94% × 56%).
function grabColumns() {
  const vw = video.videoWidth, vh = video.videoHeight;
  if (!vw || !vh) return null;
  const bandW = vw * 0.94, bandH = vh * 0.56;
  const bx = (vw - bandW) / 2, by = (vh - bandH) / 2;
  const colW = bandW / SLOTS;
  const margin = colW * 0.08;       // trim edges so neighbours don't bleed in
  const cols = [];
  for (let i = 0; i < SLOTS; i++) {
    const sx = bx + i * colW + margin;
    const cw = colW - margin * 2;
    const scale = Math.max(1, 200 / cw);
    const c = document.createElement('canvas');
    c.width = Math.round(cw * scale);
    c.height = Math.round(bandH * scale);
    c.getContext('2d').drawImage(video, sx, by, cw, bandH, 0, 0, c.width, c.height);
    cols.push(c);
  }
  return cols;
}

async function scanPass() {
  if (!running) return;
  if (busy || !worker) { schedule(); return; }
  const cols = grabColumns();
  if (!cols) { schedule(); return; }
  busy = true;
  try {
    for (let i = 0; i < SLOTS; i++) {
      const { data } = await worker.recognize(cols[i]);
      const rank = parseRank(data.text);
      if (rank) guesses[i] = rank;   // keep last good read; don't wipe on a blank frame
      renderChips();
    }
  } catch {
    /* ignore a failed pass */
  } finally {
    busy = false;
    schedule();
  }
}

function schedule() {
  if (running) setTimeout(scanPass, 600);
}

export async function openCamera(onResult) {
  onResultCallback = onResult;
  guesses = new Array(SLOTS).fill(null);
  renderChips();
  noteEl.textContent = '';
  modal.hidden = false;

  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' } },
      audio: false,
    });
    video.srcObject = stream;
    await video.play();
  } catch {
    noteEl.textContent = 'Could not open the camera. Use the tap buttons below instead.';
    return;
  }

  const w = await ensureWorker();
  if (!w) {
    noteEl.textContent = 'Live reading is unavailable here — please close and use the tap buttons below.';
    return;
  }
  noteEl.textContent = 'Spread the 5 cards in a row, one per box. Tap “Use” when the reads look right — you can fix any card afterwards.';
  running = true;
  schedule();
}

function stopCamera() {
  running = false;
  if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; }
  video.srcObject = null;
  modal.hidden = true;
}

useBtn.addEventListener('click', () => {
  const ranks = guesses.filter(Boolean);
  stopCamera();
  if (onResultCallback) onResultCallback(ranks);
});

closeBtn.addEventListener('click', stopCamera);
