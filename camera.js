// ============================================================================
// Real-time camera card reader — reads ALL 5 cards in a row at once.
// 100% on-device via Tesseract.js (window.Tesseract). No server, no API.
//
// Accuracy tactics (OCR is weak on cards, so we stack the deck in our favour):
//   1. Read ONLY the rank corner of each column, not the whole noisy card.
//   2. Binarise the crop to clean black-on-white before OCR.
//   3. Vote across many frames per column and show the most frequent read.
// The user confirms before it fills the hand; manual tap entry is the backup.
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
let running = false;
let busy = false;
let votes = [];            // votes[i] = Map(rank -> count)
let onResultCallback = null;

const work = document.createElement('canvas');
const wctx = work.getContext('2d', { willReadFrequently: true });

function freshVotes() { return Array.from({ length: SLOTS }, () => new Map()); }

function topVote(i) {
  let best = null, bestN = 0;
  for (const [rank, n] of votes[i]) if (n > bestN) { best = rank; bestN = n; }
  return best;
}

// Turn raw OCR text into a single card rank, or null.
function parseRank(text) {
  let s = (text || '').toUpperCase().replace(/[^0-9AKQJTILO]/g, '');
  s = s.replace(/I/g, '1').replace(/L/g, '1').replace(/O/g, '0'); // common confusions
  if (!s) return null;
  if (s.includes('T')) return '10';           // T = ten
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
    tessedit_char_whitelist: '0123456789AKQJ',
    tessedit_pageseg_mode: '7', // single text line
  });
  return worker;
}

function renderChips() {
  guessesEl.innerHTML = '';
  let found = 0;
  for (let i = 0; i < SLOTS; i++) {
    const rank = topVote(i);
    if (rank) found++;
    const chip = document.createElement('div');
    chip.className = 'cam-chip' + (rank ? ' got' : '');
    chip.textContent = rank || '–';
    guessesEl.appendChild(chip);
  }
  useBtn.disabled = found === 0;
  useBtn.textContent = found === SLOTS ? 'Use these 5 cards'
    : found > 0 ? `Use ${found} card${found === 1 ? '' : 's'}`
    : 'Use these cards';
}

// Crop the rank corner of column i and binarise it. Matches the gold read-zone
// in the guide overlay (top 42% height, left 60% width of each column).
function grabCorner(i) {
  const vw = video.videoWidth, vh = video.videoHeight;
  if (!vw || !vh) return null;
  const bandW = vw * 0.94, bandH = vh * 0.56;
  const bx = (vw - bandW) / 2, by = (vh - bandH) / 2;
  const colW = bandW / SLOTS;
  const sx = bx + i * colW;
  const cw = colW * 0.60, ch = bandH * 0.42;

  const scale = Math.max(1, 130 / ch);
  work.width = Math.round(cw * scale);
  work.height = Math.round(ch * scale);
  wctx.drawImage(video, sx, by, cw, ch, 0, 0, work.width, work.height);

  // Grayscale + fixed-threshold binarise (dark ink -> black, paper -> white).
  const img = wctx.getImageData(0, 0, work.width, work.height);
  const d = img.data;
  for (let p = 0; p < d.length; p += 4) {
    const g = 0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2];
    const v = g < 150 ? 0 : 255;   // red & black ranks both fall below 150
    d[p] = d[p + 1] = d[p + 2] = v;
  }
  wctx.putImageData(img, 0, 0);
  return work;
}

async function scanPass() {
  if (!running) return;
  if (busy || !worker) { schedule(); return; }
  if (!video.videoWidth) { schedule(); return; }
  busy = true;
  try {
    for (let i = 0; i < SLOTS; i++) {
      const crop = grabCorner(i);
      if (!crop) continue;
      const { data } = await worker.recognize(crop);
      const rank = parseRank(data.text);
      if (rank) votes[i].set(rank, (votes[i].get(rank) || 0) + 1);
    }
    renderChips();
  } catch {
    /* ignore a failed pass */
  } finally {
    busy = false;
    schedule();
  }
}

function schedule() { if (running) setTimeout(scanPass, 450); }

export async function openCamera(onResult) {
  onResultCallback = onResult;
  votes = freshVotes();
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
  noteEl.textContent = 'Put each card’s RANK corner inside its gold box. Hold steady — the reads settle as it watches. Fix any wrong card after.';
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
  const ranks = [];
  for (let i = 0; i < SLOTS; i++) { const r = topVote(i); if (r) ranks.push(r); }
  stopCamera();
  if (onResultCallback) onResultCallback(ranks);
});

closeBtn.addEventListener('click', stopCamera);
