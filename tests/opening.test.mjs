import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import samples from "../training/paths.json" with { type: "json" };
import { bindModel, raster } from "../src/inference.ts";
import {
  measure,
  trace,
  crossing,
  leaders,
} from "../src/discovery/essay/measures.ts";

const { instance } = await WebAssembly.instantiate(
  readFileSync("src/neuron.wasm"),
);
const model = bindModel(instance);
const study = measure(model, samples[9]);
const pixels = raster(samples[9]);
const weighted = (start, n, j, inputs, count) => {
  let z = model.weight(start + n * count + j);
  for (let i = 0; i < n; i++) z += inputs[i] * model.weight(start + n * j + i);
  return z;
};
const close = (a, b, tolerance = 1e-5) =>
  assert.ok(Math.abs(a - b) < tolerance, a + " != " + b);

test("the inspected part, complement and bias account for the same active neuron at all 144 locations", () => {
  const { cells, neuron, c } = study;
  assert.equal(pixels[cells[0]], 0);
  assert.ok(pixels[cells[1]] > 0 && pixels[cells[1]] < 1);
  assert.equal(pixels[cells[2]], 1);
  const total = weighted(0, 144, neuron, pixels, 32);
  assert.ok(total > 0);
  close(total, model(samples[9], []).layers[1][neuron]);
  for (const [i, v] of pixels.entries()) {
    const t = trace(study, i);
    assert.equal(t.value, v);
    assert.equal(t.weight, model.weight(neuron * 144 + i));
    assert.equal(t.term, v * t.weight);
    assert.equal(t.bias, model.weight(32 * 144 + neuron));
    close(t.term + t.other + t.bias, total, 1e-10);
    close(t.level, total, 1e-10);
  }
  assert.deepEqual(c.a.layers, model(samples[9], []).layers);
});

test("intact translations and a single edit, independently reducing all ten output rows at every step", () => {
  const { positions, readings, low, high, key, dial, flip } = study;
  const secondStart = (144 + 1) * 32;
  const lastStart = secondStart + (32 + 1) * 16;
  assert.equal(key, 0);
  close(low, 4.65246);
  close(high, 11.31525);
  for (const [offset, r] of positions.entries()) {
    const translated = new Float32Array(144);
    pixels.forEach((v, i) => {
      if (v !== 0) {
        assert.ok((i % 12) + offset < 12);
        translated[i + offset] = v;
      }
    });
    assert.deepEqual(r.layers[0], [...translated]);
    const reference = model.fromPixels(translated, []);
    assert.deepEqual(readings[offset].scores, reference.layers[3]);
    assert.equal(readings[offset].winner, [9, 9, 5][offset]);
    close(r.layers[2][key], weighted(secondStart, 32, key, r.layers[1], 16));
  }
  const saved = positions[2].layers[2];
  for (const [amount, r] of dial.entries()) {
    const values = saved.map((v, i) =>
      i === key ? low * (1 - amount / 100) + (high * amount) / 100 : v,
    );
    values.forEach((v, i) => close(v, r.levels[i], 1e-10));
    const exps = Array.from({ length: 10 }, (_, j) =>
      Math.exp(weighted(lastStart, 16, j, values, 10)),
    );
    const total = exps.reduce((a, b) => a + b);
    exps.forEach((x, j) => close(x / total, r.scores[j]));
    assert.equal(r.winner, exps.indexOf(Math.max(...exps)));
    assert.equal(r.edited, amount !== 0);
  }
  assert.deepEqual(flip, [22, 23]);
  close(dial[0].scores[5], 0.83824);
  close(dial.at(-1).scores[9], 0.97374);
  assert.equal(dial.at(-1).levels[key], high);
  assert.deepEqual(dial[0].levels, saved);
});

test("crossings ignore rounded labels, ties and third winners", () => {
  const check = (...rows) =>
    crossing(
      rows.map((scores) => ({ scores })),
      0,
      1,
    );
  const left = [0.50001, 0.49999, 0],
    right = [0.49999, 0.50001, 0],
    tie = [0.5, 0.5, 0];
  assert.deepEqual(leaders(tie), [0, 1]);
  assert.deepEqual(check(left, right), [0, 1]);
  assert.deepEqual(check(left, tie, tie, right), [0, 3]);
  assert.equal(check(left, tie), undefined);
  assert.equal(check(left, [0.2, 0.2, 0.6], right), undefined);
  assert.equal(check(left, [1 / 3, 1 / 3, 1 / 3], right), undefined);
  assert.equal(check(left, left, left), undefined);
});
