// ============================================================================
// Real-time camera card reader.
// Runs 100% on-device using Tesseract.js (loaded from a CDN as window.Tesseract).
// No server, no API. Best-effort OCR of the rank in the corner of ONE card —
// the user confirms with a tap, and manual entry is always available as backup.
// ============================================================================

const modal = document.getElementById('cameraModal');
const video = document.getElementById('cam');
const guessEl = document.getElementById('camGuess');
const addBtn = document.getElementById('camAdd');
const closeBtn = document.getElementById('camClose');
const noteEl = document.getElementById('camNote');

let stream = null;
let worker = null;
let loopTimer = null;
let scanning = false;
let currentGuess = null;
let onAddCallback = null;

const canvas = document.createElement('canvas');
const ctx = canvas.getContext('2d', { willReadFrequently: true });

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
    tessedit_pageseg_mode: '7', // treat the crop as a single text line
  });
  return worker;
}

// Grab the centre guide region, upscale it for cleaner OCR.
function grabCrop() {
  const vw = video.videoWidth, vh = video.videoHeight;
  if (!vw || !vh) return null;
  const cw = vw * 0.46, ch = vh * 0.60;          // match .cam-guide box
  const cx = (vw - cw) / 2, cy = (vh - ch) / 2;
  const scale = Math.max(1, 320 / cw);
  canvas.width = Math.round(cw * scale);
  canvas.height = Math.round(ch * scale);
  ctx.drawImage(video, cx, cy, cw, ch, 0, 0, canvas.width, canvas.height);
  return canvas;
}

async function scanOnce() {
  if (scanning || !worker) return;
  const crop = grabCrop();
  if (!crop) return;
  scanning = true;
  try {
    const { data } = await worker.recognize(crop);
    const rank = parseRank(data.text);
    currentGuess = rank;
    guessEl.textContent = rank || '—';
    addBtn.disabled = !rank;
  } catch {
    /* ignore a single failed frame */
  } finally {
    scanning = false;
  }
}

export async function openCamera(onAdd) {
  onAddCallback = onAdd;
  currentGuess = null;
  guessEl.textContent = '—';
  addBtn.disabled = true;
  noteEl.textContent = '';
  modal.hidden = false;

  // Start the camera.
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' } },
      audio: false,
    });
    video.srcObject = stream;
    await video.play();
  } catch (err) {
    noteEl.textContent = 'Could not open the camera. Use the tap buttons below instead.';
    return;
  }

  // Start OCR if available; otherwise the user can still close and tap manually.
  const w = await ensureWorker();
  if (!w) {
    noteEl.textContent = 'Live reading is unavailable here — please close and use the tap buttons below.';
    return;
  }
  noteEl.textContent = 'Hold one card steady in the box. Tap “Add” when the reading is right.';
  loopTimer = setInterval(scanOnce, 900);
}

function stopCamera() {
  if (loopTimer) { clearInterval(loopTimer); loopTimer = null; }
  if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; }
  video.srcObject = null;
  modal.hidden = true;
}

addBtn.addEventListener('click', () => {
  if (currentGuess && onAddCallback) {
    onAddCallback(currentGuess);
    noteEl.textContent = `Added ${currentGuess}. Point at the next card…`;
    currentGuess = null;
    guessEl.textContent = '—';
    addBtn.disabled = true;
  }
});

closeBtn.addEventListener('click', stopCamera);
