/* Board rendering and interaction. */
(function () {
  'use strict';

  const E = window.JJEngine;
  const S = window.JJSolver;
  const A = window.JJArt;

  const $ = (id) => document.getElementById(id);
  const board = $('board');
  const yard = $('yard');
  const verdict = $('verdict');
  const flight = $('flight');

  const GAME_KEY = 'jj.game.v1';
  const STATS_KEY = 'jj.stats.v1';
  const PLACE = ['north wall', 'east wall', 'south wall', 'west wall',
    'north-east corner', 'south-east corner', 'south-west corner', 'north-west corner', 'jester'];
  // Grid cell and the direction each stack grows: outwards from the jester.
  const CELLS = [
    [1, 0, 0, -1], [2, 1, 1, 0], [1, 2, 0, 1], [0, 1, -1, 0],
    [2, 0, 1, -1], [2, 2, 1, 1], [0, 2, -1, 1], [0, 0, -1, -1],
  ];
  const LAYER = 0.055; // thickness of one hidden card, as a share of card width
  const GAP = 0.11;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  let game;          // { seed, difficulty, moves, attempt }
  let history = [];  // state after each move; history[0] is the deal
  let selection = [];
  let hint = null;
  let armed = null;  // button waiting for a confirming second press
  let verdictTimer = 0;
  let drawnWidth = 0;

  const state = () => history[history.length - 1];
  const inProgress = () => game.moves.length > 0 && !E.isWon(state()) && !E.isLost(state());

  /* ---------- storage ---------- */

  function load(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch { return fallback; }
  }
  function save(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode: play on */ }
  }
  let stats = load(STATS_KEY, { attempts: 0, escapes: 0, streak: 0, best: 0 });

  function countAttempt() {
    if (game.attempt) return;
    game.attempt = 'open';
    stats.attempts++;
    save(STATS_KEY, stats);
  }
  function countEscape() {
    if (game.attempt === 'won') return;
    game.attempt = 'won';
    stats.escapes++;
    stats.streak++;
    stats.best = Math.max(stats.best, stats.streak);
    save(STATS_KEY, stats);
  }
  function abandonAttempt() {
    if (game && game.attempt === 'open') { stats.streak = 0; save(STATS_KEY, stats); }
  }

  /* ---------- game flow ---------- */

  const newSeed = () => 1 + Math.floor(Math.random() * 999999);
  const chosenDifficulty = () => document.querySelector('input[name=difficulty]:checked').value;

  function applyMove(s, move) {
    return move === 'draw' ? E.draw(s) : E.play(s, move);
  }

  function start(seed, difficulty, moves = [], attempt = null) {
    clearTimeout(verdictTimer);
    game = { seed, difficulty, moves: [], attempt };
    history = [E.deal(seed, difficulty)];
    for (const move of moves) {
      try { history.push(applyMove(state(), move)); } catch { break; }
      game.moves.push(move);
    }
    selection = [];
    hint = null;
    disarm();
    document.querySelector(`input[name=difficulty][value=${difficulty}]`).checked = true;
    verdict.hidden = true;
    save(GAME_KEY, game);
  }

  function deal(seed = newSeed(), difficulty = chosenDifficulty()) {
    abandonAttempt();
    start(seed, difficulty);
    render({ dealt: true });
    say(`Case No. ${seed}. Pick a card, or deal one from the Remainder.`);
  }

  function commit(move) {
    const before = state();
    const after = applyMove(before, move);
    countAttempt();

    const ghosts = move === 'draw' ? [] : move.map((s) => board.querySelector(`.card.top[data-source="${s}"]`)).filter(Boolean)
      .map((el) => ({ el: el.cloneNode(true), rect: el.getBoundingClientRect() }));
    const from = move === 'draw' ? $('remainder').querySelector('.back').getBoundingClientRect() : null;

    history.push(after);
    game.moves.push(move);
    selection = [];
    hint = null;
    disarm();
    if (E.isWon(after)) countEscape();
    save(GAME_KEY, game);

    render({ revealed: move === 'draw' ? [] : move, drawnFrom: from });
    toss(ghosts);
    narrate(before, after, move);
    judge(true);
  }

  function narrate(before, after, move) {
    if (E.isWon(after)) return say('The wall is down. The jester is out!');
    if (E.isLost(after)) return say('Nothing left to cancel, and nothing left to deal.');
    const wall = E.breachedWall(after);
    if (wall !== -1) return say(`The ${PLACE[wall]} is down! Now clear every card off the jester.`);
    if (move === 'draw') {
      const card = E.topCard(after, E.JESTER);
      return say(`Dealt the ${A.cardName(card)} on to the jester.`);
    }
    const total = move.reduce((sum, s) => sum + E.rankOf(E.topCard(before, s)), 0) / 2;
    const stuck = E.findMatches(after).length === 0;
    say(stuck ? `${total} cancelled. Nothing else matches: deal from the Remainder.` : `${total} cancelled.`);
  }

  function pick(source) {
    if (E.isWon(state()) || E.isLost(state())) return;
    hint = null;
    disarm();
    const at = selection.indexOf(source);
    if (at !== -1) {
      selection.splice(at, 1);
      render();
      return say(selection.length ? '' : 'Put back.');
    }

    const candidate = [...selection, source];
    const cards = candidate.map((s) => E.topCard(state(), s));
    const verdictOn = E.classify(cards);
    if (verdictOn === 'complete') return commit(candidate.slice().sort((a, b) => a - b));

    const matches = E.findMatches(state());
    const reachable = matches.some((m) => candidate.every((s) => m.includes(s)));
    const card = E.topCard(state(), source);
    const name = `${E.isRed(card) ? 'red' : 'black'} ${E.rankOf(card)}`;

    if (candidate.length > 1 && !reachable) {
      selection = [source];
      render({ shake: candidate.slice(0, -1) });
    } else {
      selection = candidate;
      render();
    }
    if (selection.length === 1 && !matches.some((m) => m.includes(source))) {
      say(`Nothing showing can cancel the ${name} yet.`);
    } else if (candidate.length > 1 && !reachable) {
      say(`Those don't add up. Holding the ${name} instead.`);
    } else {
      say(stillNeeded(selection.map((s) => E.topCard(state(), s))));
    }
  }

  /** What would finish the sum being held. */
  function stillNeeded(cards) {
    let red = 0, black = 0;
    for (const card of cards) {
      if (E.isRed(card)) red += E.rankOf(card);
      else black += E.rankOf(card);
    }
    if (!red) return `Holding black ${black}. Find ${black} in red.`;
    if (!black) return `Holding red ${red}. Find ${red} in black.`;
    return `${red < black ? 'Red' : 'Black'} is ${Math.abs(red - black)} short.`;
  }

  function doDraw() {
    if (E.isWon(state()) || E.isLost(state())) return;
    if (E.canDraw(state())) return commit('draw');
    say(state().remainder.length === 0
      ? 'The Remainder is spent.'
      : 'Three cards deep already. Cancel one before dealing another.');
  }

  function undo() {
    if (!game.moves.length || E.isWon(state())) return say(game.moves.length ? 'The jester is long gone.' : 'Nothing to undo yet.');
    rewind(game.moves.length - 1);
  }

  function rewind(length) {
    clearTimeout(verdictTimer);
    history.length = length + 1;
    game.moves.length = length;
    selection = [];
    hint = null;
    disarm();
    verdict.hidden = true;
    save(GAME_KEY, game);
    render();
    say(`Rewound to move ${length}.`);
  }

  /** Index of the latest earlier position from which escape was still possible, or -1. */
  function lastChance() {
    for (let i = history.length - 1; i >= 0; i--) {
      if (S.solve(history[i]).status === 'winnable') return i;
    }
    return -1;
  }

  function tipOff() {
    if (E.isWon(state()) || E.isLost(state())) return;
    selection = [];
    const result = S.solve(state());
    if (result.status === 'winnable') {
      hint = result.path[0];
      render();
      say(hint === 'draw'
        ? 'Inside man: “Deal one from the Remainder.”'
        : `Inside man: “${hint.map((s) => 'the ' + PLACE[s]).join(' and ')}.”`);
    } else if (result.status === 'dead') {
      const back = lastChance();
      render();
      say(back === -1
        ? 'Inside man: “This one was rigged from the start. No way out.”'
        : `Inside man: “No way out from here. Undo back to move ${back}.”`);
    } else {
      say('Inside man: “Too many ways this could go. I can’t tell.”');
    }
  }

  /** Two presses to throw away a game in progress. */
  function guard(button, action) {
    if (!inProgress() || armed === button) { disarm(); return action(); }
    disarm();
    armed = button;
    button.dataset.label = button.textContent;
    button.textContent = 'Sure?';
    button.classList.add('armed');
  }
  function disarm() {
    if (!armed) return;
    armed.textContent = armed.dataset.label;
    armed.classList.remove('armed');
    armed = null;
  }

  /* ---------- rendering ---------- */

  function say(text) { $('message').textContent = text; }

  function cardWidth() {
    const rect = yard.getBoundingClientRect();
    const layers = E.WALL_HIDDEN * LAYER;
    const wide = 3 + 2 * GAP + 2 * layers + 0.2;
    const tall = 1.4 * 3 + 2 * GAP + 2 * layers + 0.2;
    return Math.max(34, Math.floor(Math.min(rect.width / wide, rect.height / tall, 190)));
  }

  function size() {
    const w = cardWidth();
    drawnWidth = w;
    document.documentElement.style.setProperty('--w', w + 'px');
    return w;
  }

  function place(el, x, y) {
    el.style.left = x + 'px';
    el.style.top = y + 'px';
  }

  function element(tag, className, html) {
    const el = document.createElement(tag);
    el.className = className;
    if (html !== undefined) el.innerHTML = html;
    return el;
  }

  function render({ revealed = [], drawnFrom = null, shake = [], dealt = false } = {}) {
    const s = state();
    const w = size();
    const h = w * 1.4;
    const gap = w * GAP;
    const d = w * LAYER;
    const margin = E.WALL_HIDDEN * d;
    const won = E.isWon(s);
    const over = won || E.isLost(s);
    const focused = document.activeElement && document.activeElement.dataset.source;

    board.style.width = 3 * w + 2 * gap + 2 * margin + 'px';
    board.style.height = 3 * h + 2 * gap + 2 * margin + 'px';
    board.textContent = '';

    // Which cards could still join what is being held.
    const chalk = $('chalk').checked && selection.length > 0;
    const joinable = new Set();
    if (chalk) {
      for (const match of E.findMatches(s)) {
        if (selection.every((x) => match.includes(x))) match.forEach((x) => joinable.add(x));
      }
    }

    function topButton(source, card) {
      const el = element('button', `card face top ${E.isRed(card) ? 'red' : 'black'}`, A.cardFace(card));
      el.type = 'button';
      el.dataset.source = source;
      const selected = selection.includes(source);
      el.setAttribute('aria-pressed', selected);
      el.setAttribute('aria-label', `${A.cardName(card)}, on the ${PLACE[source]}`);
      el.classList.toggle('selected', selected);
      el.classList.toggle('tipped', Array.isArray(hint) && hint.includes(source));
      el.classList.toggle('dim', chalk && !selected && !joinable.has(source));
      el.classList.toggle('shake', shake.includes(source));
      el.style.setProperty('--tilt', (((card * 37) % 13) - 6) / 6 + 'deg');
      if (over) el.disabled = true;
      else el.addEventListener('click', () => pick(source));
      return el;
    }

    CELLS.forEach(([col, row, dx, dy], source) => {
      const pile = s.piles[source];
      const x = margin + col * (w + gap);
      const y = margin + row * (h + gap);
      const isWall = source < E.WALLS;

      if (!pile.length) {
        const gone = element('div', isWall ? 'breach' : 'empty',
          isWall ? A.rubble() + '<span>Breach!</span>' : '<span>Cleared</span>');
        place(gone, x, y);
        board.append(gone);
        return;
      }
      for (let k = pile.length - 1; k >= 1; k--) {
        const layer = element('div', 'card back');
        place(layer, x + dx * d * k, y + dy * d * k);
        if (dealt) deal_in(layer, source, pile.length - k);
        board.append(layer);
      }
      const top = topButton(source, pile[pile.length - 1]);
      place(top, x, y);
      if (dealt) deal_in(top, source, pile.length);
      if (revealed.includes(source)) top.classList.add('reveal');
      board.append(top);
      const count = element('span', 'count', pile.length);
      count.title = `${pile.length} cards left in this stack`;
      const reach = d * (pile.length - 1);
      place(count, x + w / 2 + dx * (w / 2 + reach - w * 0.03), y + h / 2 + dy * (h / 2 + reach - w * 0.03));
      board.append(count);
    });

    // The jester and whatever has been dealt on top of them.
    const cx = margin + w + gap;
    const cy = margin + h + gap;
    const cell = element('div', 'card jester-card', A.jester());
    cell.classList.toggle('crowded', s.jester.length > 0);
    cell.setAttribute('role', 'img');
    cell.setAttribute('aria-label', won ? 'The jester has escaped' : 'The jester, behind bars');
    place(cell, cx, cy);
    if (won) {
      const [, , dx, dy] = CELLS[E.breachedWall(s)];
      cell.classList.add('free');
      cell.style.setProperty('--run-x', dx * (w + gap + margin * 0.6) + 'px');
      cell.style.setProperty('--run-y', dy * (h + gap + margin * 0.6) + 'px');
    }
    if (hint === 'draw') cell.classList.add('tipped');
    board.append(cell);

    s.jester.forEach((card, i) => {
      const isTop = i === s.jester.length - 1;
      const el = isTop ? topButton(E.JESTER, card)
        : element('div', `card face under ${E.isRed(card) ? 'red' : 'black'}`, A.cardFace(card));
      el.classList.add('heaped');
      // Heaped low in the cell so the jester can still peer over the top.
      const x = cx + (i - (s.jester.length - 1) / 2) * w * 0.17;
      const y = cy + h * 0.27 + i * h * 0.012;
      place(el, x, y);
      board.append(el);
      if (isTop && drawnFrom) fly(el, drawnFrom);
    });

    if (focused !== undefined && focused !== null) {
      const again = board.querySelector(`button[data-source="${focused}"]`);
      if (again) again.focus({ preventScroll: true });
    }
    renderDesk();
  }

  function renderDesk() {
    const s = state();
    const over = E.isWon(s) || E.isLost(s);

    const pile = $('remainder');
    const left = s.remainder.length;
    const full = s.jester.length >= E.JESTER_LIMIT;
    pile.innerHTML =
      `<span class="deck${left ? '' : ' spent'}">${'<i class="card back"></i>'.repeat(Math.max(1, Math.min(4, Math.ceil(left / 3))))}</span>` +
      `<span class="label"><b>${left}</b> Remainder<small>${left === 0 ? 'spent' : full ? 'jester is full' : 'deal one <kbd>D</kbd>'}</small></span>`;
    pile.classList.toggle('blocked', !E.canDraw(s) || over);
    pile.classList.toggle('tipped', hint === 'draw');
    pile.setAttribute('aria-label', `Remainder, ${left} cards. Deal one on to the jester.`);

    // The sum being built.
    const held = selection.map((x) => E.topCard(s, x));
    const side = (red) => {
      const cards = held.filter((c) => E.isRed(c) === red);
      const total = cards.reduce((n, c) => n + E.rankOf(c), 0);
      return `<div class="side ${red ? 'red' : 'black'}"><b>${total || '–'}</b>` +
        `<span>${cards.length ? cards.map((c) => A.RANKS[c % 13] + A.suit(Math.floor(c / 13))).join(' + ') : red ? 'red' : 'black'}</span></div>`;
    };
    $('tally').innerHTML = side(false) + '<span class="versus">vs</span>' + side(true);
    $('tally').classList.toggle('holding', held.length > 0);

    $('undo').disabled = !game.moves.length || E.isWon(s);
    $('hint').disabled = over;
    $('stats').innerHTML = [['Escapes', stats.escapes], ['Attempts', stats.attempts], ['Streak', stats.streak], ['Best', stats.best]]
      .map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
    $('case').textContent = `Case No. ${game.seed}`;
  }

  /* ---------- motion ---------- */

  function deal_in(el, source, order) {
    el.classList.add('dealt');
    el.style.animationDelay = order * 45 + source * 18 + 'ms';
  }

  function toss(ghosts) {
    if (reducedMotion.matches) return;
    ghosts.forEach(({ el, rect }, i) => {
      el.classList.remove('selected', 'tipped', 'dim', 'reveal', 'dealt', 'heaped');
      el.removeAttribute('data-source');
      Object.assign(el.style, { left: rect.left + 'px', top: rect.top + 'px', width: rect.width + 'px', height: rect.height + 'px' });
      flight.append(el);
      const away = (rect.left + rect.width / 2 < window.innerWidth / 2 ? -1 : 1) * (60 + i * 30);
      const done = () => el.remove();
      el.animate([
        { transform: 'translate(0,0) rotate(0)', opacity: 1 },
        { transform: `translate(${away * 0.25}px,-28px) rotate(${away / 14}deg) scale(1.07)`, opacity: 1, offset: 0.3 },
        { transform: `translate(${away}px,120px) rotate(${away / 3}deg) scale(.8)`, opacity: 0 },
      ], { duration: 620, easing: 'cubic-bezier(.3,.1,.6,1)' }).finished.then(done, done);
    });
  }

  function fly(el, from) {
    if (reducedMotion.matches) return;
    const to = el.getBoundingClientRect();
    el.animate([
      { transform: `translate(${from.left - to.left}px,${from.top - to.top}px) rotate(-14deg)`, zIndex: 40 },
      { transform: 'translate(0,0) rotate(0)', zIndex: 40 },
    ], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }

  /* ---------- endings ---------- */

  function judge(justHappened) {
    const s = state();
    const won = E.isWon(s);
    if (!won && !E.isLost(s)) return;
    clearTimeout(verdictTimer);
    const delay = !justHappened || reducedMotion.matches ? 60 : won ? 1700 : 900;
    verdictTimer = setTimeout(() => showVerdict(won), delay);
  }

  function showVerdict(won) {
    const s = state();
    const dealt = game.moves.filter((m) => m === 'draw').length;
    let detail, extra = '';
    if (won) {
      detail = `Out through the ${PLACE[E.breachedWall(s)]} in ${game.moves.length} moves, with ${dealt} dealt from the Remainder.`;
    } else {
      const back = lastChance();
      detail = back === -1
        ? 'Small comfort: no order of play could have opened this one.'
        : `This deal could be beaten. The last chance slipped by after move ${back} of ${game.moves.length}.`;
      if (back !== -1) extra = `<button type="button" data-act="rewind" data-to="${back}" class="primary">Rewind to that moment</button>`;
    }
    verdict.className = won ? 'won' : 'lost';
    verdict.innerHTML =
      `<div class="bill" role="alertdialog" aria-labelledby="verdict-title">` +
      `<p class="kicker">${won ? 'Extra! Extra!' : 'By order of the Warden'}</p>` +
      `<h2 id="verdict-title" class="stamp">${won ? 'Escaped!' : 'No way out'}</h2>` +
      `<p>${detail}</p><p class="case">Case No. ${game.seed}</p>` +
      `<div class="buttons">${extra}<button type="button" data-act="new" class="${extra ? '' : 'primary'}">New deal</button>` +
      `<button type="button" data-act="restart">Same deal</button>` +
      `<button type="button" data-act="look">Look at the yard</button></div></div>`;
    verdict.hidden = false;
    verdict.querySelector('button').focus({ preventScroll: true });
  }

  /* ---------- wiring ---------- */

  verdict.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    const act = button.dataset.act;
    if (act === 'new') deal();
    else if (act === 'restart') deal(game.seed, game.difficulty);
    else if (act === 'rewind') rewind(Number(button.dataset.to));
    else verdict.hidden = true;
  });
  $('remainder').addEventListener('click', doDraw);
  $('undo').addEventListener('click', () => { disarm(); undo(); });
  $('hint').addEventListener('click', () => { disarm(); tipOff(); });
  $('new').addEventListener('click', () => guard($('new'), () => deal()));
  $('restart').addEventListener('click', () => guard($('restart'), () => deal(game.seed, game.difficulty)));
  $('rules-open').addEventListener('click', () => $('rules').showModal());
  $('chalk').addEventListener('change', () => render());
  document.querySelectorAll('input[name=difficulty]').forEach((input) => input.addEventListener('change', () => {
    if (inProgress()) say(`${input.value[0].toUpperCase() + input.value.slice(1)} applies from the next deal.`);
    else deal();
  }));

  document.addEventListener('keydown', (event) => {
    if (event.metaKey || event.altKey || $('rules').open) return;
    const key = event.key.toLowerCase();
    if (key === 'd') doDraw();
    else if (key === 'u' || (event.ctrlKey && key === 'z')) { event.preventDefault(); undo(); }
    else if (event.ctrlKey) return;
    else if (key === 'h') tipOff();
    else if (key === 'escape') { selection = []; hint = null; disarm(); render(); say(''); }
  });

  new ResizeObserver(() => { if (game && cardWidth() !== drawnWidth) render(); }).observe(yard);

  function boot(carried) {
    const saved = carried && carried.seed ? carried : load(GAME_KEY, null);
    if (saved && saved.seed && saved.difficulty in E.DIFFICULTY && Array.isArray(saved.moves)) {
      start(saved.seed, saved.difficulty, saved.moves, saved.attempt || null);
      render();
      say(game.moves.length ? 'Picking up where you left off.' : 'Pick a card, or deal one from the Remainder.');
      judge(false);
    } else {
      deal();
    }
  }

  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => game);
  if (hot && hot.ready) hot.ready(boot);
  else boot(hot && hot.data);
})();
