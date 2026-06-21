# 🐂 鬥牛 Helper

A tiny, zero-backend web app for the Malaysian card game **鬥牛 (Niu Niu / "bullfight")**.
Pick or scan your 5 cards and it instantly shows your **best possible hand** — including the
local **3 ↔ 6 squeeze** that confuses most players.

## How it works

- You get 5 cards (3 in round 1, +2 in round 2).
- The app finds **any 3 cards that add up to 10, 20 or 30** (the "10").
- The other **2 cards are your fighting value** = their sum mod 10 (0 = **牛牛**, the best).
- A **3 can count as 6 and a 6 can count as 3** — anywhere. The app tries every
  combination and shows you the maximum you can squeeze out, and which trick it used.

Card values: **A = 1**, 2–10 = face value, **J / Q / K = 10**.

## Features

- ⚡ **Instant & always correct** — tap your 5 cards, see your best hand immediately.
- 📷 **Real-time camera** — point at one card's corner, it reads the rank on-device
  (Tesseract.js OCR, best-effort), you tap to add. Manual entry is the reliable fallback.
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
