import { evaluateHand } from './solver.js';

let passed = 0, failed = 0;
function check(name, actual, expected) {
  const ok = actual === expected;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  ->  got ${actual}${ok ? '' : `, expected ${expected}`}`);
  ok ? passed++ : failed++;
}

// 1. Clean 牛牛: 10+J+Q = 30 (combo), pair 5+5 = 10 -> mod 0 -> 牛牛
check('niu-niu', evaluateHand(['10', 'J', 'Q', '5', '5']).label, '牛牛');

// 2. Flip REQUIRED to even form a bull: 6,6,6,A,A.
//    Base values give no multiple of 10. Treat one 6 as 3: 3+6+1 = 10 (combo),
//    pair = remaining 6 + A = 7 -> 牛7.
check('flip-required-has-bull', evaluateHand(['6', '6', '6', 'A', 'A']).hasBull, true);
check('flip-required-value',    evaluateHand(['6', '6', '6', 'A', 'A']).label, '牛7');

// 3. 3<->6 flip in a real hand: 3,3,4 -> 10 (combo), pair 9+9=18 -> 牛8
check('basic-3s', evaluateHand(['3', '3', '4', '9', '9']).label, '牛8');

// 4. No bull: 1,1,2,2,4 — no 3 cards reach a multiple of 10, no flexible cards
check('no-bull', evaluateHand(['A', 'A', '2', '2', '4']).hasBull, false);

// 5. Engine should MAXIMISE the pair. 10,10,10,8,9: combo three 10s = 30,
//    pair 8+9 = 17 -> mod 7 -> 牛7 (best available)
check('maximise-pair', evaluateHand(['10', '10', '10', '8', '9']).label, '牛7');

// 6. Flip used to IMPROVE the result, not just to qualify.
//    Hand 3,7,9,8,2: try to get the best bull.
//    combo {3,7,?}... explore — engine should find the max; assert it has a bull.
check('improve-has-bull', evaluateHand(['3', '7', '9', '8', '2']).hasBull, true);

// 7. Sanity: a face-card heavy hand. K,Q,J,10,10 -> any three tens = 30,
//    pair = two tens = 20 -> mod 0 -> 牛牛
check('all-tens', evaluateHand(['K', 'Q', 'J', '10', '10']).label, '牛牛');

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
