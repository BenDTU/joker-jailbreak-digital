/*
 * Exhaustive search over one deal. It sees the face-down cards, so it answers
 * "can this position still be won?" with certainty (unless it hits the node limit).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'));
  else root.JJSolver = factory(root.JJEngine);
})(typeof self !== 'undefined' ? self : this, function (E) {
  'use strict';

  /**
   * A match that contains a smaller match can be played as two smaller ones with the same
   * result, so the search only needs the ones that cannot be split.
   */
  function unsplittable(matches) {
    const masks = matches.map((m) => m.reduce((bits, src) => bits | (1 << src), 0));
    return matches.filter((_, i) => !masks.some((other) => other !== masks[i] && (other & masks[i]) === other));
  }

  /** A move is 'draw' or a list of sources to match. */
  function solve(state, { limit = 400000 } = {}) {
    const dead = new Set();
    const path = [];
    let nodes = 0;
    let cutOff = false;

    // Heights of the eight piles, the draw position and the jester's stack identify a position.
    function key(s) {
      let k = 0;
      for (let i = 0; i < E.PILES; i++) k = k * 8 + s.piles[i].length;
      k = k * 16 + s.remainder.length;
      for (let i = 0; i < E.JESTER_LIMIT; i++) k = k * 64 + (i < s.jester.length ? s.jester[i] + 1 : 0);
      return k;
    }

    // Try matches that dig into the walls first; they reach a breach soonest.
    function weight(s, sources) {
      let w = 0;
      for (const src of sources) {
        if (src === E.JESTER) w += 6;
        else if (src < E.WALLS) w += 4 + (7 - s.piles[src].length);
        else w -= 1;
      }
      return w;
    }

    function search(s) {
      if (E.isWon(s)) return true;
      if (++nodes > limit) { cutOff = true; return false; }
      const k = key(s);
      if (dead.has(k)) return false;

      const moves = unsplittable(E.findMatches(s))
        .map((m) => [weight(s, m), m])
        .sort((a, b) => b[0] - a[0]);

      for (const [, sources] of moves) {
        const taken = sources.map((src) => (src === E.JESTER ? s.jester : s.piles[src]).pop());
        path.push(sources);
        const won = search(s);
        sources.forEach((src, i) => (src === E.JESTER ? s.jester : s.piles[src]).push(taken[i]));
        if (won) return true;
        path.pop();
        if (cutOff) return false;
      }

      if (E.canDraw(s)) {
        s.jester.push(s.remainder.pop());
        path.push('draw');
        const won = search(s);
        s.remainder.push(s.jester.pop());
        if (won) return true;
        path.pop();
        if (cutOff) return false;
      }

      dead.add(k);
      return false;
    }

    const won = search(E.clone(state));
    return {
      status: won ? 'winnable' : cutOff ? 'unknown' : 'dead',
      path: won ? path.slice() : null,
      nodes,
    };
  }

  return { solve };
});
