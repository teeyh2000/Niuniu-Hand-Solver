// ============================================================================
// On-device playing-card detector — YOLOv8 via onnxruntime-web.
// Model file lives in THIS repo at ./model/cards.onnx (you export it once; see
// README "Camera model setup"). Only the ORT runtime loads from a CDN; the
// model and all inference stay on-device. No server, no API.
//
// Defaults target a 640-input, 52-class (rank+suit) YOLOv8 nano model.
// If your model differs: change INPUT (e.g. 416) and/or LABELS to match its
// metadata — run `print(YOLO('best.pt').names)` to read the true class order.
// ============================================================================

const MODEL_URL = './model/cards.onnx';
const INPUT = 640;           // model input resolution (square)
const SCORE_THRESH = 0.4;    // min class confidence to keep a detection
const IOU_THRESH = 0.45;     // NMS overlap threshold
const ORT_CDN = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.27.0/dist/';

// Canonical 52-class order (Augmented Startups dataset). VERIFY against your model.
export const LABELS = [
  '10C', '10D', '10H', '10S', '2C', '2D', '2H', '2S', '3C', '3D', '3H', '3S',
  '4C', '4D', '4H', '4S', '5C', '5D', '5H', '5S', '6C', '6D', '6H', '6S',
  '7C', '7D', '7H', '7S', '8C', '8D', '8H', '8S', '9C', '9D', '9H', '9S',
  'AC', 'AD', 'AH', 'AS', 'JC', 'JD', 'JH', 'JS', 'KC', 'KD', 'KH', 'KS',
  'QC', 'QD', 'QH', 'QS',
];

const rankOf = (label) => (label ? label.slice(0, -1) : ''); // strip suit -> '10','A','K'...

export const INPUT_SIZE = INPUT;

let ort = null;
let session = null;
let loadState = 'idle'; // idle | loading | ready | error

const pre = document.createElement('canvas');
pre.width = INPUT;
pre.height = INPUT;
const pctx = pre.getContext('2d', { willReadFrequently: true });

export function detectorState() { return loadState; }

export async function loadDetector() {
  if (loadState === 'ready') return true;
  if (loadState === 'loading') return false;
  loadState = 'loading';
  try {
    ort = window.ort;
    if (!ort) { loadState = 'error'; return false; }
    ort.env.wasm.wasmPaths = ORT_CDN;
    ort.env.wasm.numThreads = 1; // GitHub Pages can't set COOP/COEP for threads
    session = await ort.InferenceSession.create(MODEL_URL, {
      executionProviders: ['webgpu', 'wasm'],
      graphOptimizationLevel: 'all',
    });
    loadState = 'ready';
    return true;
  } catch (e) {
    console.error('Card detector failed to load:', e);
    loadState = 'error';
    return false;
  }
}

function frameToTensor(video) {
  pctx.drawImage(video, 0, 0, INPUT, INPUT); // stretch full frame into 640x640
  const { data } = pctx.getImageData(0, 0, INPUT, INPUT);
  const area = INPUT * INPUT;
  const f = new Float32Array(3 * area);
  for (let i = 0; i < area; i++) {
    f[i] = data[i * 4] / 255;             // R plane
    f[i + area] = data[i * 4 + 1] / 255;  // G plane
    f[i + 2 * area] = data[i * 4 + 2] / 255; // B plane
  }
  return new ort.Tensor('float32', f, [1, 3, INPUT, INPUT]);
}

function iou(a, b) {
  const xx1 = Math.max(a.x1, b.x1), yy1 = Math.max(a.y1, b.y1);
  const xx2 = Math.min(a.x2, b.x2), yy2 = Math.min(a.y2, b.y2);
  const inter = Math.max(0, xx2 - xx1) * Math.max(0, yy2 - yy1);
  const areaA = (a.x2 - a.x1) * (a.y2 - a.y1);
  const areaB = (b.x2 - b.x1) * (b.y2 - b.y1);
  return inter / (areaA + areaB - inter);
}

/**
 * Run detection on a <video> frame.
 * @returns detections [{rank,label,score,x1,y1,x2,y2,cx}] in 640-space,
 *          NMS-filtered and sorted left -> right. Empty array if not ready.
 */
export async function detect(video) {
  if (loadState !== 'ready' || !video.videoWidth) return [];

  const feeds = {};
  feeds[session.inputNames[0]] = frameToTensor(video);
  const out = await session.run(feeds);
  const t = out[session.outputNames[0]];

  // YOLOv8 output is channel-major [1, 4+nCls, anchors]; stride for anchor i is c*A + i.
  const [, C, A] = t.dims;
  const d = t.data;
  const nCls = C - 4;

  let boxes = [];
  for (let i = 0; i < A; i++) {
    let best = 0, id = 0;
    for (let c = 0; c < nCls; c++) {
      const s = d[(4 + c) * A + i];
      if (s > best) { best = s; id = c; }
    }
    if (best < SCORE_THRESH) continue;
    const cx = d[i], cy = d[A + i], w = d[2 * A + i], h = d[3 * A + i];
    boxes.push({
      x1: cx - w / 2, y1: cy - h / 2, x2: cx + w / 2, y2: cy + h / 2,
      cx, score: best, label: LABELS[id] || `#${id}`, rank: rankOf(LABELS[id]),
    });
  }

  // Greedy NMS.
  boxes.sort((a, b) => b.score - a.score);
  const keep = [];
  while (boxes.length) {
    const m = boxes.shift();
    keep.push(m);
    boxes = boxes.filter((b) => iou(m, b) <= IOU_THRESH);
  }
  keep.sort((a, b) => a.cx - b.cx); // left to right
  return keep;
}
