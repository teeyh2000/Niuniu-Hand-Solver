import { evaluateHand, RANKS, EXTRA_RULES } from './solver.js';
import { openCamera } from './camera.js';

const FLEX = new Set(['3', '6']);
const HAND_SIZE = 5;

let hand = []; // array of rank strings, max 5

const slotsEl = document.getElementById('slots');
const ranksEl = document.getElementById('ranks');
const rulesEl = document.getElementById('rules');
const resultEl = document.getElementById('result');

// ---- Build the rank picker once ----
for (const rank of RANKS) {
  const b = document.createElement('button');
  b.className = 'rank-btn' + (FLEX.has(rank) ? ' flex' : '');
  b.textContent = rank;
  b.type = 'button';
  b.addEventListener('click', () => addCard(rank));
  ranksEl.appendChild(b);
}

// ---- Build the house-rule toggles once (all opt-in / off by default) ----
for (const rule of EXTRA_RULES) {
  const label = document.createElement('label');
  label.className = 'rule';
  label.innerHTML =
    `<input type="checkbox" data-rule="${rule.id}" />` +
    `<span class="rule-text"><span class="rule-zh">${rule.zh}</span> ` +
    `<span class="rule-name">${rule.name}</span>` +
    `<span class="rule-desc">${rule.desc}</span></span>`;
  rulesEl.appendChild(label);
}
rulesEl.addEventListener('change', render);

function getEnabledRules() {
  return [...rulesEl.querySelectorAll('input:checked')].map((i) => i.dataset.rule);
}

function addCard(rank) {
  if (hand.length >= HAND_SIZE) return;
  hand.push(rank);
  render();
}
function removeCard(index) { hand.splice(index, 1); render(); }
function clearHand() { hand = []; render(); }

document.getElementById('clearBtn').addEventListener('click', clearHand);
document.getElementById('scanBtn').addEventListener('click', () => {
  openCamera((ranks) => { hand = ranks.slice(0, HAND_SIZE); render(); });
});

// ---- Rendering ----
function render() {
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
  const full = hand.length >= HAND_SIZE;
  ranksEl.querySelectorAll('.rank-btn').forEach((b) => { b.disabled = full; });
  renderResult();
}

function miniCard({ rank, value }) {
  const flipped = FLEX.has(rank) && Number(value) !== (rank === '3' ? 3 : 6);
  return `<div class="mini">${rank}${flipped ? `<span class="flipnote">as ${value}</span>` : ''}</div>`;
}

function breakdownHtml(r) {
  return `
    <div class="breakdown">
      <div>
        <div class="group-label">The "10" (these make ${r.comboSum})</div>
        <div class="mini-cards">${r.combo.map(miniCard).join('')}</div>
      </div>
      <div>
        <div class="group-label">Fighting pair → ${r.pairSum} = ${r.label}</div>
        <div class="mini-cards">${r.pair.map(miniCard).join('')}</div>
      </div>
    </div>`;
}

function flipBannerHtml(r) {
  if (!r.flips || !r.flips.length) return '';
  return `<div class="flip-banner">💡 Squeeze used: ${r.flips
    .map((f) => `<strong>${f.rank} → ${f.value}</strong>`)
    .join(', ')} — using the other value gives a better hand than playing it straight.</div>`;
}

function hintsHtml(r) {
  const enabled = new Set(getEnabledRules());
  const lines = [];
  if (r.pairAvailable && !enabled.has('pair') && r.outcome !== 'special') {
    lines.push('A <strong>pair</strong> is available — tick <strong>对牛 (Double-Ox)</strong> below to prioritise it.');
  }
  for (const id of r.qualifiedOffSpecials || []) {
    const rule = EXTRA_RULES.find((x) => x.id === id);
    lines.push(`You qualify for <strong>${rule.zh} (${rule.name})</strong> — tick it below if your table honours it.`);
  }
  if (!lines.length) return '';
  return `<div class="hints">${lines.map((h) => `<div class="hint-line">💡 ${h}</div>`).join('')}</div>`;
}

function renderResult() {
  if (hand.length < HAND_SIZE) {
    const n = HAND_SIZE - hand.length;
    resultEl.innerHTML = `<div class="result-card"><p class="bull-sub">Add ${n} more card${n === 1 ? '' : 's'} to see your best hand.</p></div>`;
    return;
  }

  const r = evaluateHand(hand, { rules: getEnabledRules() });
  const hints = hintsHtml(r);

  // --- Special (extra-win) hand ---
  if (r.outcome === 'special') {
    const s = r.special;
    const detail = s.id === 'bomb' ? ` (four ${s.detail}s)` : '';
    resultEl.innerHTML = `
      <div class="result-card special">
        <div class="special-tag">⭐ EXTRA WIN</div>
        <div class="bull-big win">${s.zh}</div>
        <p class="bull-sub">${s.name}${detail} — ${s.desc}. Beats a normal 牛牛.</p>
        ${r.hasBull ? breakdownHtml(r) : ''}
        ${flipBannerHtml(r)}
        ${hints}
      </div>`;
    return;
  }

  // --- No bull ---
  if (r.outcome === 'nobull') {
    resultEl.innerHTML = `
      <div class="result-card">
        <div class="bull-dead">无牛 · No Bull</div>
        <p class="bull-sub">No 3 cards can add up to 10, 20 or 30 — this hand is dead.</p>
        ${hints}
      </div>`;
    return;
  }

  // --- Normal bull ---
  const win = r.bullValue === 0;
  const pairBadge = r.isPair ? `<div class="pair-badge">对牛 · Double-Ox (pair)</div>` : '';
  const straightNote = r.straightLabel
    ? `<p class="bull-sub small">Prioritising the pair — your straight max would be ${r.straightLabel}.</p>`
    : '';
  resultEl.innerHTML = `
    <div class="result-card">
      <div class="bull-big ${win ? 'win' : ''}">${r.label}</div>
      <p class="bull-sub">${win ? 'Bull Bull — the best ordinary hand! 🎉' : `Your fighting value is ${r.bullValue}`}</p>
      ${pairBadge}
      ${straightNote}
      ${breakdownHtml(r)}
      ${flipBannerHtml(r)}
      ${hints}
    </div>`;
}

render();
