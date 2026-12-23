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

  /** Do these cards cancel? Red and black must reach the same total, with any number on each side. */
  function isMatch(cards) {
    let balance = 0;
    for (const card of cards) balance += isRed(card) ? rankOf(card) : -rankOf(card);
    return cards.length > 0 && balance === 0;
  }

  /** Every legal match on the table, each as a sorted list of sources. */
  function findMatches(state) {
    const open = [];
    for (let s = 0; s <= JESTER; s++) {
      if (topCard(state, s) !== null) open.push(s);
    }
    // At most nine cards are showing, so every combination can simply be tried.
    const matches = [];
    for (let mask = 1; mask < 1 << open.length; mask++) {
      const sources = open.filter((_, i) => mask & (1 << i));
      if (isMatch(sources.map((s) => topCard(state, s)))) matches.push(sources);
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
    if (new Set(sources).size !== sources.length || cards.includes(null) || !isMatch(cards)) {
      throw new Error('Illegal match: ' + sources.join(','));
    }
    const next = clone(state);
    for (const s of sources) (s === JESTER ? next.jester : next.piles[s]).pop();
    return next;
  }

  return {
    WALLS, PILES, JESTER, WALL_HIDDEN, JESTER_LIMIT, DIFFICULTY,
    rankOf, suitOf, isRed, mulberry32, shuffledDeck, deal, topCard, isMatch,
    findMatches, canDraw, breachedWall, isWon, isLost, clone, draw, play,
  };
});
