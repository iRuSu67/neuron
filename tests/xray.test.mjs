import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { bindModel, raster } from "../src/inference.ts";
import { shift, center } from "../src/discovery/shift.ts";
import {
  compare,
  canRecover,
  intervene,
  incoming,
  observed,
} from "../src/discovery/xray/decision.ts";

const file = (path) => readFileSync(new URL("../" + path, import.meta.url));
const params = file("engine/model.bin");
const samples = JSON.parse(file("training/paths.json")).map(raster);
const model = bindModel(
  (await WebAssembly.instantiate(file("src/neuron.wasm"))).instance,
);
const indices = (n) => Array.from({ length: n }, (_, i) => i);
const units = indices(16);
const close = (v, ref, tol = 1e-10) =>
  assert.ok(Math.abs(v - ref) <= tol, v + " vs " + ref);
const weight = (k) => params.readFloatLE(4 * k);
// Read the last 170 floats from the training export, independently of the
// network adapter. Compute softmax via pairwise differences for this range.
const w = (digit, i) => weight(5168 + digit * 16 + i);
function reference(levels) {
  const z = indices(10).map((d) =>
    levels.reduceRight((s, x, i) => s + w(d, i) * x, weight(5328 + d)),
  );
  const scores = z.map((v) => 1 / z.reduce((s, x) => s + Math.exp(x - v), 0));
  return { z, scores, winner: z.indexOf(Math.max(...z)) };
}
function verify(c, i, value) {
  const result = intervene(c, i, value);
  const levels = c.b.layers[2].with(i, value);
  assert.deepEqual(result.levels, levels);
  const r = reference(levels);
  result.scores.forEach((v, d) =>
    close(v, r.scores[d], result.edited ? 1e-10 : 0.00001),
  );
  close(
    result.scores.reduce((a, b) => a + b),
    1,
    0.000001,
  );
  close(result.margin, r.z[c.p] - r.z[c.q]);
  assert.equal(result.winner, r.winner);
  return result;
}
const pair = (digit, x, y, centered = false, mask = []) => {
  const original = samples[digit],
    moved = shift(original, x, y);
  return compare(
    model,
    centered ? moved : original,
    centered ? center(moved) : moved,
    mask,
  );
};

test("the moving nine, its incoming path and exact measured undo", () => {
  const c = pair(9, 2, 0);
  const { a, b, suggested: i } = c;
  assert.deepEqual([a.winner, b.winner, i], [9, 5, 0]);
  close(b.layers[3][5], 0.8382, 0.00005);
  close(a.layers[2][i], 11.31525, 1e-5);
  close(b.layers[2][i], 4.65246, 1e-5);
  close(c.terms[i].gap, -1.14129, 1e-5);
  close(c.terms[i].change, 7.60421, 1e-5);
  assert.equal(verify(c, i, a.layers[2][i]).winner, 9);
  close(verify(c, i, a.layers[2][i]).scores[9], 0.9737, 0.00005);
  close(verify(c, i, 0).scores[5], 0.9975, 0.00005);
  assert.deepEqual(verify(c, i, b.layers[2][i]), observed(c));
  assert.equal(observed(c).scores, b.layers[3]);
  const path = incoming(c, 2, i);
  for (const row of [path, ...path.changes.map((d) => incoming(c, 1, d.i))]) {
    const { layer, index } = row;
    const width = layer === 2 ? 32 : 144,
      start = layer === 2 ? 4640 : 0;
    const sums = [a, b].map((s) =>
      s.layers[layer - 1].reduce(
        (sum, x, k) => sum + x * weight(start + index * width + k),
        weight(start + width * (layer === 2 ? 16 : 32) + index),
      ),
    );
    close(row.before, sums[0]);
    close(row.after, sums[1]);
    const products = indices(width).map(
      (k) =>
        (b.layers[layer - 1][k] - a.layers[layer - 1][k]) *
        weight(start + index * width + k),
    );
    close(
      row.changes.reduce((n, t) => n + t.change, 0),
      sums[1] - sums[0],
    );
    close(Math.abs(row.changes[0].change), Math.max(...products.map(Math.abs)));
  }
  const flip = pair(9, 2, 0, true);
  assert.deepEqual(flip.a.layers, b.layers);
  assert.deepEqual(flip.b.layers, a.layers);
  const regression = pair(6, -3, -1, true);
  assert.deepEqual([regression.a.winner, regression.b.winner], [6, 5]);
  assert.deepEqual(
    regression.b.layers[0],
    Array.from(center(shift(samples[6], -3, -1))),
  );
});

test("Wasm masks on both layers, silence, identical inputs, blank ink and no mutation", () => {
  for (const mask of [
    [],
    [0, 31, 32, 47],
    [7, 12, 36, 42],
    indices(32),
    units.map((i) => 32 + i),
  ]) {
    const c = pair(9, 2, 0, false, mask);
    const saved = structuredClone([c.a, c.b]);
    assert.ok(Object.isFrozen(c.a.layers[2]) && Object.isFrozen(c.b.layers[0]));
    assert.deepEqual(c.a, model.fromPixels(samples[9], mask));
    assert.deepEqual(c.b, model.fromPixels(shift(samples[9], 2, 0), mask));
    if (mask.length === 16) assert.equal(c.suggested, null);
    else assert.ok(!mask.includes(32 + c.suggested));
    for (const i of units) {
      if (mask.includes(i + 32)) {
        assert.throws(() => intervene(c, i, 1), RangeError);
        continue;
      }
      const result = verify(c, i, 0);
      const muted = model.fromPixels(c.b.layers[0], [...mask, i + 32]);
      assert.deepEqual(result.levels, muted.layers[2]);
      result.scores.forEach((v, d) => close(v, muted.layers[3][d], 0.00001));
      verify(c, i, c.a.layers[2][i]);
      verify(c, i, 2.345);
    }
    assert.deepEqual([c.a, c.b], saved);
  }
  const same = pair(9, 0, 0);
  assert.ok(same.identical && same.terms.every((t) => t.change === 0));
  assert.deepEqual(intervene(same, 0, same.a.layers[2][0]), observed(same));
  for (const invalid of [-1, Infinity, NaN])
    assert.throws(() => intervene(same, 0, invalid), RangeError);
  for (const i of [16, -1, 1.5])
    assert.throws(() => intervene(same, i, 1), RangeError);
  const blank = new Float32Array(144);
  for (const [a, b] of [
    [blank, samples[8]],
    [blank, blank],
    [samples[3], blank],
  ])
    assert.equal(compare(model, a, b, []), null);
});

test("both margins, stable pair and single replacements across 1,620 comparisons", () => {
  let changes = 0,
    third = 0,
    held = 0,
    crossings = 0;
  for (let digit = 0; digit <= 9; digit++)
    for (let x = -4; x <= 4; x++)
      for (let y = -4; y <= 4; y++)
        for (const centered of [false, true]) {
          const c = pair(digit, x, y, centered);
          const { a, b, p, q, suggested: i } = c;
          const original = structuredClone([a, b]);
          const ra = reference(a.layers[2]),
            rb = reference(b.layers[2]);
          const runner = indices(10)
            .filter((k) => k !== p)
            .reduce((m, k) => (b.layers[3][k] > b.layers[3][m] ? k : m));
          assert.equal(p, b.winner);
          assert.equal(q, a.winner === p ? runner : a.winner);
          assert.equal(
            c.scale[2] >= Math.max(...b.layers[2], ...a.layers[2]),
            true,
          );
          close(c.before, ra.z[p] - ra.z[q]);
          close(c.after, rb.z[p] - rb.z[q]);
          close(
            c.after - c.before,
            c.terms.reduce((sum, t) => sum + t.change, 0),
          );
          let toward = -Infinity;
          for (const j of units) {
            const gap = w(p, j) - w(q, j);
            close(c.terms[j].value, b.layers[2][j] * gap);
            const delta = (b.layers[2][j] - a.layers[2][j]) * gap;
            close(c.terms[j].change, delta);
            toward = Math.max(toward, delta);
            if ((a.layers[2][j] === 0) !== (b.layers[2][j] === 0)) {
              const r = incoming(c, 2, j);
              close(Math.max(0, r.before), a.layers[2][j], 1e-5);
              close(Math.max(0, r.after), b.layers[2][j], 1e-5);
              crossings++;
            }
          }
          if (toward > 0) close(c.terms[i].change, toward);
          const restored = verify(c, i, a.layers[2][i]);
          verify(c, i, 0);
          if (a.winner !== p) {
            changes++;
            if (restored.winner !== p && restored.winner !== q) third++;
            if (restored.winner === p) held++;
          }
          assert.deepEqual([a, b], original);
        }
  assert.ok(changes > 600 && third > 300 && held > 300 && crossings > 100);
});

test("a third digit can overtake both, and the pair stays fixed at a near-tie", () => {
  const c = pair(0, -2, -4);
  assert.deepEqual([c.p, c.q], [4, 0]);
  assert.equal(verify(c, c.suggested, c.a.layers[2][c.suggested]).winner, 8);
  const hold = pair(0, -4, -4);
  assert.ok(
    units.every((i) => verify(hold, i, hold.a.layers[2][i]).winner !== hold.q),
  );
  const nine = pair(9, 2, 0);
  assert.equal(canRecover(hold), false);
  assert.equal(canRecover(nine), true);
  const { p, q } = nine;
  const { z } = reference(nine.b.layers[2]);
  const tie = nine.b.layers[2][0] + (z[q] - z[p]) / (w(p, 0) - w(q, 0));
  for (const step of [-1e-7, 1e-7]) {
    const r = verify(nine, 0, tie + step);
    assert.equal(r.winner, step > 0 ? q : p);
    assert.ok(Math.abs(r.scores[q] - r.scores[p]) < 1e-7);
  }
  assert.deepEqual([nine.p, nine.q], [5, 9]);
});

test("every eligible mute on every template view agrees with a real Wasm mask", () => {
  const baseline = indices(5338).map((i) => model.weight(i));
  assert.deepEqual(baseline, indices(5338).map(weight));
  let edits = 0;
  for (const disabled of [[], [0, 31, 32, 36, 47]]) {
    for (let digit = 0; digit < 10; digit++)
      for (let x = -4; x <= 4; x++)
        for (let y = -4; y <= 4; y++)
          for (const on of [false, true]) {
            const c = pair(digit, x, y, on, disabled);
            let recovered = false;
            for (const { i, off } of c.terms) {
              if (off) continue;
              const actual = model.fromPixels(c.b.layers[0], [
                ...disabled,
                i + 32,
              ]);
              const result = intervene(c, i, 0);
              assert.equal(actual.winner, result.winner);
              assert.deepEqual(result.levels, actual.layers[2]);
              result.scores.forEach((v, d) =>
                close(v, actual.layers[3][d], 1e-5),
              );
              edits++;
              if (!recovered && c.a.winner !== c.b.winner) {
                const restored = c.b.layers[2].with(i, c.a.layers[2][i]);
                recovered = reference(restored).winner === c.a.winner;
              }
            }
            assert.equal(canRecover(c), recovered);
          }
  }
  assert.equal(edits, 46980);
  assert.deepEqual(
    indices(5338).map((i) => model.weight(i)),
    baseline,
  );
});
