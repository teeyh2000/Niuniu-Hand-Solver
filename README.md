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
| `solver.js` | The rules engine (finds the best hand, handles 3↔6). Pure, tested. |
| `test.mjs` | Engine test suite. |
| `index.html` / `styles.css` | The mobile-first UI. |
| `app.js` | Card entry + result display. |
| `camera.js` | Live on-device OCR scanner. |
| `manifest.webmanifest` / `icon.svg` | Installable PWA bits. |

## Notes & limits

- The camera reader is **best-effort** (no trained ML model, to keep it dependency-free).
  If a card is misread, just tap the correct rank — the result updates instantly.
- For full offline use, the Tesseract.js script can later be bundled instead of loaded
  from the CDN.
