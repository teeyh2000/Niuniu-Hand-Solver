# 🐂 鬥牛 Helper (Gnau)

A tiny, zero-backend web app for the Malaysian card game **鬥牛 / Gnau (Niu Niu / "bullfight")**.
Pick or scan your 5 cards and it instantly shows your **best possible hand** — including the
local **3 ↔ 6 squeeze** and the **extra-win special hands** that most players lose track of.

Rules verified against the [Wikipedia "Gnau" article](https://en.wikipedia.org/wiki/Gnau)
(the exact Malaysian variant, which documents the 3↔6 semi-wild rule), Baidu Baike, and
several casino rule sources.

## How it works

- You get 5 cards (3 in round 1, +2 in round 2).
- The app finds **any 3 cards that add up to 10, 20 or 30** (the "10" / bull).
- The other **2 cards are your fighting value** = their sum mod 10 (0 = **牛牛**, the best ordinary hand).
- A **3 can count as 6 and a 6 can count as 3** — anywhere. The app tries every
  combination and shows you the maximum you can squeeze out, and which trick it used.

Card values: **A = 1**, 2–10 = face value, **J / Q / K = 10**.

### Extra-win house rules (opt-in toggles)

Different tables honour different bonus hands, so these are checkboxes — tick the ones
your table pays for and the app prioritises them (they rank **above** 牛牛):

| Toggle | Hand | Qualifies when |
|--------|------|----------------|
| 五小牛 | Five Small Bull | all 5 cards score ≤5 and total ≤10 |
| 五花牛 | All Face | all 5 cards are J/Q/K |
| 炸弹 | Bomb | four cards of the same rank |
| 对牛 | Double-Ox | the 2 fighting cards are a pair |

When a special is available but its toggle is off, the app still **hints** that you qualify.

## Features

- ⚡ **Instant & always correct** — tap your 5 cards, see your best hand immediately.
- 📷 **Real-time camera** — lay all 5 cards in a row under the 5 guide columns and it reads
  every rank on-device (Tesseract.js OCR, best-effort); confirm with one tap. Manual entry
  is the reliable fallback.
- 🎯 **Configurable extra-win rules** — toggle special hands to match your table.
- 🔒 **No server, no API, no account** — everything runs in the browser. Nothing leaves the phone.
- 🌐 **Free to host** — it's just static files.

## Run locally

The app uses ES modules, so open it through a local web server (not `file://`):

```bash
npm run serve      # uses npx serve
# or:  python -m http.server 8080
```

Then open the printed URL on your phone/desktop. The **camera needs HTTPS or localhost**.

## Camera model setup

The camera uses an on-device **YOLOv8 playing-card detector** (via onnxruntime-web).
The model runs 100% in the browser — nothing is sent to a server — but you have to
produce the model file once, because no permissively-licensed pre-built `.onnx` exists.

**Easiest path — Google Colab (no local install):** open [colab.research.google.com](https://colab.research.google.com),
new notebook, run this one cell:

```python
!pip -q install ultralytics huggingface_hub
from huggingface_hub import hf_hub_download
from ultralytics import YOLO

pt = hf_hub_download("mustafakemal0146/playing-cards-yolov8",
                     "playing_cards_model_0_playing-cards-colab.pt")
m = YOLO(pt)
print(m.names)                       # <-- verify the 52-class order
m.export(format="onnx", opset=12, imgsz=640)
from google.colab import files
import glob; files.download(glob.glob("**/*.onnx", recursive=True)[0])
```

Then:
1. Rename the downloaded file to **`cards.onnx`** and put it at **`model/cards.onnx`**.
2. **Verify the class order**: compare the `print(m.names)` output to `LABELS` in
   [`detector.js`](detector.js). If it differs, paste the correct order into `LABELS`.
   (If the model isn't 640-input, also set `INPUT` in `detector.js`.)
3. Commit `model/cards.onnx` and push — GitHub Pages will serve it.

**License note:** YOLOv8-derived models are AGPL-3.0; publicly deploying one means
your app source should be public too. This repo already is, so you're covered.

## Deploy (free, gives you a shareable link)

Pick any static host — no build step:

- **GitHub Pages:** push this folder to a repo → Settings → Pages → deploy from branch.
- **Netlify / Cloudflare Pages / Vercel:** drag-and-drop the folder, or connect the repo.

All of these serve over HTTPS, so the live camera works out of the box.

## Test the engine

```bash
npm test
```

## Files

| File | Purpose |
|------|---------|
| `solver.js` | The rules engine (finds the best hand, handles 3↔6 + extra-win specials). Pure, tested. |
| `test.mjs` | Engine test suite. |
| `index.html` / `styles.css` | The mobile-first UI. |
| `app.js` | Card entry, house-rule toggles, result display. |
| `detector.js` | On-device YOLOv8 card detector (onnxruntime-web). |
| `camera.js` | Live camera loop + detection overlay. |
| `model/cards.onnx` | The detection model (you generate it — see above). |
| `manifest.webmanifest` / `icon.svg` | Installable PWA bits. |

## Notes & limits

- The camera needs `model/cards.onnx` (see **Camera model setup**). Until it's added,
  the camera shows "model not installed" and you use manual tap entry — which is instant
  and 100% correct regardless.
- A misread card is one tap to fix on the main screen.
- Only the ML **runtime** loads from a CDN; the model and all inference stay on-device.
  For full offline use, onnxruntime-web can be bundled instead of CDN-loaded.
