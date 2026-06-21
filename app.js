import { evaluateHand, RANKS } from './solver.js';
import { openCamera } from './camera.js';

const FLEX = new Set(['3', '6']);
const HAND_SIZE = 5;

let hand = []; // array of rank strings, max 5

const slotsEl = document.getElementById('slots');
const ranksEl = document.getElementById('ranks');
const resultEl = document.getElementById('result');

// ---- Build the rank picker once ----
for (const rank of RANKS) {
  const b = document.createElement('button');
  b.className = 'rank-btn' + (FLEX.has(rank) ? ' flex' : '');
  b.textContent = rank;
  b.type = 'button';
  b.addEventListener('click', () => addCard(rank));
  b.dataset.rank = rank;
  ranksEl.appendChild(b);
}

function addCard(rank) {
  if (hand.length >= HAND_SIZE) return;
  hand.push(rank);
  render();
}

function removeCard(index) {
  hand.splice(index, 1);
  render();
}

function clearHand() {
  hand = [];
  render();
}

document.getElementById('clearBtn').addEventListener('click', clearHand);
document.getElementById('scanBtn').addEventListener('click', () => {
  openCamera((rank) => addCard(rank));
});

// ---- Rendering ----
function render() {
  // Slots
  slotsEl.innerHTML = '';
  for (let i = 0; i < HAND_SIZE; i++) {
    const slot = document.createElement('div');
    if (i < hand.length) {
      const rank = hand[i];
      slot.className = 'slot' + (FLEX.has(rank) ? ' flex' : '');
      slot.textContent = rank;
      const rm = document.createElement('button');
      rm.className = 'remove';
      rm.textContent = '×';
      rm.setAttribute('aria-label', 'remove card');
      rm.addEventListener('click', () => removeCard(i));
      slot.appendChild(rm);
    } else {
      slot.className = 'slot empty';
      slot.textContent = i + 1;
    }
    slotsEl.appendChild(slot);
  }

  // Disable rank buttons when full
  const full = hand.length >= HAND_SIZE;
  ranksEl.querySelectorAll('.rank-btn').forEach((b) => { b.disabled = full; });

  // Result
  renderResult();
}

function miniCard({ rank, value }) {
  const flipped = FLEX.has(rank) && Number(value) !== (rank === '3' ? 3 : 6);
  return `<div class="mini">${rank}${flipped ? `<span class="flipnote">used as ${value}</span>` : ''}</div>`;
}

function renderResult() {
  if (hand.length < HAND_SIZE) {
    resultEl.innerHTML = `<div class="result-card"><p class="bull-sub">Add ${HAND_SIZE - hand.length} more card${HAND_SIZE - hand.length === 1 ? '' : 's'} to see your best hand.</p></div>`;
    return;
  }

  const r = evaluateHand(hand);

  if (!r.hasBull) {
    resultEl.innerHTML = `
      <div class="result-card">
        <div class="bull-dead">无牛 · No Bull</div>
        <p class="bull-sub">No 3 cards can add up to 10, 20 or 30 — this hand is dead.</p>
      </div>`;
    return;
  }

  const win = r.bullValue === 0;
  const comboHtml = r.combo.map(miniCard).join('');
  const pairHtml = r.pair.map(miniCard).join('');
  const flipBanner = r.flips.length
    ? `<div class="flip-banner">💡 Squeeze used: ${r.flips.map((f) => `<strong>${f.rank} → ${f.value}</strong>`).join(', ')} — using the other value gives a better hand than playing it straight.</div>`
    : '';

  resultEl.innerHTML = `
    <div class="result-card">
      <div class="bull-big ${win ? 'win' : ''}">${r.label}</div>
      <p class="bull-sub">${win ? 'Bull Bull — the best possible hand! 🎉' : `Your fighting value is ${r.bullValue}`}</p>
      <div class="breakdown">
        <div>
          <div class="group-label">The "10" (these make ${r.comboSum})</div>
          <div class="mini-cards">${comboHtml}</div>
        </div>
        <div>
          <div class="group-label">Fighting pair → ${r.pairSum} = ${r.label}</div>
          <div class="mini-cards">${pairHtml}</div>
        </div>
      </div>
      ${flipBanner}
    </div>`;
}

render();
