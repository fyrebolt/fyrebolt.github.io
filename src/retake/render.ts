// ===== Drawing =====
//
// Reads state, mutates nothing. Like Drift, this is the only file that knows
// what a pixel is: it sets one transform per frame so that 1 world unit is one
// tile on screen, and everything below is drawn in tiles.
//
// The look is a soundstage — a dark floor, a hard key light on the performer,
// and the past takes standing around in it like exposures left on the film.

import { cellAt } from './levels';
import { Cell, PLAYER_H, PLAYER_W, sampleTake, type Level, type Take } from './types';
import type { SimState } from './sim';

export interface View {
  w: number;
  h: number;
  dpr: number;
}

/** How the level is mapped onto the canvas this frame. */
interface Camera {
  scale: number;
  ox: number;
  oy: number;
}

/**
 * The part of a level the shot is composed around: from just above the highest
 * thing in it down to the ground, which is the first row with no gaps in it.
 *
 * Levels are authored on a generous grid so there is always sky to jump into.
 * Everything below the ground line is just ground, and runs on off the bottom
 * of the screen.
 */
const HEADROOM = 3.4;
const shotCache = new WeakMap<Level, { top: number; ground: number }>();

function shotOf(level: Level) {
  const cached = shotCache.get(level);
  if (cached) return cached;
  let top = level.h;
  let ground = level.h;
  for (let y = level.h - 1; y >= 0; y--) {
    let empty = 0;
    for (let x = 0; x < level.w; x++) if (cellAt(level, x, y) === Cell.Empty) empty++;
    if (empty < level.w) top = y;
    if (empty === 0 && ground === y + 1) ground = y;
  }
  const shot = { top: Math.max(-1, top - HEADROOM), ground };
  shotCache.set(level, shot);
  return shot;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Where on the screen the ground line sits, as a fraction of its height. */
const GROUND_AT = 0.7;
/** The smallest a tile is drawn, in px. Any smaller and the camera follows instead. */
const MIN_TILE = 23;

/**
 * Fit the whole width of the level if there is room to see it, otherwise stay
 * close and pan along with the performer.
 */
function cameraFor(state: SimState, view: View): Camera {
  const { level, body } = state;
  const { top, ground } = shotOf(level);
  const groundY = view.h * GROUND_AT;
  const wide = Math.max(MIN_TILE, view.w / (level.w + 1));
  const scale = Math.min(wide, groundY / (ground - top));
  const span = view.w / scale;
  const left =
    span >= level.w
      ? (level.w - span) / 2
      : clamp(body.x + PLAYER_W / 2 - span / 2, -0.5, level.w + 0.5 - span);
  return { scale, ox: -left * scale, oy: groundY - ground * scale };
}

const PALETTE = {
  sky: '#0b0d14',
  floorTop: '#3a3f52',
  floorBody: '#22263a',
  floorEdge: '#4d5470',
  floorDeep: '#11131f',
  pit: '#0c0e18',
  spike: '#ff4d6d',
  mark: '#ffd60a',
  player: '#fff6e8',
  playerEdge: '#ffb703',
  ghost: '#5ac8fa',
};

export function draw(ctx: CanvasRenderingContext2D, state: SimState, view: View): void {
  const { level } = state;
  const cam = cameraFor(state, view);

  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.clearRect(0, 0, view.w, view.h);

  // Stage backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, view.h);
  bg.addColorStop(0, PALETTE.sky);
  bg.addColorStop(GROUND_AT, '#1a1f33');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, view.w, view.h);

  // From here on, one unit is one tile.
  ctx.setTransform(view.dpr * cam.scale, 0, 0, view.dpr * cam.scale, view.dpr * cam.ox, view.dpr * cam.oy);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  drawKeyLight(ctx, state);
  drawGround(ctx, level, cam, view);
  drawTerrain(ctx, level);
  drawGhosts(ctx, state);
  drawPerformer(ctx, state);

  // Vignette, drawn back in screen space so it hugs the frame not the level.
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  const vig = ctx.createRadialGradient(
    view.w / 2, view.h / 2, Math.min(view.w, view.h) * 0.35,
    view.w / 2, view.h / 2, Math.max(view.w, view.h) * 0.75,
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, view.w, view.h);
}

/** A soft pool of light following the performer, so the eye knows who to watch. */
function drawKeyLight(ctx: CanvasRenderingContext2D, state: SimState): void {
  const cx = state.body.x + PLAYER_W / 2;
  const cy = state.body.y + PLAYER_H / 2;
  const reach = 9;
  const g = ctx.createRadialGradient(cx, cy, 0.5, cx, cy, reach);
  g.addColorStop(0, 'rgba(255, 236, 200, 0.17)');
  g.addColorStop(1, 'rgba(255, 236, 200, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(cx - reach, cy - reach, reach * 2, reach * 2);
}

/** The ground past the edges of the level: out to the sides and off the bottom. */
function drawGround(ctx: CanvasRenderingContext2D, level: Level, cam: Camera, view: View): void {
  const { ground } = shotOf(level);
  const left = -cam.ox / cam.scale;
  const right = left + view.w / cam.scale;
  const bottom = (view.h - cam.oy) / cam.scale;
  const body = ctx.createLinearGradient(0, ground, 0, bottom);
  body.addColorStop(0, PALETTE.floorBody);
  body.addColorStop(1, PALETTE.floorDeep);
  ctx.fillStyle = body;
  ctx.fillRect(left, level.h - 0.02, right - left, bottom - level.h + 0.02);
  for (const [x0, x1] of [[left, 0], [level.w, right]]) {
    if (x1 <= x0) continue;
    ctx.fillStyle = body;
    ctx.fillRect(x0, ground, x1 - x0, level.h - ground);
    drawEdge(ctx, x0, ground, x1 - x0);
  }
  // The rows of the level itself take their colour from the same fade.
  ctx.fillStyle = body;
  ctx.fillRect(0, ground, level.w, level.h - ground);
}

/** The lit lip along the top of anything that can be stood on. */
function drawEdge(ctx: CanvasRenderingContext2D, x: number, y: number, w: number): void {
  ctx.fillStyle = PALETTE.floorTop;
  ctx.fillRect(x, y, w, 0.16);
  ctx.fillStyle = PALETTE.floorEdge;
  ctx.fillRect(x, y, w, 0.05);
}

function drawTerrain(ctx: CanvasRenderingContext2D, level: Level): void {
  const { ground } = shotOf(level);
  for (let y = 0; y < level.h; y++) {
    for (let x = 0; x < level.w; x++) {
      const cell = cellAt(level, x, y);
      if (cell === Cell.Solid) {
        // Runs of solid are drawn as one piece: tile by tile, the seams show.
        let end = x + 1;
        while (cellAt(level, end, y) === Cell.Solid) end++;
        if (y < ground) {
          ctx.fillStyle = PALETTE.floorBody;
          ctx.fillRect(x, y, end - x, 1);
        }
        drawLips(ctx, level, x, end, y);
        x = end - 1;
      } else if (cell === Cell.Spike) drawPit(ctx, x, y);
      else if (cell === Cell.Mark) drawMark(ctx, x, y);
    }
  }
}

/** Light the parts of a run that are actually a surface, not buried under more of it. */
function drawLips(
  ctx: CanvasRenderingContext2D,
  level: Level,
  from: number,
  to: number,
  y: number,
): void {
  let start = -1;
  for (let x = from; x <= to; x++) {
    const open = x < to && cellAt(level, x, y - 1) !== Cell.Solid;
    if (open && start < 0) start = x;
    if (!open && start >= 0) {
      drawEdge(ctx, start, y, x - start);
      start = -1;
    }
  }
}

function drawPit(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.fillStyle = PALETTE.pit;
  ctx.fillRect(x - 0.01, y, 1.02, 1);
  drawSpikes(ctx, x, y);
}

function drawSpikes(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.fillStyle = PALETTE.spike;
  const teeth = 3;
  for (let i = 0; i < teeth; i++) {
    const x0 = x + i / teeth;
    ctx.beginPath();
    ctx.moveTo(x0, y + 1);
    ctx.lineTo(x0 + 1 / teeth / 2, y + 0.28);
    ctx.lineTo(x0 + 1 / teeth, y + 1);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255, 77, 109, 0.22)';
  ctx.fillRect(x, y + 0.86, 1, 0.14);
}

/** The mark: tape on the floor, the thing you have to hit. */
function drawMark(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.save();
  ctx.translate(x + 0.5, y + 0.5);
  ctx.strokeStyle = PALETTE.mark;
  ctx.lineWidth = 0.14;
  ctx.globalAlpha = 0.95;
  ctx.beginPath();
  ctx.moveTo(-0.3, -0.3); ctx.lineTo(0.3, 0.3);
  ctx.moveTo(0.3, -0.3); ctx.lineTo(-0.3, 0.3);
  ctx.stroke();
  ctx.globalAlpha = 0.18;
  ctx.lineWidth = 0.34;
  ctx.stroke();
  ctx.restore();
}

/** Past takes, oldest faintest — they read as exposures left on the film. */
function drawGhosts(ctx: CanvasRenderingContext2D, state: SimState): void {
  const n = state.ghosts.length;
  state.ghosts.forEach((take: Take, i: number) => {
    const box = sampleTake(take, state.step);
    if (!box) return;
    const held = state.step >= take.steps;
    // Newer takes are more present than older ones, but never so faint that a
    // platform you are about to stand on is invisible.
    const alpha = (0.34 + 0.42 * ((i + 1) / n)) * (held ? 0.92 : 1);
    figure(ctx, box.x, box.y, PALETTE.ghost, alpha, true);
  });
}

function drawPerformer(ctx: CanvasRenderingContext2D, state: SimState): void {
  if (state.ending === 'died') return;
  figure(ctx, state.body.x, state.body.y, PALETTE.player, 1, false);
}

/** One body: a shoulders-and-head silhouette, drawn in tiles. */
function figure(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  alpha: number,
  ghost: boolean,
): void {
  ctx.save();
  ctx.globalAlpha = alpha;

  const headR = PLAYER_W * 0.30;
  const headY = y + headR + 0.04;
  const bodyTop = headY + headR * 0.72;

  ctx.fillStyle = color;
  // Torso
  roundRect(ctx, x + 0.06, bodyTop, PLAYER_W - 0.12, y + PLAYER_H - bodyTop, 0.14);
  ctx.fill();
  // Head
  ctx.beginPath();
  ctx.arc(x + PLAYER_W / 2, headY, headR, 0, Math.PI * 2);
  ctx.fill();

  if (ghost) {
    // A thin rim keeps a faint take readable as a solid surface.
    ctx.globalAlpha = Math.min(1, alpha + 0.28);
    ctx.strokeStyle = color;
    ctx.lineWidth = 0.035;
    roundRect(ctx, x + 0.06, bodyTop, PLAYER_W - 0.12, y + PLAYER_H - bodyTop, 0.14);
    ctx.stroke();
    // The surface you can stand on, called out explicitly.
    ctx.globalAlpha = Math.min(1, alpha + 0.4);
    ctx.lineWidth = 0.055;
    ctx.beginPath();
    ctx.moveTo(x + 0.04, y + 0.015);
    ctx.lineTo(x + PLAYER_W - 0.04, y + 0.015);
    ctx.stroke();
  } else {
    ctx.globalAlpha = 1;
    ctx.strokeStyle = PALETTE.playerEdge;
    ctx.lineWidth = 0.045;
    roundRect(ctx, x + 0.06, bodyTop, PLAYER_W - 0.12, y + PLAYER_H - bodyTop, 0.14);
    ctx.stroke();
  }
  ctx.restore();
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, w: number, h: number, r: number,
): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
