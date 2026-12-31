import paths from "../../../training/paths.json" with { type: "json" };
import { raster, type Drawing } from "../../inference.ts";
import { random } from "../../learning.ts";
import { shift } from "../shift.ts";
import { policy, validate, retrainRoute, type Recipe } from "./recipe.ts";

export const ink = (p: Float32Array) => p.reduce((a, b) => a + b, 0);
type Stream = ReturnType<typeof random>;
function shuffled(n: number, rand: Stream) {
  const list = Uint16Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1)),
      v = list[j];
    list[j] = list[i];
    list[i] = v;
  }
  return list;
}
// Derive a fresh shuffle at each pass so resuming never depends on RNG cursor state.
export function order(seed: number, pass: number) {
  return shuffled(policy.practice, random(seed + 40000 + pass));
}
function translation(radius: number, rand: Stream) {
  if (!radius) return [0, 0];
  const side = radius * 2 + 1,
    n = side * side - 1;
  let cell = Math.floor(rand() * n);
  if (cell >= n / 2) cell++;
  return [(cell % side) - radius, Math.floor(cell / side) - radius];
}

// A small affine change plus bounded local bends. Repeated vertices stay joined.
export function shape(label: number, rand: Stream) {
  const signed = (bound: number) => (2 * rand() - 1) * bound;
  const scale = 0.85 + signed(0.14),
    sx = scale + signed(0.06),
    sy = scale + signed(0.03);
  const shear = signed(0.105),
    tilt = signed(0.055);
  const points = new Map<string, number[]>();
  const strokes = paths[label].map((line) =>
    line.map(([u, v]) => {
      const key = u + "," + v;
      let point = points.get(key);
      if (!point) {
        const x = u - 6,
          y = v - 6;
        point = [
          6 + x * sx + y * shear + signed(0.21),
          6 + y * sy + x * tilt + signed(0.2),
        ];
        points.set(key, point);
      }
      return point;
    }),
  );
  return strokes;
}

// Same Float32 falloff as inference.raster. A segment cannot affect any
// pixel whose centre is farther than 1.15 outside the segment bounds.
export function practiceRaster(drawing: Drawing) {
  const out = new Float32Array(144);
  for (const line of drawing)
    for (let i = 0; i < line.length; i++) {
      const [a, b] = line[Math.max(0, i - 1)],
        [u, v] = line[i];
      const dx = u - a,
        dy = v - b,
        divisor = dx * dx + dy * dy + 1e-9;
      const left = Math.max(0, Math.ceil(Math.min(a, u) - 1.65)),
        right = Math.min(11, Math.floor(Math.max(a, u) + 0.65));
      const top = Math.max(0, Math.ceil(Math.min(b, v) - 1.65)),
        bottom = Math.min(11, Math.floor(Math.max(b, v) + 0.65));
      for (let row = top; row <= bottom; row++)
        for (let col = left; col <= right; col++) {
          const x = col + 0.5 - a,
            y = row + 0.5 - b,
            k = row * 12 + col;
          const t = Math.max(0, Math.min(1, (x * dx + y * dy) / divisor));
          out[k] = Math.max(
            out[k],
            Math.min(1, 1.15 - Math.hypot(x - dx * t, y - dy * t)),
          );
        }
    }
  return out;
}
export type Pair = {
  id: number;
  label: number;
  x: number;
  y: number;
  clean: Float32Array;
  moved: Float32Array;
  kept: number;
};
export type Data = { practice: Pair[]; development: Pair[]; test: Pair[] };
export function demonstration({ source }: Recipe) {
  const { digit, x, y } = retrainRoute(source)!;
  const clean = raster(paths[digit]),
    moved = shift(clean, x, y);
  return {
    id: -1,
    label: digit,
    x,
    y,
    clean,
    moved,
    kept: ink(moved) / ink(clean),
  };
}

// Bucket by pixel bits, verify collisions exactly. Kept local to preparation.
function duplicates() {
  const buckets = new Map<number, Float32Array[]>();
  return (p: Float32Array) => {
    const bits = new Uint32Array(p.buffer, p.byteOffset, p.length);
    let hash = 0;
    for (let i = 0; i < bits.length; i++)
      hash = Math.imul(hash ^ bits[i], 16777619);
    const bucket = buckets.get(hash);
    if (!bucket) buckets.set(hash, [p]);
    else {
      if (bucket.some((other) => p.every((v, i) => v === other[i])))
        return true;
      bucket.push(p);
    }
    return false;
  };
}
export function* generate(settings: Recipe): Generator<void, Data> {
  const { seed, radius } = validate(settings);
  const seen = duplicates();
  for (const path of paths) {
    const p = raster(path);
    for (let dx = -4; dx <= 4; dx++) {
      for (let dy = -4; dy <= 4; dy++) seen(shift(p, dx, dy));
      yield;
    }
  }
  const { practice, development, test } = policy;
  const total = practice + development + test;
  const split = random(seed + 10000),
    strokes = random(seed + 20000);
  const practiceOffsets = random(seed + 30000),
    evaluationOffsets = random(seed + 30001);
  const ranks = paths.map(() => shuffled(total / 10, split));
  const data: Data = { practice: [], development: [], test: [] };
  for (let id = 0; id < total; id++) {
    const label = id % 10,
      rank = ranks[label][Math.floor(id / 10)];
    const group =
      rank < practice / 10
        ? "practice"
        : rank < (practice + development) / 10
          ? "development"
          : "test";
    const clean = practiceRaster(shape(label, strokes));
    const [x, y] =
      group === "practice"
        ? translation(radius, practiceOffsets)
        : translation(policy.testRadius, evaluationOffsets);
    const moved = shift(clean, x, y);
    const kept = ink(moved) / ink(clean);
    if (!Number.isFinite(kept) || (!kept && group === "practice"))
      throw Error("Invalid practice mark");
    if (seen(clean) || ((x || y) && kept > 0 && seen(moved)))
      throw Error("Repeated raster in comparison");
    data[group].push({ id, label, x, y, clean, moved, kept });
    yield;
  }
  return data;
}
