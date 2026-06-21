// ============================================================================
// 鬥牛 / Niu Niu solver engine
// ----------------------------------------------------------------------------
// Rules implemented (confirmed with the user):
//   - 5 cards in hand.
//   - Pick ANY 3 that sum to a multiple of 10 (10, 20 or 30) -> "the combo".
//   - The remaining 2 cards are the fighting pair; their value = (sum mod 10),
//     where 0 means 牛牛 (Bull Bull) — the best possible hand.
//   - If NO 3 cards can form a multiple of 10, the hand is dead ("no bull").
//   - Card points: A = 1, 2..10 = face value, J/Q/K = 10.
//   - LOCAL TWIST: a "3" may be counted as 3 OR 6, and a "6" may be counted as
//     6 OR 3 — independently, wherever the card sits. The engine tries every
//     possibility and returns your best achievable hand.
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

// All ways to choose `k` of the indices 0..n-1.
function chooseIndices(n, k) {
  const out = [];
  const pick = (start, acc) => {
    if (acc.length === k) { out.push(acc.slice()); return; }
    for (let i = start; i < n; i++) { acc.push(i); pick(i + 1, acc); acc.pop(); }
  };
  pick(0, []);
  return out;
}

// Cartesian product of each card's value options -> every assignment of values.
function valueAssignments(cards) {
  let assignments = [[]];
  for (const card of cards) {
    const opts = valueOptions(card);
    const next = [];
    for (const partial of assignments) {
      for (const v of opts) next.push([...partial, v]);
    }
    assignments = next;
  }
  return assignments;
}

// How "natural" an assignment is: a flip = using a 3 as 6 or a 6 as 3.
// Fewer flips -> easier for a human to read, so we prefer it on ties.
function countFlips(cards, values) {
  let flips = 0;
  for (let i = 0; i < cards.length; i++) {
    if ((cards[i] === '3' || cards[i] === '6') && values[i] !== BASE_VALUE[cards[i]]) flips++;
  }
  return flips;
}

// Score used for ranking hands: 牛牛 (pairMod 0) is best, so it scores 10;
// otherwise the bull value itself (1..9). Higher = better.
function bullScore(pairMod) {
  return pairMod === 0 ? 10 : pairMod;
}

export function bullLabel(pairMod) {
  return pairMod === 0 ? '牛牛' : `牛${pairMod}`;
}

/**
 * Evaluate a 5-card hand and return the best achievable result.
 * @param {string[]} cards exactly 5 ranks, each one of RANKS
 * @returns {{
 *   hasBull: boolean,
 *   bullValue: number,        // 0..9 (0 = 牛牛); only meaningful if hasBull
 *   score: number,            // 1..10 ranking score (10 = 牛牛)
 *   label: string,            // e.g. "牛牛", "牛7", or "无牛 (No Bull)"
 *   combo: {rank:string, value:number}[],  // the 3 cards that make the 10
 *   pair:  {rank:string, value:number}[],  // the 2 fighting cards
 *   comboSum: number,         // 10, 20 or 30
 *   pairSum: number,          // raw sum of the 2 fighting cards
 *   flips: {rank:string, value:number}[]   // cards used at their flipped value
 * } | {hasBull:false, label:string}}
 */
export function evaluateHand(cards) {
  if (!Array.isArray(cards) || cards.length !== 5) {
    throw new Error('evaluateHand expects exactly 5 cards');
  }
  for (const c of cards) {
    if (!(c in BASE_VALUE)) throw new Error(`Unknown card rank: ${c}`);
  }

  const assignments = valueAssignments(cards);   // <=32
  const pairChoices = chooseIndices(5, 2);        // 10 ways to pick the fighting pair

  let best = null;

  for (const values of assignments) {
    for (const pairIdx of pairChoices) {
      const pairSet = new Set(pairIdx);
      const comboIdx = [0, 1, 2, 3, 4].filter((i) => !pairSet.has(i));

      const comboSum = comboIdx.reduce((s, i) => s + values[i], 0);
      // Combo must be a positive multiple of 10 (3 cards => 3..30 => 10/20/30).
      if (comboSum % 10 !== 0) continue;

      const pairSum = pairIdx.reduce((s, i) => s + values[i], 0);
      const pairMod = pairSum % 10;
      const score = bullScore(pairMod);
      const flips = countFlips(cards, values);

      // Prefer: higher score, then fewer flips (more natural / easier to read).
      const better =
        !best ||
        score > best.score ||
        (score === best.score && flips < best.flips);

      if (better) {
        best = {
          score, flips, pairMod, pairSum, comboSum,
          combo: comboIdx.map((i) => ({ rank: cards[i], value: values[i] })),
          pair: pairIdx.map((i) => ({ rank: cards[i], value: values[i] })),
          flipCards: [0, 1, 2, 3, 4]
            .filter((i) => (cards[i] === '3' || cards[i] === '6') && values[i] !== BASE_VALUE[cards[i]])
            .map((i) => ({ rank: cards[i], value: values[i] })),
        };
      }
    }
  }

  if (!best) {
    return { hasBull: false, label: '无牛 (No Bull)' };
  }

  return {
    hasBull: true,
    bullValue: best.pairMod,
    score: best.score,
    label: bullLabel(best.pairMod),
    combo: best.combo,
    pair: best.pair,
    comboSum: best.comboSum,
    pairSum: best.pairSum,
    flips: best.flipCards,
  };
}
