import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { bindModel, raster } from "../src/inference.ts";
import { readNetwork, forward } from "../src/brain/network.ts";
import {
  survey,
  shift,
  center,
  report,
  summarize,
  firstChange,
  offset,
  toCSV,
} from "../src/discovery/shift.ts";
import paths from "../training/paths.json" with { type: "json" };
import ref from "./reference.json" with { type: "json" };

const { instance } = await WebAssembly.instantiate(
  readFileSync("src/neuron.wasm"),
);
const model = bindModel(instance);
const network = readNetwork(model.weight);

test("A two-pixel translation changes the 9 without losing any part of the stroke", () => {
  const pixels = raster(paths[9]);
  const before = model.fromPixels(pixels, []);
  const map = survey(model, pixels, []);
  const moved = map[offset(2, 0)];
  assert.equal(before.winner, 9);
  assert.equal(moved.raw.winner, 5);
  assert.equal(moved.kept, 1);
  assert.equal(moved.centered.winner, 9);
  assert.equal(firstChange(map), offset(2, 0));
  assert.deepEqual(before, model.fromPixels(pixels, []));
});

test("The whole 9 × 9 input sweep agrees with an independent shift and JS forward pass", () => {
  let count = 0;
  let ambiguous = false;
  for (const [digit, path] of paths.entries()) {
    const pixels = raster(path);
    assert.ok(
      pixels.every((v, i) => Math.abs(v - ref.inputs[digit][i]) < 1e-6),
    );
    for (const off of [[], [0, 31, 32, 47]]) {
      const map = survey(model, pixels, off);
      assert.equal(map.length, 81);
      for (const [index, cell] of map.entries()) {
        const x = (index % 9) - 4,
          y = Math.floor(index / 9) - 4;
        const expected = Array(144).fill(0);
        pixels.forEach((v, i) => {
          const col = (i % 12) + x,
            row = Math.floor(i / 12) + y;
          if (col >= 0 && col < 12 && row >= 0 && row < 12)
            expected[row * 12 + col] = v;
        });
        assert.deepEqual(cell.raw.pixels, expected);
        assert.deepEqual([cell.x, cell.y], [x, y]);
        const occupied = expected.flatMap((v, i) => (v ? [i] : []));
        const cols = occupied.map((i) => i % 12),
          rows = occupied.map((i) => Math.floor(i / 12));
        const centred = Array(144).fill(0);
        const delta = (a) =>
          Math.floor((12 - (Math.max(...a) - Math.min(...a) + 1)) / 2) -
          Math.min(...a);
        for (const i of occupied)
          centred[i + 12 * delta(rows) + delta(cols)] = expected[i];
        assert.deepEqual(cell.centered.pixels, centred);
        const sum = (a) => a.reduce((s, n) => s + n, 0);
        assert.ok(Math.abs(sum(expected) / sum(pixels) - cell.kept) < 1e-8);
        for (const reading of [cell.raw, cell.centered]) {
          const check = forward(network, reading.pixels, off);
          assert.equal(reading.winner, check.winner);
          const score = check.layers[3][check.winner];
          assert.ok(Math.abs(score - reading.score) < 1e-5);
          if (score < 0.51) ambiguous = true;
          count++;
        }
      }
    }
  }
  assert.ok(ambiguous);
  assert.equal(count, 3240);
});

test("A clipped pixel cannot wrap rows or be recovered. A blank drawing stays blank", () => {
  const pixels = new Float32Array(144);
  pixels[11] = 1;
  assert.deepEqual(shift(pixels, 1, 0), new Float32Array(144));
  assert.deepEqual(shift(pixels, 0, -1), new Float32Array(144));
  const map = survey(model, pixels, []);
  const edge = map[offset(1, 0)];
  assert.equal(edge.raw.winner, -1);
  assert.equal(edge.centered.winner, -1);
  assert.equal(edge.kept, 0);
  assert.deepEqual(center(pixels), center(center(pixels)));
  const blank = survey(model, new Float32Array(144), []);
  assert.equal(firstChange(blank), offset(0, 0));
  assert.equal(summarize(blank, -1).raw, 0);
  assert.ok(blank.every((c) => c.kept === 0 && c.centered.score === 0));
  const frozen = survey(
    model,
    raster(paths[2]),
    Array.from({ length: 48 }, (_, i) => i),
  );
  assert.equal(firstChange(frozen), offset(0, 0));
});

test("All ten labelled samples are paired before and after centering, including regressions", () => {
  const rows = report(model, paths);
  const counts = rows.reduce(
    (sum, row) =>
      sum.map(
        (v, i) =>
          v +
          [
            row.stats.raw,
            row.stats.centered,
            row.stats.fixed,
            row.stats.broken,
          ][i],
      ),
    [0, 0, 0, 0],
  );
  assert.deepEqual(counts, [178, 475, 317, 20]);
  for (const { stats, grid, digit } of rows) {
    assert.equal(stats.raw + stats.fixed - stats.broken, stats.centered);
    assert.equal(grid[offset(0, 0)].raw.winner, digit);
  }
  const [heading, ...csv] = toCSV(rows).trim().split(/\r?\n/);
  assert.match(heading, /digit,dx,dy/);
  assert.equal(csv.length, 810);
  assert.equal(
    new Set(csv.map((row) => row.split(",").slice(0, 3).join(","))).size,
    810,
  );
});

test("All 1,620 public comparisons round-trip. Links contain no drawing or neuron state", async () => {
  const { positionRoute, caseLink } = await import("../src/discovery/shift.ts");
  for (const bad of [
    "12/1/1",
    "3/8/0",
    "0/0/0?ink",
    "4/0.5/1",
    "1/-2/4/mask",
  ]) {
    assert.equal(positionRoute("#digits/shift/" + bad), null);
  }
  assert.equal(caseLink(-1, { x: 1, y: 1 }, false), null);
  for (const { grid, digit } of report(model, paths))
    for (const centered of [true, false])
      grid.forEach((c, index) =>
        assert.deepEqual(positionRoute(caseLink(digit, c, centered)), {
          digit,
          index,
          centered,
        }),
      );
});

test("Cropped and intact trials remain separate even for a fractional edge pixel", async () => {
  const { groups, totals } = await import("../src/discovery/shift.ts");
  const rows = report(model, paths);
  assert.deepEqual(totals(rows, groups["Moved intact"]), {
    cases: 25,
    raw: 20,
    centered: 25,
    fixed: 5,
    broken: 0,
  });
  assert.deepEqual(totals(rows, groups.Clipped), {
    cases: 775,
    raw: 148,
    centered: 440,
    fixed: 312,
    broken: 20,
  });
  assert.deepEqual(totals(rows, groups.Unmoved), {
    cases: 10,
    raw: 10,
    centered: 10,
    fixed: 0,
    broken: 0,
  });
});
