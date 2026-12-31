import type { bindModel, Signal } from "../../inference.ts";

type Reader = Pick<ReturnType<typeof bindModel>, "fromPixels">;
export type Square = { row: number; col: number; size: number };
export type Source = {
  pixels: Float32Array;
  original: Signal;
  count: number;
};
export type Finding = Square & {
  winner: number;
  score: number; // score of the original class
  top: number;
  mass: number;
};
export type Report = {
  sizes: { size: number; valid: number; flips: number }[];
  tested: number;
  spots: Finding[]; // legal outcomes at the minimum size, in scan order
  minimum?: number;
  chosen?: Finding;
  control?: Finding;
};
export const threshold = 10;

export function snapshot(model: Reader, input: Float32Array): Source {
  const pixels = input.slice();
  const original = model.fromPixels(pixels, []);
  let count = 0;
  for (const value of pixels) if (value > 0) count++;
  return { pixels, original, count };
}

export function place(row: number, col: number, side: number): Square {
  const size = Math.max(1, Math.min(11, Math.round(side)));
  const limit = (value: number) =>
    Math.max(0, Math.min(12 - size, Math.round(value)));
  return { row: limit(row), col: limit(col), size };
}

export function resize(square: Square, change: number) {
  const size = Math.max(1, Math.min(11, square.size + change));
  const shift = Math.floor(square.size / 2) - Math.floor(size / 2);
  return place(square.row + shift, square.col + shift, size);
}

export function same(a: Square, b: Square) {
  return a.size === b.size && a.row === b.row && a.col === b.col;
}

// Both the sheet on screen and the exhaustive test use this exact intervention.
export function mask(source: Source, { row, col, size }: Square) {
  const pixels = source.pixels.slice();
  let mass = 0,
    removed = 0;
  for (let r = row; r < row + size; r++) {
    const end = r * 12 + col + size;
    for (let i = end - size; i < end; i++) {
      if (pixels[i] > 0) removed++;
      mass += pixels[i];
      pixels[i] = 0;
    }
  }
  const left = source.count - removed;
  return {
    pixels,
    mass,
    removed,
    left,
    valid: removed > 0 && left >= threshold,
  };
}

export function* search(
  model: Reader,
  source: Source,
): Generator<void, Report> {
  const { winner: w, layers } = source.original;
  const report: Report = {
    sizes: [],
    spots: [],
    tested: 0,
    minimum: undefined,
    chosen: undefined,
    control: undefined,
  };
  if (source.count < threshold) return report;
  let largest = -1,
    visited = 0;
  for (let size = 1; size <= 11; size++) {
    const stats = { size, valid: 0, flips: 0 };
    report.sizes.push(stats);
    const spots: Finding[] = [];
    let flip: Finding | undefined;
    for (let row = 0; row <= 12 - size; row++) {
      for (let col = 0; col <= 12 - size; col++) {
        if (++visited % 16 === 0) yield;
        const square = { row, col, size };
        const cut = mask(source, square);
        if (!cut.valid) continue;
        stats.valid++;
        report.tested++;
        const result = model.fromPixels(cut.pixels, []);
        const score = result.layers[3][w],
          winner = result.winner;
        const at = {
          ...square,
          mass: cut.mass,
          winner,
          score,
          top: result.layers[3][winner],
        };
        spots.push(at);
        // Strict comparisons retain the first row-major position on exact ties.
        if (winner !== w) {
          stats.flips++;
          if (!flip || score < flip.score) flip = at;
        } else {
          const delta = Math.abs(score - layers[3][w]);
          if (delta > largest) {
            largest = delta;
            report.chosen = at;
          }
        }
      }
    }
    if (flip) {
      report.chosen = flip;
      report.minimum = size;
      report.spots = spots;
      let distance = Infinity;
      // A hold and a flip cannot erase the same ink with a deterministic reader.
      for (const hold of spots) {
        if (hold.winner !== w) continue;
        const difference = Math.abs(hold.mass - flip.mass);
        if (difference < distance) {
          distance = difference;
          report.control = hold;
        }
      }
      break;
    }
  }
  return report;
}

// Schedule only on request. A busy phone can yield every 16 positions, without
// updating React for each candidate or sharing Wasm memory with another thread.
export function runSearch(
  model: Reader,
  source: Source,
  done: (report: Report) => void,
) {
  const steps = search(model, source);
  function batch() {
    const until = performance.now() + 4;
    do {
      const step = steps.next();
      if (step.done) {
        done(step.value);
        return;
      }
    } while (performance.now() < until);
    token = setTimeout(batch, 0);
  }
  let token = setTimeout(batch, 0);
  return () => clearTimeout(token);
}
