import { test } from "node:test";
import assert from "node:assert/strict";
import { makeRun, settings, seek, train, advance } from "../src/learning.ts";
import {
  pack,
  unpack,
  openRun,
  readVault,
  serialize,
} from "../src/studio/archive.ts";
import { trace, coordinates } from "../src/studio/trace.ts";

test("portable run preserves history, current cursor, rate changes and next step", () => {
  const run = makeRun(settings);
  train(run, 10);
  train(run, 16, 0.01);
  seek(run, 14);
  const record = pack(run, 0.001, "Test run");
  const copy = openRun(unpack(serialize(record)));
  assert.deepEqual(copy.history, run.history);
  assert.equal(copy.cursor, 14);
  assert.equal(record.next, 0.001);
  train(run, 1, 0.001);
  train(copy, 1, record.next);
  assert.deepEqual(run.history, copy.history);
});
test("rejects malformed or unbounded archives, isolates bad storage entries", () => {
  const clean = pack(makeRun(settings), 0.03, "Valid");
  for (const bad of [
    { ...clean, version: 9 },
    { ...clean, cursor: -1 },
    { ...clean, schedule: "0".repeat(601) },
    { ...clean, schedule: "a" },
    { ...clean, next: 7 },
    { ...clean, config: { ...settings, widths: [1000000] } },
    { ...clean, config: { ...settings, seed: 1.5 } },
    null,
    {},
  ])
    assert.throws(() => unpack(JSON.stringify(bad)));
  assert.throws(() => unpack(" ".repeat(18000) + JSON.stringify(clean)));
  assert.deepEqual(readVault(JSON.stringify([null, clean, {}])), [clean]);
  assert.deepEqual(readVault("bad data"), []);
});
for (const widths of [[], [5], [3, 4, 5]]) {
  test(
    "gradient trace matches the next update for " +
      widths.length +
      " hidden layers",
    () => {
      const r = makeRun({ ...settings, widths });
      train(r, 7);
      const f = r.history[7];
      const expected = advance(r.net, f, r.data, 0.01);
      const params = coordinates(r.net);
      assert.equal(params.length, f.w.length);
      for (const { index } of params) {
        const t = trace(r, f, index, 0.01);
        assert.ok(
          Math.abs(t.parts.reduce((s, v) => s + v, 0) - f.gradient[index]) <
            1e-12,
        );
        assert.ok(Math.abs(t.numeric - f.gradient[index]) < 1e-7);
        assert.equal(t.after, expected.w[index]);
      }
    },
  );
}
import {
  activation,
  xorTrial,
  slopeTrial,
  generalization,
} from "../src/studio/lessons.ts";
test("graded exercises have solutions derived from real model outputs", () => {
  assert.ok(Math.abs(activation(1) - 0.7) < 1e-8);
  assert.ok(xorTrial(0).accuracy < 0.75 && xorTrial(4).accuracy > 0.95);
  const t = slopeTrial();
  assert.ok(t.loss(-0.05 * Math.sign(t.slope)) < t.before);
  const trials = generalization();
  const best = trials.reduce((a, b) => (a.validation < b.validation ? a : b));
  assert.ok(best.epoch > 0 && best.epoch < 600);
  assert.ok(best.train > trials.at(-1).train);
});
import { compareFrames } from "../src/studio/trace.ts";
import { evaluate } from "../src/learning.ts";
test("comparison measures only the selected validation transitions", () => {
  const run = makeRun(settings);
  train(run, 80);
  const [a, b] = [run.history[0], run.history[80]];
  const c = compareFrames(run, a, b),
    reverse = compareFrames(run, b, a);
  assert.equal(c.fixed, reverse.lost);
  assert.equal(c.lost, reverse.fixed);
  assert.equal(c.left, evaluate(run.net, a.w, run.validation).accuracy);
  assert.equal(c.right, evaluate(run.net, b.w, run.validation).accuracy);
  assert.equal(c.fixed - c.lost, (c.right - c.left) * c.n);
  assert.equal(compareFrames(run, b, b).fixed, 0);
});
import {
  runFragment,
  parseShared,
  sharedPrefix,
} from "../src/studio/archive.ts";
test("sharing omits the local name, preserves the history and rejects invalid fragments", () => {
  const r = makeRun(settings);
  train(r, 5);
  const entry = pack(r, 0.1, "Name · 名前");
  const fragment = runFragment(entry);
  assert.match(fragment, /^#training\/run\/[a-z0-9_-]+$/i);
  assert.deepEqual(parseShared(fragment), { ...entry, name: "Shared run" });
  assert.throws(() => parseShared("#training"));
  assert.throws(() => parseShared(sharedPrefix + "a".repeat(1801)));
  assert.throws(() => parseShared(sharedPrefix + btoa("{}")));
});
