// ============================================================================
// 鬥牛 / Niu Niu / Gnau solver engine
// ----------------------------------------------------------------------------
// Rules implemented (verified against the Wikipedia "Gnau" article — the exact
// Malaysian variant — plus Baidu Baike and several casino rule sources):
//   - 5 cards in hand.
//   - Pick ANY 3 that sum to a multiple of 10 (10, 20 or 30) -> "the bull".
//   - The remaining 2 cards are the fighting pair; their value = (sum mod 10),
//     where 0 means 牛牛 (Bull Bull) — the best ordinary hand.
//   - If NO 3 cards can form a multiple of 10, the hand is dead ("no bull").
//   - Card points: A = 1, 2..10 = face value, J/Q/K = 10.
//   - LOCAL ("Gnau") TWIST: a "3" may score 3 OR 6, and a "6" may score 6 OR 3
//     (semi-wild). The engine tries every possibility for the strongest hand.
//
// EXTRA-WIN house rules (opt-in via `options.rules`) — these rank ABOVE 牛牛:
//   - 五小牛 (Five Small Bull): all 5 cards score <=5 and total <=10.
//   - 五花牛 (All Face / Five Flowers): all 5 cards are J/Q/K.
//   - 炸弹 (Bomb): four cards of the same rank.
//   - 对牛 (Double-Ox): the 2 fighting cards are a pair — when enabled the
//     engine prioritises forming one.
// ============================================================================

export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

const BASE_VALUE = {
  A: 1, '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7,
  '8': 8, '9': 9, '10': 10, J: 10, Q: 10, K: 10,
};

// A 3 can be 3 or 6; a 6 can be 6 or 3. Everything else is fixed.
function valueOptions(rank) {
  if (rank === '3' || rank === '6') return [3, 6];
  return [BASE_VALUE[rank]];
}

function chooseIndices(n, k) {
  const out = [];
  const pick = (start, acc) => {
    if (acc.length === k) { out.push(acc.slice()); return; }
    for (let i = start; i < n; i++) { acc.push(i); pick(i + 1, acc); acc.pop(); }
  };
  pick(0, []);
  return out;
}

function valueAssignments(cards) {
  let assignments = [[]];
  for (const card of cards) {
    const opts = valueOptions(card);
    const next = [];
    for (const partial of assignments) for (const v of opts) next.push([...partial, v]);
    assignments = next;
  }
  return assignments;
}

function countFlips(cards, values) {
  let flips = 0;
  for (let i = 0; i < cards.length; i++) {
    if ((cards[i] === '3' || cards[i] === '6') && values[i] !== BASE_VALUE[cards[i]]) flips++;
  }
  return flips;
}

// 牛牛 (pairMod 0) is best, so it scores 10; otherwise the bull value 1..9.
function bullScore(pairMod) { return pairMod === 0 ? 10 : pairMod; }

export function bullLabel(pairMod) { return pairMod === 0 ? '牛牛' : `牛${pairMod}`; }

// ---------------------------------------------------------------------------
// Extra-win (special) hand detectors
// ---------------------------------------------------------------------------
function detectFiveSmall(cards) {
  const ok = new Set(['A', '2', '3', '4', '5', '6']); // 6 allowed because it can score 3
  if (!cards.every((c) => ok.has(c))) return false;
  const minVal = { A: 1, '2': 2, '3': 3, '4': 4, '5': 5, '6': 3 };
  return cards.reduce((s, c) => s + minVal[c], 0) <= 10;
}

function detectAllFace(cards) {
  return cards.every((c) => c === 'J' || c === 'Q' || c === 'K');
}

function detectBomb(cards) {
  const counts = {};
  for (const c of cards) counts[c] = (counts[c] || 0) + 1;
  for (const r of Object.keys(counts)) if (counts[r] >= 4) return r;
  return null;
}

// Metadata the UI uses to render toggles. `tier` orders specials (higher wins).
export const EXTRA_RULES = [
  { id: 'fiveSmall', kind: 'whole', tier: 13, name: 'Five Small Bull', zh: '五小牛',
    desc: 'All 5 cards score ≤5 and total ≤10', detect: detectFiveSmall },
  { id: 'allFace', kind: 'whole', tier: 12, name: 'All Face', zh: '五花牛',
    desc: 'All 5 cards are J, Q or K', detect: detectAllFace },
  { id: 'bomb', kind: 'whole', tier: 11, name: 'Bomb', zh: '炸弹',
    desc: 'Four cards of the same rank', detect: detectBomb },
  { id: 'pair', kind: 'pair', tier: 0, name: 'Double-Ox (pair)', zh: '对牛',
    desc: 'Prefer a hand whose 2 fighting cards are a pair', detect: null },
];

function isBetter(best, cand, prioritizePairs) {
  if (!best) return true;
  if (prioritizePairs && cand.isPair !== best.isPair) return cand.isPair;
  if (cand.score !== best.score) return cand.score > best.score;
  return cand.flips < best.flips;
}

// Find the best bull configuration (optionally prioritising pairs).
function bestConfig(cards, prioritizePairs) {
  const assignments = valueAssignments(cards);
  const pairChoices = chooseIndices(5, 2);
  let best = null;
  let pairAvailable = false;

  for (const values of assignments) {
    for (const pairIdx of pairChoices) {
      const pairSet = new Set(pairIdx);
      const comboIdx = [0, 1, 2, 3, 4].filter((i) => !pairSet.has(i));
      const comboSum = comboIdx.reduce((s, i) => s + values[i], 0);
      if (comboSum % 10 !== 0) continue;

      const pairSum = pairIdx.reduce((s, i) => s + values[i], 0);
      const pairMod = pairSum % 10;
      const isPair = cards[pairIdx[0]] === cards[pairIdx[1]];
      if (isPair) pairAvailable = true;

      const cand = {
        score: bullScore(pairMod), flips: countFlips(cards, values), isPair,
        pairMod, pairSum, comboSum,
        combo: comboIdx.map((i) => ({ rank: cards[i], value: values[i] })),
        pair: pairIdx.map((i) => ({ rank: cards[i], value: values[i] })),
        flipCards: [0, 1, 2, 3, 4]
          .filter((i) => (cards[i] === '3' || cards[i] === '6') && values[i] !== BASE_VALUE[cards[i]])
          .map((i) => ({ rank: cards[i], value: values[i] })),
      };
      if (isBetter(best, cand, prioritizePairs)) best = cand;
    }
  }
  return { best, pairAvailable };
}

/**
 * Evaluate a 5-card hand.
 * @param {string[]} cards exactly 5 ranks
 * @param {{rules?: string[]}} options  enabled extra-win rule ids (see EXTRA_RULES)
 */
export function evaluateHand(cards, options = {}) {
  if (!Array.isArray(cards) || cards.length !== 5) {
    throw new Error('evaluateHand expects exactly 5 cards');
  }
  for (const c of cards) if (!(c in BASE_VALUE)) throw new Error(`Unknown card rank: ${c}`);

  const enabled = new Set(options.rules || []);
  const pairOn = enabled.has('pair');

  const { best, pairAvailable } = bestConfig(cards, pairOn);
  const straight = pairOn ? bestConfig(cards, false).best : best;

  // Whole-hand specials that this hand qualifies for.
  const qualified = EXTRA_RULES
    .filter((r) => r.kind === 'whole')
    .map((r) => ({ rule: r, detail: r.detect(cards) }))
    .filter((q) => q.detail);
  const enabledSpecials = qualified
    .filter((q) => enabled.has(q.rule.id))
    .sort((a, b) => b.rule.tier - a.rule.tier);
  const qualifiedOffSpecials = qualified
    .filter((q) => !enabled.has(q.rule.id))
    .map((q) => q.rule.id);

  const topSpecial = enabledSpecials[0] || null;

  const result = {
    hasBull: !!best,
    pairAvailable,
    qualifiedOffSpecials,
    outcome: topSpecial ? 'special' : best ? 'bull' : 'nobull',
    special: topSpecial
      ? { id: topSpecial.rule.id, name: topSpecial.rule.name, zh: topSpecial.rule.zh, desc: topSpecial.rule.desc, detail: topSpecial.detail }
      : null,
    label: best ? bullLabel(best.pairMod) : '无牛 (No Bull)',
  };

  if (best) {
    result.bullValue = best.pairMod;
    result.score = best.score;
    result.isPair = best.isPair;
    result.combo = best.combo;
    result.pair = best.pair;
    result.comboSum = best.comboSum;
    result.pairSum = best.pairSum;
    result.flips = best.flipCards;
    // Transparency: if prioritising the pair cost us a higher straight value.
    if (pairOn && best.isPair && straight && straight.score > best.score) {
      result.straightLabel = bullLabel(straight.pairMod);
    }
  }

  return result;
}
