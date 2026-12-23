/*
 * Joker Jailbreak rules engine. Pure functions, no DOM.
 * Game design: Ramon Huiskamp (Roofkat), https://roofkat.itch.io/joker-jailbreak
 *
 * A card is an integer 0..51: suit = floor(id / 13), rank = id % 13 + 1.
 * Suits: 0 spades, 1 hearts, 2 clubs, 3 diamonds.
 * Sources: 0-3 walls (N, E, S, W), 4-7 corners (NE, SE, SW, NW), 8 the jester's stack.
 * The last element of every pile is its top card.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.JJEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const WALLS = 4;
  const PILES = 8;
  const JESTER = 8;
  const WALL_HIDDEN = 6;
  const JESTER_LIMIT = 3;
  /** Face-down cards per corner. The rules suggest changing this to set difficulty. */
  const DIFFICULTY = { hard: 1, standard: 2, easy: 3 };

  const rankOf = (card) => (card % 13) + 1;
  const suitOf = (card) => Math.floor(card / 13);
  const isRed = (card) => suitOf(card) % 2 === 1;

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffledDeck(seed) {
    const random = mulberry32(seed);
    const deck = Array.from({ length: 52 }, (_, i) => i);
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
  }

  function deal(seed, difficulty = 'standard') {
    const cornerHidden = DIFFICULTY[difficulty];
    if (cornerHidden === undefined) throw new Error('Unknown difficulty: ' + difficulty);
    const deck = shuffledDeck(seed);
    const piles = [];
    for (let i = 0; i < PILES; i++) {
      const size = (i < WALLS ? WALL_HIDDEN : cornerHidden) + 1;
      piles.push(deck.splice(0, size));
    }
    return { piles, jester: [], remainder: deck };
  }

  function topCard(state, source) {
    const pile = source === JESTER ? state.jester : state.piles[source];
    return pile.length ? pile[pile.length - 1] : null;
  }

  /**
   * 'complete'  one card of one colour equals the total of the other colour's cards
   * 'partial'   more cards could still complete it
   * 'invalid'   no additions could ever complete it
   */
  function classify(cards) {
    let reds = 0, blacks = 0, redSum = 0, blackSum = 0;
    for (const card of cards) {
      if (isRed(card)) { reds++; redSum += rankOf(card); }
      else { blacks++; blackSum += rankOf(card); }
    }
    if (reds === 0 || blacks === 0) return redSum + blackSum <= 13 ? 'partial' : 'invalid';
    if (redSum === blackSum && (reds === 1 || blacks === 1)) return 'complete';
    if (reds === 1 && blackSum < redSum) return 'partial';
    if (blacks === 1 && redSum < blackSum) return 'partial';
    return 'invalid';
  }

  /** Every legal match on the table, each as a sorted list of sources. */
  function findMatches(state) {
    const open = [];
    for (let s = 0; s <= JESTER; s++) {
      const card = topCard(state, s);
      if (card !== null) open.push({ s, card });
    }
    const seen = new Set();
    const matches = [];
    for (const single of open) {
      const others = open.filter((o) => isRed(o.card) !== isRed(single.card));
      const target = rankOf(single.card);
      (function pick(from, sum, chosen) {
        if (sum === target) {
          const sources = [single.s, ...chosen].sort((a, b) => a - b);
          const key = sources.join('');
          if (!seen.has(key)) { seen.add(key); matches.push(sources); }
          return;
        }
        for (let i = from; i < others.length; i++) {
          const next = sum + rankOf(others[i].card);
          if (next <= target) pick(i + 1, next, [...chosen, others[i].s]);
        }
      })(0, 0, []);
    }
    return matches;
  }

  const canDraw = (state) => state.remainder.length > 0 && state.jester.length < JESTER_LIMIT;

  /** Index of a cleared wall, or -1. */
  const breachedWall = (state) => state.piles.findIndex((p, i) => i < WALLS && p.length === 0);

  const isWon = (state) => breachedWall(state) !== -1 && state.jester.length === 0;

  const isLost = (state) => !isWon(state) && !canDraw(state) && findMatches(state).length === 0;

  const clone = (state) => ({
    piles: state.piles.map((p) => p.slice()),
    jester: state.jester.slice(),
    remainder: state.remainder.slice(),
  });

  function draw(state) {
    if (!canDraw(state)) throw new Error('Cannot draw');
    const next = clone(state);
    next.jester.push(next.remainder.pop());
    return next;
  }

  function play(state, sources) {
    const cards = sources.map((s) => topCard(state, s));
    if (new Set(sources).size !== sources.length || cards.includes(null) || classify(cards) !== 'complete') {
      throw new Error('Illegal match: ' + sources.join(','));
    }
    const next = clone(state);
    for (const s of sources) (s === JESTER ? next.jester : next.piles[s]).pop();
    return next;
  }

  return {
    WALLS, PILES, JESTER, WALL_HIDDEN, JESTER_LIMIT, DIFFICULTY,
    rankOf, suitOf, isRed, mulberry32, shuffledDeck, deal, topCard, classify,
    findMatches, canDraw, breachedWall, isWon, isLost, clone, draw, play,
  };
});
