import { evaluateHand } from './solver.js';

let passed = 0, failed = 0;
function check(name, actual, expected) {
  const ok = actual === expected;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  ->  got ${actual}${ok ? '' : `, expected ${expected}`}`);
  ok ? passed++ : failed++;
}

// ---- Core bull rules (no extra rules enabled) ----
check('niu-niu', evaluateHand(['10', 'J', 'Q', '5', '5']).label, '牛牛');
check('flip-required-has-bull', evaluateHand(['6', '6', '6', 'A', 'A']).hasBull, true);
check('flip-required-value', evaluateHand(['6', '6', '6', 'A', 'A']).label, '牛7');
check('basic-3s', evaluateHand(['3', '3', '4', '9', '9']).label, '牛8');
check('no-bull', evaluateHand(['A', 'A', '2', '2', '4']).hasBull, false);
check('maximise-pair', evaluateHand(['10', '10', '10', '8', '9']).label, '牛7');
check('all-tens', evaluateHand(['K', 'Q', 'J', '10', '10']).label, '牛牛');

// ---- Extra-win specials are OFF by default ----
check('bomb-off-by-default', evaluateHand(['7', '7', '7', '7', '2']).outcome, 'nobull');
check('bomb-flagged-as-available', evaluateHand(['7', '7', '7', '7', '2']).qualifiedOffSpecials.includes('bomb'), true);
check('allface-off-by-default', evaluateHand(['J', 'Q', 'K', 'J', 'Q']).outcome, 'bull');

// ---- Specials when enabled ----
check('bomb-on', evaluateHand(['7', '7', '7', '7', '2'], { rules: ['bomb'] }).special?.id, 'bomb');
check('allface-on', evaluateHand(['J', 'Q', 'K', 'J', 'Q'], { rules: ['allFace'] }).special?.id, 'allFace');
check('fivesmall-on', evaluateHand(['A', 'A', '2', '3', 'A'], { rules: ['fiveSmall'] }).special?.id, 'fiveSmall');

// 五小牛 must respect the total<=10 cap (these small cards total 1+1+5+5+4=16 -> NOT five-small)
check('fivesmall-respects-cap', evaluateHand(['A', 'A', '5', '5', '4'], { rules: ['fiveSmall'] }).special, null);

// Higher special wins when several are enabled (all-face beats bomb)
check('special-priority', evaluateHand(['K', 'K', 'K', 'K', 'J'], { rules: ['bomb', 'allFace'] }).special?.id, 'allFace');

// ---- Double-Ox (pair) ----
check('pair-detected', evaluateHand(['2', '2', '10', 'J', 'Q'], { rules: ['pair'] }).isPair, true);
check('pair-value', evaluateHand(['2', '2', '10', 'J', 'Q'], { rules: ['pair'] }).label, '牛4');

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
