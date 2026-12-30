import {
  raster,
  type Drawing,
  type bindModel,
  type Signal,
} from "../inference.ts";

type Model = Pick<ReturnType<typeof bindModel>, "fromPixels">;
export const radius = 4;
export const side = 2 * radius + 1;
export const offset = (x: number, y: number) =>
  (y + radius) * side + x + radius;
export const origin = offset(0, 0);

export function shift(pixels: Float32Array, x: number, y: number) {
  const out = new Float32Array(144);
  for (let row = Math.max(0, -y); row < Math.min(12, 12 - y); row++) {
    const start = row * 12 + Math.max(0, -x);
    const end = row * 12 + Math.min(12, 12 - x);
    out.set(pixels.subarray(start, end), start + 12 * y + x);
  }
  return out;
}

// Keep only visible ink. When the margins cannot be equal, the extra blank
// pixel goes on the right or bottom. Never consult the original position.
export function center(pixels: Float32Array) {
  let left = 12,
    right = -1,
    top = 12,
    bottom = -1;
  pixels.forEach((v, i) => {
    if (!v) return;
    left = Math.min(left, i % 12);
    right = Math.max(right, i % 12);
    top = Math.min(top, Math.floor(i / 12));
    bottom = Math.max(bottom, Math.floor(i / 12));
  });
  if (right < 0) return pixels;
  return shift(
    pixels,
    Math.floor((11 - left - right) / 2),
    Math.floor((11 - top - bottom) / 2),
  );
}

function reading({ layers, winner, blank }: Signal) {
  return { pixels: layers[0], winner, score: blank ? 0 : layers[3][winner] };
}

export type Reading = ReturnType<typeof reading>;
export type Placement = {
  x: number;
  y: number;
  kept: number;
  raw: Reading;
  centered: Reading;
};
const ink = (pixels: Float32Array) => pixels.reduce((sum, v) => sum + v, 0);

export function survey(
  model: Model,
  pixels: Float32Array,
  disabled: number[],
): Placement[] {
  const total = ink(pixels);
  return Array.from({ length: side * side }, (_, i) => {
    const x = (i % side) - radius,
      y = Math.floor(i / side) - radius;
    const moved = shift(pixels, x, y);
    return {
      x,
      y,
      kept: total ? ink(moved) / total : 0,
      raw: reading(model.fromPixels(moved, disabled)),
      centered: reading(model.fromPixels(center(moved), disabled)),
    };
  });
}

// An intact translation isolates position. When every change costs ink,
// use the closest change and disclose how much was clipped.
export function firstChange(grid: Placement[]) {
  let best = Infinity,
    index = origin;
  grid.forEach(({ x, y, kept, raw }, i) => {
    if (raw.winner < 0 || raw.winner === grid[origin].raw.winner) return;
    const distance = x * x + y * y + (kept < 1 ? side * side : 0);
    if (distance < best) {
      best = distance;
      index = i;
    }
  });
  return index;
}

export function summarize(grid: Placement[], target: number) {
  const result = { raw: 0, centered: 0, fixed: 0, broken: 0 };
  if (target < 0) return result;
  for (const cell of grid) {
    const a = cell.raw.winner === target,
      b = cell.centered.winner === target;
    if (a) result.raw++;
    if (b) result.centered++;
    if (b && !a) result.fixed++;
    if (a && !b) result.broken++;
  }
  return result;
}

// This labelled cohort always uses the ten original templates with all units on.
export function report(model: Model, samples: Drawing[]) {
  return samples.map((drawing, digit) => {
    const grid = survey(model, raster(drawing), []);
    return { digit, grid, stats: summarize(grid, digit) };
  });
}

export type Report = ReturnType<typeof report>;

export function toCSV(rows: Report) {
  return (
    [
      "digit,dx,dy,ink_fraction,raw_guess,raw_score,centered_guess,centered_score",
      ...rows.flatMap(({ digit, grid }) =>
        grid.map(({ x, y, kept, raw, centered }) =>
          [
            digit,
            x,
            y,
            kept,
            raw.winner,
            raw.score,
            centered.winner,
            centered.score,
          ].join(","),
        ),
      ),
    ].join("\r\n") + "\r\n"
  );
}

export type PositionStart = {
  digit: number;
  index?: number;
  centered: boolean;
};

// A case link describes only a built-in sample, two integer offsets and a mode.
// Never serialize ink, a mask, a filename or a referring URL.
export function positionRoute(hash: string): PositionStart | null {
  if (hash === "#digits/shift") return { digit: 9, centered: false };
  if (hash === "#digits/shift/current") return { digit: -1, centered: false };
  const match =
    /^#digits\/shift\/(\d)\/(-?[0-4])\/(-?[0-4])(\/centered)?$/.exec(hash);
  if (!match) return null;
  return {
    digit: Number(match[1]),
    index: offset(Number(match[2]), Number(match[3])),
    centered: !!match[4],
  };
}

export function caseLink(
  digit: number,
  { x, y }: Placement,
  centered: boolean,
) {
  if (digit < 0) return null;
  return (
    "#digits/shift/" + [digit, x, y].join("/") + (centered ? "/centered" : "")
  );
}

// Losing even a faint edge pixel moves a trial out of the intact group.
export const groups = {
  "All positions": (_: Placement) => true,
  "Moved intact": (c: Placement) => c.kept === 1 && (c.x !== 0 || c.y !== 0),
  Clipped: (c: Placement) => c.kept < 1,
  Unmoved: (c: Placement) => c.x === 0 && c.y === 0,
};

export function totals(rows: Report, accept: (c: Placement) => boolean) {
  const sum = { cases: 0, raw: 0, centered: 0, fixed: 0, broken: 0 };
  for (const { digit, grid } of rows) {
    const chosen = grid.filter(accept);
    const stats = summarize(chosen, digit);
    sum.cases += chosen.length;
    sum.raw += stats.raw;
    sum.centered += stats.centered;
    sum.fixed += stats.fixed;
    sum.broken += stats.broken;
  }
  return sum;
}
