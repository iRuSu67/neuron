import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { bindModel, raster } from "../src/inference.ts";
import { readNetwork } from "../src/brain/network.ts";
import { shift, center } from "../src/discovery/shift.ts";
import paths from "../training/paths.json" with { type: "json" };
import {
  head,
  workspace,
  features,
  propagate,
  accumulate,
  update,
  copyState,
} from "../src/discovery/retrain/math.ts";

const { instance } = await WebAssembly.instantiate(
  readFileSync("src/neuron.wasm"),
);
const wasm = bindModel(instance);
const net = readNetwork(wasm.weight);
const near = (actual, target, tol = 1e-8) =>
  assert.ok(Math.abs(actual - target) < tol, actual + " vs " + target);
test("zero updates • Wasm probabilities on originals, translations, clipping and ambiguous inputs", () => {
  const before = structuredClone(net),
    model = head(net),
    a = workspace(model);
  assert.equal(model.w.length, 698);
  assert.equal(net.matrices[0].weights.length + 32 + model.w.length, 5338);
  let count = 0,
    uncertain = 0,
    max = 0;
  for (const path of paths)
    for (let y = -4; y <= 4; y++)
      for (let x = -4; x <= 4; x++) {
        const moved = shift(raster(path), x, y);
        for (const pixels of [moved, center(moved)]) {
          const { winner, layers } = wasm.fromPixels(pixels, []);
          const prediction = propagate(model, features(net, pixels), a);
          assert.equal(prediction, winner);
          const sorted = layers[3].toSorted((x, y) => y - x);
          if (sorted[0] - sorted[1] < 0.05) uncertain++;
          near(
            a.p.reduce((x, y) => x + y),
            1,
          );
          a.p.forEach((v, i) => {
            near(v, layers[3][i], 1e-5);
            max = Math.max(max, Math.abs(v - layers[3][i]));
          });
          count++;
        }
      }
  assert.equal(count, 1620);
  assert.ok(uncertain > 0);
  console.log({ count, uncertain, max });
  assert.deepEqual(net, before);
});

// Deliberately unpack the tiny network with explicit equations and no library kernels.
const start = [
  0.7, -0.25, 0.15, 0.8, 0.2, 0.3, 0.6, -0.5, 0.35, 0.1, -0.1, -0.3, 0.2, -0.15,
  0.04,
];
const samples = [
  [[1, 0.4], 0],
  [[0.5, 1], 2],
  [[-1, 0.3], 1],
];
const init = () => ({
  input: 2,
  hidden: 2,
  output: 3,
  w: Float64Array.from(start),
  m: new Float64Array(15),
  v: new Float64Array(15),
  step: 0,
});
function reference(w) {
  let loss = 0;
  for (const [[x, y], label] of samples) {
    const a = x * w[0] + y * w[1] + w[4],
      b = x * w[2] + y * w[3] + w[5];
    assert.ok(Math.min(Math.abs(a), Math.abs(b)) > 0.09);
    const out = [0, 1, 2].map((i) =>
      Math.exp(
        Math.max(0, a) * w[6 + 2 * i] +
          Math.max(0, b) * w[7 + 2 * i] +
          w[12 + i],
      ),
    );
    loss -= Math.log(out[label] / (out[0] + out[1] + out[2]));
  }
  return loss / 3;
}
test("independent 2×2×3 equations, all biases and weights by central differences, full Adam step", () => {
  const model = init(),
    a = workspace(model),
    snap = copyState(model);
  let sum = 0;
  for (const [x, y] of samples)
    sum += accumulate(model, Float64Array.from(x), y, a);
  near(sum / 3, reference(start));
  const numeric = start.map((_, i) => {
    const perturb = (d) =>
      reference(start.map((value, j) => value + (i === j ? d : 0)));
    return (perturb(1e-5) - perturb(-1e-5)) / 2e-5;
  });
  numeric.forEach((v, i) => near(a.g[i] / 3, v));
  update(model, a, 3, 0.003);
  assert.equal(model.step, 1);
  numeric.forEach((v, i) => {
    near(model.m[i], v * 0.1);
    near(model.v[i], v * v * 0.001);
    near(model.w[i], start[i] - (0.003 * v) / (Math.abs(v) + 1e-8));
  });
  assert.deepEqual(snap, init());
});
test("extreme logits keep finite loss, exact ties choose lowest, failures are explicit", () => {
  const model = init(),
    a = workspace(model),
    x = Float64Array.of(1, 1);
  model.w.fill(0);
  assert.equal(propagate(model, x, a), 0);
  model.w[12] = 1500;
  model.w[14] = -1500;
  near(accumulate(model, x, 2, a), 3000);
  model.w[12] = Infinity;
  assert.throws(() => propagate(model, x, a), /finite/);
  a.g[0] = NaN;
  assert.throws(() => update(model, a, 1, 0.003), /finite/);
});
