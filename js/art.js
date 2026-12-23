/* All artwork is drawn here as inline SVG. */
(function (root) {
  'use strict';

  const SUITS = [
    // spade, heart, club, diamond on a 100x100 field
    'M50 4C62 24 94 38 94 62c0 15-11 24-23 24-8 0-14-3-17-9 1 9 5 15 12 19H34c7-4 11-10 12-19-3 6-9 9-17 9C17 86 6 77 6 62 6 38 38 24 50 4z',
    'M50 92C38 72 4 58 4 32 4 17 15 7 28 7c10 0 19 6 22 16C53 13 62 7 72 7c13 0 24 10 24 25 0 26-34 40-46 60z',
    'M50 5a20 20 0 0 1 17 31c3-2 7-3 10-3a20 20 0 1 1-20 30c0 16 3 26 11 32H32c8-6 11-16 11-32a20 20 0 1 1-10-27A20 20 0 0 1 50 5z',
    'M50 3c11 18 24 33 38 47-14 14-27 29-38 47C39 79 26 64 12 50 26 36 39 21 50 3z',
  ];
  const SUIT_NAMES = ['spades', 'hearts', 'clubs', 'diamonds'];
  const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const RANK_NAMES = ['ace', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'jack', 'queen', 'king'];

  const suit = (s, cls = '') =>
    `<svg class="suit ${cls}" viewBox="0 0 100 100" aria-hidden="true"><path d="${SUITS[s]}"/></svg>`;

  // Court emblems: a gaoler's key, a coronet, a crown.
  const EMBLEMS = {
    J: '<circle cx="11" cy="15" r="7" fill="none" stroke="currentColor" stroke-width="4"/><path d="M18 13h20v10h-5v-6h-3v6h-5v-6h-7z"/>',
    Q: '<path d="M4 25 7 8l8 9 5-13 5 13 8-9 3 17z"/><circle cx="7" cy="6" r="3"/><circle cx="20" cy="3" r="3"/><circle cx="33" cy="6" r="3"/>',
    K: '<path d="M3 26 4 6l9 10 7-14 7 14 9-10 1 20z"/><rect x="3" y="27" width="34" height="3"/>',
  };

  function cardFace(id) {
    const s = Math.floor(id / 13);
    const rank = id % 13 + 1;
    const label = RANKS[rank - 1];
    const worth = label === 'A' || rank > 10 ? `<span class="worth">${rank}</span>` : '';
    const emblem = EMBLEMS[label] ? `<svg class="emblem" viewBox="0 0 40 30" aria-hidden="true">${EMBLEMS[label]}</svg>` : '';
    return `<span class="index"><b>${label}</b>${suit(s)}</span>${emblem}` +
      `<span class="big${label === '10' ? ' wide' : ''}">${label}</span>${suit(s, 'pip')}${worth}`;
  }

  const cardName = (id) => `${RANK_NAMES[id % 13]} of ${SUIT_NAMES[Math.floor(id / 13)]}`;

  function rays(cx, cy, count, radius) {
    let d = '';
    for (let i = 0; i < count; i += 2) {
      const a = (i / count) * Math.PI * 2;
      const b = ((i + 1) / count) * Math.PI * 2;
      d += `M${cx} ${cy}L${(cx + radius * Math.cos(a)).toFixed(1)} ${(cy + radius * Math.sin(a)).toFixed(1)}` +
        `L${(cx + radius * Math.cos(b)).toFixed(1)} ${(cy + radius * Math.sin(b)).toFixed(1)}Z`;
    }
    return d;
  }

  const bell = (x, y) =>
    `<g transform="translate(${x} ${y})"><circle r="5.2" class="gold" stroke-width="1.6"/>` +
    `<path d="M-5 0H5" class="line" stroke-width="1.2"/><circle cy="2.6" r="1.3" class="fill-ink"/></g>`;

  function jester() {
    const collar = [];
    for (let i = 0; i < 7; i++) {
      const x = 20 + i * 10;
      const cls = i % 2 ? 'fill-ink' : 'fill-red';
      const tipX = 50 + (i - 3) * 14;
      const tipY = 112 - Math.abs(i - 3) * 2.4;
      collar.push(`<path class="${cls} edge" d="M${x - 5} 90Q${x} 86 ${x + 5} 90L${tipX} ${tipY}Z"/>`);
      collar.push(`<circle cx="${tipX}" cy="${tipY}" r="2.6" class="gold" stroke-width="1"/>`);
    }
    const stripes = [108, 118, 128, 138].map((y) => `<rect x="24" y="${y}" width="52" height="5" class="fill-ink"/>`).join('');
    const bars = [13, 30, 70, 87].map((x) =>
      `<rect x="${x - 3}" y="-2" width="6" height="144" class="fill-ink"/><rect x="${x - 1.6}" y="-2" width="1.1" height="144" class="fill-paper" opacity=".55"/>`).join('');
    const fist = (x) =>
      `<g transform="translate(${x} 113)"><rect x="-7.5" y="-8" width="15" height="16" rx="6" class="fill-paper edge"/>` +
      `<path d="M-7-3H5M-7 1.5H5M-7 6H4" class="line" stroke-width="1.1"/></g>`;

    return `<svg class="jester" viewBox="0 0 100 140" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="100" height="140" class="fill-paper"/>
      <path d="${rays(50, 68, 36, 110)}" class="fill-red" opacity=".3"/>
      <path d="M24 142V106q26-16 52 0v36z" class="fill-paper edge"/>${stripes}
      <g class="head">
        <path class="fill-red edge" d="M31 57C26 36 12 33 7 47c9-3 14 4 15 21z"/>
        <path class="fill-red edge" d="M69 57c5-21 19-24 24-10-9-3-14 4-15 21z"/>
        <path class="fill-ink edge" d="M31 57C32 34 40 17 57 12c12-2 17 6 16 14-6-7-13-5-12 3 7 8 9 17 8 28z"/>
        <path class="fill-paper" d="M40 40l5-9 5 9-5 9zM53 46l4-7 4 7-4 7z"/>
        ${bell(7.5, 49)}${bell(92.5, 49)}${bell(73.5, 28)}
        <path class="fill-paper edge" d="M29 57q21-9 42 0c3 24-7 37-21 37S26 81 29 57z"/>
        <path class="fill-ink" d="M40 56l5 11-5 11-5-11zM60 56l5 11-5 11-5-11z"/>
        <ellipse cx="40" cy="67" rx="5.2" ry="3.4" class="fill-paper"/><ellipse cx="60" cy="67" rx="5.2" ry="3.4" class="fill-paper"/>
        <circle cx="41" cy="67.5" r="2.1" class="fill-ink"/><circle cx="61" cy="67.5" r="2.1" class="fill-ink"/>
        <path d="M33 60q6-6 13-2M67 60q-6-6-13-2" class="line" stroke-width="1.8" fill="none"/>
        <circle cx="34" cy="78" r="3.6" class="fill-red"/><circle cx="66" cy="78" r="3.6" class="fill-red"/>
        <circle cx="50" cy="74.5" r="3.4" class="fill-red edge"/>
        <path class="fill-ink" d="M37 80q13 5 26 0-3 12-13 12T37 80z"/>
        <path class="fill-paper" d="M40 81.8q10 3 20 0l-1.6 3.4q-8.4 2-16.8 0z"/>
      </g>
      ${collar.join('')}
      <g class="bars">${bars}
        <rect x="-2" y="20" width="104" height="6" class="fill-ink"/><rect x="-2" y="124" width="104" height="6" class="fill-ink"/>
        ${[13, 30, 70, 87].map((x) => `<circle cx="${x}" cy="23" r="1.5" class="fill-paper"/><circle cx="${x}" cy="127" r="1.5" class="fill-paper"/>`).join('')}
      </g>
      <g class="fists">${fist(30)}${fist(70)}</g>
    </svg>`;
  }

  function rubble() {
    const bricks = [[8, 98, -18], [34, 112, 9], [62, 104, 24], [20, 122, -4], [70, 124, -14], [48, 126, 6], [44, 100, -31], [14, 14, 28], [72, 18, -22]];
    return `<svg class="rubble" viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden="true">${bricks
      .map(([x, y, r]) => `<rect x="${x}" y="${y}" width="18" height="9" transform="rotate(${r} ${x + 9} ${y + 4})"/>`).join('')}</svg>`;
  }

  root.JJArt = { suit, cardFace, cardName, jester, rubble, rays, RANKS };
})(window);
