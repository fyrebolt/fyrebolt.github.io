# Drift — `/game/`

A game about losing control of your own cursor. The player-facing description
lives in the [root README](../../README.md#-drift-game); this file is for
whoever has to change the code.

Entry point: [`GameApp.tsx`](GameApp.tsx), which the iPad opens at `/game/`. Its entry is
in [`src/os/apps.ts`](../os/apps.ts), and its page,
[`game/index.html`](../../game/index.html), is the `game` input in
[`vite.config.ts`](../../vite.config.ts).

## The one idea

**Nothing in the simulation knows what a pixel is.**

The arena is exactly `1.0` unit tall and `aspect` units wide. Every radius,
speed, force and line weight below is in those units, and in seconds. Only two
files convert:

- [`pointer.ts`](pointer.ts) divides incoming mouse deltas by the arena's
  on-screen height, turning "17 pixels" into "0.038 of the arena".
- [`render.ts`](render.ts) sets one transform per frame so `1.0` maps to that
  same height, then draws in units.

The payoff is that a sweep across the arena always crosses the arena, at any
window size — difficulty doesn't change with the viewport, and resizing
mid-run isn't an exploit. If you find yourself writing a pixel value anywhere
else, that's the bug.

The one deliberate exception is canvas text (the floating `+120` pops), which
is drawn in a separate pass under an identity-ish transform because sub-pixel
font sizes rasterise badly.

## Module map

| File | Owns |
| --- | --- |
| [`pointer.ts`](pointer.ts) | Pointer Lock, ratio deltas, the unlocked fallback. Accumulates; never interprets. |
| [`warps.ts`](warps.ts) | The warp catalogue and `transformDelta` — the pure linear part of the lie. |
| [`engine.ts`](engine.ts) | The rAF loop, integration, spawning, warp scheduling, collisions, scoring. |
| [`render.ts`](render.ts) | All drawing. Reads state, mutates nothing. |
| [`types.ts`](types.ts) | Shared shapes, plus `HUNTER_GRACE` (the one constant the engine and renderer must agree on). |
| [`sfx.ts`](sfx.ts) | Oscillators and envelopes. No audio files anywhere. |
| [`tutorial.ts`](tutorial.ts) | The lesson catalogue — order, teaching copy, and which lessons bring a hunter. Data only. |
| [`GameApp.tsx`](GameApp.tsx) / [`game.css`](game.css) | HUD, overlays, mute. The frame round them, the title card and the pause card are [`GameScreen`](../ios/GameScreen.tsx)'s, which all three games share. |

### Why React never sees a frame

The engine drives everything at display rate and hands React only:

- `onHud(snapshot)` — throttled to 10 Hz, and forced on discrete changes
  (phase, hit, wave, warp).
- `onTick(fraction)` — called every frame, written straight to the timer bar's
  `transform` through a ref.

So there is no reconciliation in the hot path. Keep it that way: if you need a
new per-frame readout, write it to a ref, don't add state.

### When it isn't in front

An app on the iPad stays mounted when you leave it, so the loop has to be told.
`setActive(false)` pauses the run and stops drawing; `setActive(true)` starts drawing
again, still paused. Anything that listens to `window` has to ask `useAppActive()`
first, or it will be answering keys meant for another app.

The canvas is sized from `clientWidth` / `clientHeight` and not from
`getBoundingClientRect`, because the window it is in spends its first moments growing
out of an icon, and the second of those would measure it on the way.

## How input becomes a position

Per frame, in `stepPlayer`:

1. Drain `pointer.consume()` — raw delta, already in units.
2. Smooth the raw *direction* into `player.raw` for the ghost chevron. This is
   the only honest feedback the player gets while a warp is lying, so it must
   stay pre-transform.
3. Run the delta through `transformDelta` (Swap → Spin → Mirror → Flip → Twitch,
   in that fixed order so the same set always composes to the same feel).
4. Integrate, in one of three ways:
   - default — `p += d`
   - `ice` — the delta is an impulse: `v = (v + d·ICE_GAIN)·e^(−ICE_DRAG·dt)`, then `p += v·dt`
   - `syrup` — a first-order lag on *velocity* with time constant `SYRUP_TAU`
5. Apply forces: `tide` (a slowly turning constant drift) and `wells`
   (inverse-square pull, capped at `WELL_CAP`).
6. Clamp to the arena, zeroing the ice velocity component that hit the wall so
   you don't stick to it.

Deltas are converted to a *rate* (`d/dt`) before any filtering, so the feel
doesn't change with frame rate. `dt` is clamped to 50 ms.

## Adding a warp

1. Add an entry to `WARPS` in [`warps.ts`](warps.ts): `id`, `name`, a one-line
   `hint` for the banner, a `color`, its `kind`, and any `excludes`.
2. If it's a `transform`, implement it inside `transformDelta`. **That's all** —
   the HUD chip, the banner, the scheduler and the background grid all read the
   catalogue, and the grid derives its matrix from `transformDelta` itself.
3. If it's `integration` or `force`, it belongs in `stepPlayer` instead, and
   `transformDelta` must leave the delta untouched.

4. Add a lesson for it to `LESSONS` in [`tutorial.ts`](tutorial.ts) — one
   sentence on *what to do about it*, since the name and hint are read from the
   catalogue. This isn't optional politeness:
   [`test/game-tutorial.test.mjs`](../../test/game-tutorial.test.mjs) fails if a
   warp the scheduler can throw at players goes untaught.

Exclusions must be mutual; the test suite enforces it.

### The grid is derived, not drawn to match

`warpBasis` recovers the live 2×2 matrix by pushing `(1,0)` and `(0,1)` through
the *real* `transformDelta`. The floor is drawn through that. It therefore
cannot show a distortion the controls aren't applying — under Spin the floor
turns, under Twitch it coarsens, under Mirror it flips, for free and forever.

Don't "optimise" this into a hand-written matrix.
[`test/game-warps.test.mjs`](../../test/game-warps.test.mjs) asserts the basis
reproduces the transform exactly, because if those two ever disagree the game
shows one lie while telling another — unplayable rather than hard.

## The tutorial

`startTutorial()` runs the ordinary loop with three things taken away — the
clock, the score, and the cost of a mistake — and everything else left exactly
as it is. `st.tutorial` being non-null is the single flag the engine reads:

- `stepWarps` is skipped, so the one armed warp never expires and no second one
  rolls in.
- `timeLeft` stops draining, so nothing ends a lesson but the orb.
- `takeHit` still flashes, shoves and stuns; it just doesn't decrement
  `shields`, and can't reach `gameOver`.
- `collect` banks nothing and scores nothing — it calls `advanceLesson`.

`applyLesson` clears the floor (including `player.v` and `smooth`, or the ice
you built up in one lesson coasts you through the start of the next), arms the
lesson's warp through the same `armWarp` the scheduler uses, and spawns exactly
one orb. Lessons are therefore the real warp, not a simplified imitation of it.

Spawns are cropped to `LESSON_TOP` while teaching, orbs, wells and hunter entry
edges alike, because the bottom of the arena is under the lesson card — an orb
you can't see isn't a lesson, and a hunter you can't see is an ambush.

`toMenu()` is the way out of both a lesson and a run. An abandoned *run* still
banks its score: withholding the record for quitting would only teach players
to sit in a corner waiting out the clock.

## The console

<kbd>⌘K</kbd> / <kbd>Ctrl</kbd>+<kbd>K</kbd> opens a terminal box over the arena.
Nothing in the interface refers to it, the root README doesn't mention it, and
it has no command listing — `help` is answered with `no.` The whole conceit is
that somebody told you. It is documented *here*, and only here, because an
undocumented cheat is a trap for whoever changes the scheduler next.

One command so far: **`--yolo`**, which toggles a bench on the four warps that
lie about *direction* — Mirror, Flip, Swap and Spin (`HARD_WARPS` in
[`warps.ts`](warps.ts)). Ice, Syrup, Tide and Wells all leave "right is right"
intact; those four don't, and stacking two of them is where most runs end.

Three rules it follows, each for a reason:

- **It applies from the next run, never the current one.** Benching mid-run
  would let a run in trouble be rescued by opening a console, and the warps
  already on screen would have to be torn down mid-flight. `start()` captures
  the pending set; nothing else reads it.
- **A benched run can't take the high score.** `banksScore()` gates both exits
  from a run — game over and `toMenu`. Banking it would overwrite an honest
  best with an easier one and leave no way to tell afterwards which it was.
- **The tutorial is never benched.** A lesson is the real warp or it is nothing,
  so `startTutorial` clears the active bench — and lessons arm their warp
  directly anyway, without going through the scheduler.

The command language is in [`cheats.ts`](cheats.ts), apart from the box that
draws it, because what a command *does* is worth testing and a blinking caret
isn't. The eligibility rule the bench feeds is `eligibleWarps` in
[`warps.ts`](warps.ts), which is where the scheduler's filter now lives so it
can be checked without a canvas.

### Adding a command

Add a branch to `execute` in [`cheats.ts`](cheats.ts) and a flag to
`CheatState`. Keep the output terse and lower-case — the box is meant to read
like something older and less friendly than the game around it — and **don't**
add it to a help listing.

Then cover it in [`test/game-cheats.test.mjs`](../../test/game-cheats.test.mjs)
(the parse) and [`test/game-bench.test.mjs`](../../test/game-bench.test.mjs)
(the consequence, by playing real runs headlessly). A console nobody can find is
a console nobody will notice has broken: there's no button that stops working
and no screen that looks wrong, so the tests are the only thing standing between
a silent regression and a cheat that just quietly does nothing.

## Tuning

All of it is the constant block at the top of [`engine.ts`](engine.ts).

| Knob | Value | Effect |
| --- | --- | --- |
| `START_TIME` / `TIME_CAP` / `ORB_TIME` | 20 / 26 / 1.7 s | The clock. The bar reads against `TIME_CAP`, so it starts ~77% full and orbs visibly buy headroom. |
| `ORBS_PER_WAVE` | 6 | Orbs banked per wave. Each wave adds a hunter, up to `MAX_HUNTERS`. |
| `WARP_LIFE` / `WARP_GAP` | 9.5 / 1.8 s | How long a warp holds, and the breath between them. |
| `warpSlots()` | 0 / 1 / 2 / 3 | Simultaneous warps at waves <2, <5, <8, 8+. Wave 1 is deliberately clean so the controls can be learned. |
| `HUNTER_GRACE` | 0.7 s | Fade-in *and* damage immunity — a hunter is only dangerous once fully drawn. |
| hit `stun` | 1.9 s | Longer than the 1.5 s invulnerability on purpose: without it a hunter re-homes and takes the next shield the instant the flashing stops, which reads as being punished twice for one mistake. |

## Gotchas

- **Pointer Lock is optional.** If it's denied (embedded frames, a
  browser that refuses `unadjustedMovement`), `pointer.ts` differences client
  coordinates into the identical pipeline. Everything downstream is unaware.
  `unadjustedMovement: true` is tried first to bypass OS mouse acceleration,
  with a plain retry on rejection.
- **A run started with a finger never asks for the lock.** There is no cursor to
  take, and some browsers grant it anyway, after which nothing outside the arena
  answers to a finger, the way out included. `pointer.ts` goes by the last
  `pointerdown` anywhere, since the button that starts a run is over the arena and
  not in it.
- **Esc is the pause gesture.** Losing the lock for any reason pauses the run;
  there is no separate pause key to keep in sync. That makes the pause card the
  only place a player can ask for anything, so it carries Restart and Menu (and
  Leave tutorial, mid-lesson) rather than just Resume. Under lock the browser
  eats the `Escape` keydown and releases the lock instead, so the keyboard
  handler in [`GameApp.tsx`](GameApp.tsx) only ever sees Esc when there is no
  lock to lose: the unlocked fallback, and the pause card itself — where a
  second Esc leaves the tutorial.
- **Glows are radial gradients, never `shadowBlur`.** The shadow pipeline is
  slow and its blur radius doesn't follow the transform consistently across
  browsers, so it would look different at every window size.
- **The game cannot be verified in Claude's Browser pane.** That surface reports
  `document.hidden: true`, so `requestAnimationFrame` never fires and the loop
  never starts. Verify in a real browser, or temporarily shim rAF off a Web
  Worker tick (`setInterval` in a worker; main-thread timers are throttled to
  ~1 Hz there too). Same limitation as `/video`.
