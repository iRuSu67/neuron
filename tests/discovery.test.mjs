import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ref from "./reference.json" with { type: "json" };
import {
  destinations,
  readStory,
  featured,
  remember,
  hasVisited,
} from "../src/discovery/story.ts";
import { assess, makeSlope, puzzles } from "../src/discovery/activities.ts";
import { generalization, lessons } from "../src/studio/lessons.ts";
import { forward, readNetwork, weightAt } from "../src/brain/network.ts";

const { instance } = await WebAssembly.instantiate(
  readFileSync("src/neuron.wasm"),
);
const net = readNetwork(instance.exports.weight);

test("the spotlight disables exactly its own neuron and the explanation follows both learned weight signs", () => {
  const model = (pixels, disabled) => forward(net, pixels, disabled);
  const before = readStory(model, ref.inputs[4], false);
  const after = readStory(model, ref.inputs[4], true);
  assert.equal(featured.layer, 2);
  assert.deepEqual(after.disabled, [net.sizes[1] + featured.index]);
  assert.deepEqual(after.layers[0], before.layers[0]);
  assert.deepEqual([before.winner, after.winner], [4, 8]);
  assert.ok(before.layers[2][featured.index] > 0);
  assert.equal(after.layers[2][featured.index], 0);
  assert.ok(weightAt(net, featured, { layer: 3, index: before.winner }) > 0);
  assert.ok(weightAt(net, featured, { layer: 3, index: after.winner }) < 0);
  assert.deepEqual(readStory(model, ref.inputs[4], false), before);
});
test("the index gives each existing experiment a unique invitation and route", () => {
  assert.deepEqual(destinations.map((d) => d.id).sort(), [
    "academy",
    "arena",
    "brain",
    "circuit",
    "digits",
    "training",
  ]);
  assert.equal(new Set(destinations.map((d) => d.action)).size, 6);
  assert.ok(destinations.every((d) => d.line && d.next));
});
test("the welcome can be replayed even in contexts with no web storage", () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const memory = new Map();
  try {
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: {
        getItem: (k) => memory.get(k),
        setItem: (k, v) => memory.set(k, v),
      },
    });
    assert.equal(hasVisited(), false);
    remember();
    assert.equal(hasVisited(), true);
    assert.equal(memory.size, 1);
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      get() {
        throw new Error("unavailable");
      },
    });
    assert.equal(hasVisited(), false);
    assert.doesNotThrow(remember);
  } finally {
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else delete globalThis.localStorage;
  }
});
test("every Academy activity evaluates real results and keeps the existing lesson order", () => {
  assert.equal(puzzles.length, lessons.length);
  const slope = makeSlope(),
    runs = generalization();
  const trial = (lesson, value = 0, mask = []) =>
    assess(
      lesson,
      value,
      mask,
      (ids) => forward(net, ref.inputs[7], ids),
      slope,
      runs,
    );
  assert.equal(trial(0, 0.7).pass, false);
  assert.equal(trial(0, 1).pass, true);
  assert.equal(trial(1, 0).pass, false);
  assert.equal(trial(1, 4).pass, true);
  const larger = trial(1, 8);
  assert.ok(larger.trial.accuracy >= 0.95);
  assert.equal(larger.pass, false);
  assert.match(larger.response, /smaller choice/);
  for (const delta of [-2, -0.05, 0, 0.05, 1]) {
    const result = trial(2, delta);
    assert.equal(result.loss, slope.values[Math.round((delta + 2) * 20)]);
    assert.equal(result.pass, result.loss < slope.before);
  }
  assert.equal(trial(3, 0, [32]).pass, false);
  assert.equal(trial(3, 0, [32, 47]).pass, true);
  assert.equal(trial(3, 0, [32, 47, 33]).pass, false);
  assert.deepEqual(
    runs.filter((_, i) => trial(4, i).pass).map((r) => r.epoch),
    [200],
  );
});
