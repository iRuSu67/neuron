import test from "node:test";
import { print, extend, settle } from "../src/discovery/practice/ink.ts";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { bindModel, raster } from "../src/inference.ts";
import samples from "../training/paths.json" with { type: "json" };
import {
  snapshot,
  mask,
  search,
  runSearch,
  place,
  resize,
  same,
} from "../src/discovery/practice/cover.ts";

const binary = readFileSync("src/neuron.wasm");
const session = async () =>
  bindModel((await WebAssembly.instantiate(binary)).instance);
const live = await session(),
  independent = await session();

// Separate instance and algorithm. Visit by flat index, keep every valid score,
// sort after the fact. Do not share the production masks or early exit.
function reference(ink) {
  const p = raster(ink);
  const w = independent(ink, []).winner;
  const original = independent(ink, []).layers[3][w];
  const all = [];
  for (let size = 1; size < 12; size++) {
    const n = 13 - size;
    for (let i = 0; i < n * n; i++) {
      const row = Math.trunc(i / n),
        col = i % n;
      let remaining = 0,
        mass = 0;
      const input = p.map((x, j) => {
        const u = (j % 12) - col,
          v = Math.floor(j / 12) - row;
        if (u >= 0 && v >= 0 && u < size && v < size) {
          mass += x;
          return 0;
        }
        if (x > 0) remaining++;
        return x;
      });
      if (remaining < 10 || !mass) continue;
      const values = independent.fromPixels(input, []).layers[3];
      let winner = 0;
      for (let j = 1; j < 10; j++) if (values[j] > values[winner]) winner = j;
      all.push({
        size,
        row,
        col,
        mass,
        winner,
        score: values[w],
        top: values[winner],
      });
    }
  }
  const order = (a, b) => a.size - b.size || a.row - b.row || a.col - b.col;
  const flips = all
    .filter((c) => c.winner !== w)
    .sort((a, b) => a.size - b.size || a.score - b.score || order(a, b));
  const last = flips[0]?.size ?? 11;
  const chosen =
    flips[0] ??
    all
      .slice()
      .sort(
        (a, b) =>
          Math.abs(b.score - original) - Math.abs(a.score - original) ||
          order(a, b),
      )[0];
  const control = flips.length
    ? all
        .filter((c) => c.size === last && c.winner === w)
        .sort(
          (a, b) =>
            Math.abs(a.mass - chosen.mass) - Math.abs(b.mass - chosen.mass) ||
            order(a, b),
        )[0]
    : undefined;
  return {
    chosen,
    control,
    spots: all.filter((c) => c.size === flips[0]?.size),
    minimum: flips[0]?.size,
    tested: all.filter((c) => c.size <= last).length,
    sizes: Array.from({ length: last }, (_, i) => ({
      size: i + 1,
      valid: all.filter((c) => c.size === i + 1).length,
      flips: flips.filter((c) => c.size === i + 1).length,
    })),
  };
}
function finish(iterator) {
  let step;
  do step = iterator.next();
  while (!step.done);
  return step.value;
}
const fixtures = {
  9: [5, 13, 63, 4, 4, 2],
  5: [3, 2, 92, 3, 2, 3],
  8: [4, 12, 81, 4, 2, 3],
  2: [8, 1, 25, 4, 2, 7],
};
const extra = {
  ten: [
    [
      [1, 1],
      [1, 3.5],
    ],
  ],
  resists: [
    [
      [5, 1],
      [5, 5],
    ],
  ],
  edge: [
    [
      [0, 2],
      [11, 11],
    ],
    [
      [12, 0],
      [1, 9],
    ],
  ],
  arch: [
    [
      [1, 10],
      [5, 1],
      [11, 9],
    ],
    [
      [4, 6],
      [9, 6],
    ],
  ],
  loop: [
    [
      [1, 10],
      [5, 4],
      [9, 2],
      [6, 1],
      [3, 6],
      [5, 10],
      [11, 9],
    ],
  ],
};
for (const [name, ink] of Object.entries({ ...samples, ...extra }))
  test("independent full enumeration · " + name, () => {
    const before = structuredClone(ink);
    const p = raster(ink);
    const source = snapshot(live, p);
    p.fill(0);
    const expected = reference(ink);
    let calls = 0;
    const actual = finish(
      search(
        {
          fromPixels(pixels, disabled) {
            assert.deepEqual(disabled, []);
            calls++;
            return live.fromPixels(pixels, disabled);
          },
        },
        source,
      ),
    );
    assert.deepEqual(actual, expected);
    assert.equal(calls, actual.tested);
    assert.deepEqual(finish(search(live, source)), expected);
    assert.deepEqual(ink, before);
    assert.deepEqual(source.pixels, raster(ink));
    assert.deepEqual(live(ink, []), source.original);
    const { chosen, control, sizes, minimum, tested } = actual;
    if (name === "ten") {
      assert.equal(tested, 0);
      assert.equal(chosen, undefined);
    }
    if (name === "resists") {
      assert.equal(tested, 60);
      assert.equal(minimum, undefined);
      assert.ok(chosen);
    }
    if (fixtures[name])
      assert.deepEqual(
        [
          minimum,
          sizes.at(-1).flips,
          sizes.at(-1).valid,
          chosen.row,
          chosen.col,
          chosen.winner,
        ],
        fixtures[name],
      );
    if (control) {
      const a = mask(source, chosen),
        b = mask(source, control);
      assert.notDeepEqual(a.pixels, b.pixels);
      assert.equal(
        live.fromPixels(b.pixels, []).winner,
        source.original.winner,
      );
    }
  });

test("all 649 masks agree cell by cell, even at edges", () => {
  const source = snapshot(live, raster(samples[9]));
  let n = 0;
  for (let k = 1; k <= 11; k++)
    for (let r = 0; r + k <= 12; r++)
      for (let c = 0; c + k <= 12; c++) {
        const cut = mask(source, place(r, c, k));
        n++;
        let remaining = 0;
        cut.pixels.forEach((value, i) => {
          const inside =
            i >= 12 * r && i < 12 * (r + k) && c <= i % 12 && i % 12 < c + k;
          assert.equal(value, inside ? 0 : source.pixels[i]);
          remaining += +(value > 0);
        });
        assert.equal(cut.valid, remaining >= 10 && remaining < source.count);
        assert.equal(cut.left, remaining);
      }
  assert.equal(n, 649);
  assert.ok(same(place(-1, 20, 4), { row: 0, col: 8, size: 4 }));
  assert.deepEqual(resize(place(8, 8, 4), 7), { row: 1, col: 1, size: 11 });
  assert.deepEqual(resize(place(5, 4, 1), -1), place(5, 4, 1));
});

test("no silent winner or search on blank or short input", () => {
  for (const ink of [[], [[[6, 5]]]]) {
    const source = snapshot(live, raster(ink));
    assert.equal(source.original.blank, ink.length === 0);
    assert.equal(source.original.winner < 0, ink.length === 0);
    assert.equal(finish(search(live, source)).sizes.length, 0);
  }
});

test("a smaller unrounded score wins, then row then column, and no invented control", () => {
  const stub = {
    fromPixels(p) {
      const index = p.indexOf(0);
      const w = index < 0 ? 0.7 : index < 17 ? 0.49998 : 0.49997;
      return {
        winner: w >= 0.5 ? 0 : 1,
        layers: [[], [], [], [w, 1 - w]],
        blank: false,
        disabled: [],
      };
    },
  };
  const result = finish(
    search(stub, snapshot(stub, new Float32Array(144).fill(1))),
  );
  assert.equal(result.minimum, 1);
  assert.equal(result.tested, 144);
  assert.deepEqual([result.chosen.row, result.chosen.col], [1, 5]);
  assert.equal(result.control, undefined);
  const stuck = {
    fromPixels() {
      return {
        winner: 0,
        layers: [[], [], [], [0.5, 0.5]],
        blank: false,
        disabled: [],
      };
    },
  };
  const noChange = finish(
    search(stuck, snapshot(stuck, new Float32Array(144).fill(1))),
  );
  assert.equal(noChange.tested, 649);
  assert.equal(noChange.minimum, undefined);
  assert.equal(noChange.chosen.score, 0.5);
});

test("cancel queued work, run another request, same result", async () => {
  const source = snapshot(live, raster(samples[9]));
  let called = false;
  const cancel = runSearch(live, source, () => {
    called = true;
  });
  cancel();
  const other = snapshot(live, raster(samples[5]));
  assert.deepEqual(
    await new Promise((done) => runSearch(live, other, done)),
    reference(samples[5]),
  );
  assert.equal(called, false);
});

test("independent double-precision forward pass for original and selected grids", () => {
  const bytes = readFileSync("engine/model.bin");
  const params = Array.from({ length: bytes.length / 4 }, (_, i) =>
    bytes.readFloatLE(4 * i),
  );
  for (const ink of [...samples, ...Object.values(extra)]) {
    const source = snapshot(live, raster(ink));
    const { chosen, control } = reference(ink);
    for (const square of [null, chosen, control]) {
      if (square === undefined) continue;
      const pixels = square ? mask(source, square).pixels : source.pixels;
      const signal = live.fromPixels(pixels, []);
      let off = 0,
        layer = 0,
        values = Array.from(pixels);
      for (const width of [32, 16, 10]) {
        const n = values.length;
        const z = Array.from({ length: width }, (_, j) =>
          values.reduce(
            (sum, x, i) => sum + x * params[off + j * n + i],
            params[off + n * width + j],
          ),
        );
        off += width * (n + 1);
        if (width === 10) {
          const exp = z.map((value) => Math.exp(value - Math.max(...z)));
          const denom = exp.reduce((a, b) => a + b);
          values = exp.map((x) => x / denom);
        } else values = z.map((x) => Math.max(0, x));
        layer++;
        values.forEach((value, i) =>
          assert.ok(Math.abs(signal.layers[layer][i] - value) < 2e-5),
        );
      }
      assert.equal(off, params.length);
      assert.equal(signal.winner, values.indexOf(Math.max(...values)));
    }
  }
});
test("incremental pen, batched points, replacement and lift preserve exact input", () => {
  const path = Array.from({ length: 960 }, (_, i) => [
    Math.cos(i / 50) * 4 + 5,
    Math.sin(i / 60) * 3 + 5,
  ]);
  const base = samples[2];
  let mark = print(base);
  for (const length of [1, 10, 11, 17, 47, 100, 350, 735, 960]) {
    const strokes = [...base, path.slice(0, length)];
    mark = extend(mark, strokes);
    assert.deepEqual(mark.pixels, raster(strokes));
  }
  assert.equal(mark.draft, true);
  assert.deepEqual(settle(mark), print(mark.ink));
  const edit = [...samples[9], [...path, [3, 4]]];
  assert.deepEqual(extend(mark, edit), print(edit));
  assert.deepEqual(extend(mark, base), print(base));
});
