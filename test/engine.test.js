const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../js/engine.js');
const S = require('../js/solver.js');

// id = suit * 13 + rank - 1; suits: 0 spades, 1 hearts, 2 clubs, 3 diamonds
const card = (rank, suit) => suit * 13 + rank - 1;
const spade = (r) => card(r, 0);
const heart = (r) => card(r, 1);
const club = (r) => card(r, 2);
const diamond = (r) => card(r, 3);

const position = (tops, { jester = [], remainder = [] } = {}) => ({
  piles: Array.from({ length: 8 }, (_, i) => (tops[i] === undefined ? [] : [].concat(tops[i]))),
  jester,
  remainder,
});

test('setup follows the rules: walls 6+1, corners 2+1, Remainder 12', () => {
  const s = E.deal(1);
  assert.deepEqual(s.piles.map((p) => p.length), [7, 7, 7, 7, 3, 3, 3, 3]);
  assert.equal(s.remainder.length, 12);
  assert.equal(s.jester.length, 0);
  assert.equal(new Set([...s.piles.flat(), ...s.remainder]).size, 52);
});

test('difficulty changes only the corner stacks', () => {
  assert.equal(E.deal(1, 'hard').remainder.length, 16);
  assert.equal(E.deal(1, 'easy').remainder.length, 8);
});

test('a deal number always gives the same deal', () => {
  assert.deepEqual(E.deal(4821), E.deal(4821));
  assert.notDeepEqual(E.deal(4821), E.deal(4822));
});

test('black cancels red of the same total', () => {
  assert.equal(E.isMatch([spade(6), heart(6)]), true);
  assert.equal(E.isMatch([spade(6), heart(4), diamond(2)]), true);
  assert.equal(E.isMatch([heart(13), spade(6), club(7)]), true);
});

test('there can be several cards on both sides', () => {
  assert.equal(E.isMatch([spade(5), club(1), heart(4), diamond(2)]), true);
  assert.equal(E.isMatch([spade(13), club(2), heart(6), diamond(5), heart(4)]), true);
});

test('one colour alone, or unequal totals, never cancel', () => {
  assert.equal(E.isMatch([spade(6), club(6)]), false);
  assert.equal(E.isMatch([heart(6), diamond(4), diamond(2)]), false);
  assert.equal(E.isMatch([spade(3), club(5), heart(2), diamond(7)]), false);
  assert.equal(E.isMatch([]), false);
});

test('findMatches lists each legal match once', () => {
  const s = position([spade(6), heart(6), heart(4), diamond(2)]);
  assert.deepEqual(E.findMatches(s).map(String).sort(), ['0,1', '0,2,3']);
});

test('a two-against-two match can be found and played', () => {
  const s = position([spade(5), club(1), heart(4), diamond(2)]);
  assert.deepEqual(E.findMatches(s), [[0, 1, 2, 3]]);
  assert.equal(E.isWon(E.play(s, [0, 1, 2, 3])), true);
  assert.equal(S.solve(s).status, 'winnable');
});

test('playing a match turns up the cards beneath and leaves the old state alone', () => {
  const s = position([[spade(1), spade(6)], heart(6)]);
  const next = E.play(s, [0, 1]);
  assert.equal(E.topCard(next, 0), spade(1));
  assert.equal(E.topCard(s, 0), spade(6));
  assert.throws(() => E.play(s, [0]));
});

test('the Remainder stacks at most three deep on the jester', () => {
  let s = E.deal(2);
  for (let i = 0; i < 3; i++) s = E.draw(s);
  assert.equal(E.canDraw(s), false);
  assert.throws(() => E.draw(s));
});

test('an empty wall wins, an empty corner does not', () => {
  const corner = position([spade(1), spade(2), spade(3), spade(4)]);
  assert.equal(E.isWon(corner), false);
  const wall = position([undefined, spade(2), spade(3), spade(4)]);
  assert.equal(E.isWon(wall), true);
});

test('the jester cannot leave with cards on top', () => {
  const s = position([undefined, spade(2), spade(3), spade(4)], { jester: [heart(9)] });
  assert.equal(E.isWon(s), false);
});

test('lost when nothing matches and nothing can be dealt', () => {
  const stuck = position([spade(1), spade(2), spade(3), spade(4)]);
  assert.equal(E.isLost(stuck), true);
  assert.equal(E.isLost({ ...stuck, remainder: [heart(1)] }), false);
});

test('the solver agrees with a dead position', () => {
  const s = position([spade(1), spade(2), spade(3), spade(4)], { remainder: [club(9)] });
  assert.equal(S.solve(s).status, 'dead');
});

test("the solver's line really wins", () => {
  for (const difficulty of Object.keys(E.DIFFICULTY)) {
    for (let seed = 1; seed <= 100; seed++) {
      let s = E.deal(seed, difficulty);
      const result = S.solve(s);
      assert.notEqual(result.status, 'unknown');
      if (result.status !== 'winnable') continue;
      for (const move of result.path) s = move === 'draw' ? E.draw(s) : E.play(s, move);
      assert.equal(E.isWon(s), true, `${difficulty} deal ${seed}`);
    }
  }
});

test('the solver does not disturb the position it is given', () => {
  const s = E.deal(9);
  const before = E.clone(s);
  S.solve(s);
  assert.deepEqual(s, before);
});
