# Joker Jailbreak

A playable version of **Joker Jailbreak**, the solitaire card game by
Ramon Huiskamp ([Roofkat](https://roofkat.itch.io/joker-jailbreak)), inspired by Tom Francis's Gridcannon.

## Play

Open `index.html` in a browser. There is no build step, no server and no network access needed.

## The look

A two-ink handbill: bone paper, black and vermilion, fat wood type. The game's black-against-red
rule is the print palette, face-down cards are brickwork so each wall visibly thins as you dig,
and every ending gets a rubber stamp.

## Rules as implemented

- One joker in the middle. Four **walls** of 6 face-down + 1 face-up, four **corners** of 2 + 1,
  and the other 12 cards form the **Remainder**.
- Cancel black cards against red cards with exactly the same total, with any number of cards on
  each side (black 6 against red 6; black 5 + black 1 against red 4 + red 2). A = 1, J = 11,
  Q = 12, K = 13. The rules sheet only shows one black card in its example; several on both sides
  follows how the designer plays in [this video](https://www.youtube.com/watch?v=CJHrj3WXCt4).
- Deal from the Remainder on to the jester at any time, at most three deep.
- Win by emptying a wall with nothing left on the jester. Corners do not count.
- Lose when nothing can be cancelled and nothing can be dealt.

Choices made where the rules sheet is silent:

- The Remainder is dealt blind from a face-down pile.
- Cards already on the jester stay there once the Remainder runs out.
- Difficulty uses the sheet's suggested alteration: 1 (hard), 2 (standard) or 3 (easy) hidden
  cards per corner.

## Extras

Undo, replay the same deal, escape statistics, and a **tip-off** from an inside man who can see
every face-down card: the solver searches the whole deal, so "no way out" means exactly that.
After a loss it can rewind you to the last position from which escape was possible.

Across 2,000 deals per difficulty, the solver found an escape in 99.7% of
deals at every difficulty. Those figures assume knowledge of every hidden card. Picking legal matches at
random, and dealing only when stuck, escaped in 25.4% (hard), 42.3% (standard)
and 61.0% (easy).

## Code

| File | Contents |
|---|---|
| `js/engine.js` | Rules, dealing, move generation (no DOM) |
| `js/solver.js` | Exhaustive search behind the tip-off |
| `js/art.js` | Inline SVG artwork |
| `js/ui.js` | Rendering and interaction |
| `css/` | Styles and embedded fonts (licences in `fonts/LICENSES.md`) |

```bash
npm test
```
