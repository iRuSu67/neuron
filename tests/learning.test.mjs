import test from "node:test";
import assert from "node:assert/strict";
import {
  build,
  dataset,
  settings,
  record,
  evaluate,
  advance,
  makeRun,
  seek,
  train,
} from "../src/learning.ts";

const samples = dataset("XOR", 12);
for (const activation of ["Tanh", "ReLU"]) {
  test(activation + " backprop matches independent central differences", () => {
    const net = build({ ...settings, widths: [3, 4], activation });
    const frame = record(net, samples);
    const grad = evaluate(net, frame.w, samples).gradient;
    const eps = 1e-6;
    for (let i = 0; i < frame.w.length; i++) {
      const w = frame.w.slice();
      w[i] += eps;
      const upper = evaluate(net, w, samples).loss;
      w[i] -= 2 * eps;
      const lower = evaluate(net, w, samples).loss;
      assert.ok(Math.abs((upper - lower) / (2 * eps) - grad[i]) < 1e-6);
    }
  });
}
test("restoring epoch 19 and resuming reproduces every optimizer value", () => {
  const run = makeRun(settings);
  train(run, 52);
  const original = run.history[52];
  seek(run, 19);
  assert.equal(run.history.length, 53);
  train(run, 1);
  assert.equal(run.history.length, 21);
  train(run, 32);
  assert.deepEqual(run.history[52], original);
});
test("zero hidden layers cannot fit XOR like a nonlinear model", () => {
  for (const widths of [[], settings.widths]) {
    const net = build({ ...settings, widths });
    let f = record(net, samples);
    for (let i = 0; i < 100; i++) f = advance(net, f, samples, settings.rate);
    assert.ok(widths.length ? f.accuracy > 0.96 : f.accuracy < 0.8);
  }
});
for (const shape of ["Spirals", "Rings", "Moons", "XOR"]) {
  test("held-out " + shape + " converges from the default seed", () => {
    const run = makeRun({ ...settings, shape });
    train(run, 160);
    const f = run.history[160];
    assert.ok(f.loss < run.history[0].loss * 0.3);
    assert.ok(evaluate(run.net, f.w, run.validation).accuracy > 0.95);
  });
}
