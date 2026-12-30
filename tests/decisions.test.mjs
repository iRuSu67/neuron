import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ref from "./reference.json" with { type: "json" };
import { readNetwork, forward } from "../src/brain/network.ts";
import { compare } from "../src/discovery/understand/compare.ts";
import {
  explain,
  cover,
  mapInk,
} from "../src/discovery/understand/evidence.ts";
const {
  instance: { exports: wasm },
} = await WebAssembly.instantiate(readFileSync("src/neuron.wasm"));
const net = readNetwork(wasm.weight);
const classify = (pixels, mask) => forward(net, pixels, mask);
test("Each intervention is compared to the immediately preceding guess, including a partial restore", () => {
  const off = classify(ref.inputs[7], [32, 47]),
    part = classify(ref.inputs[7], [32]);
  assert.match(compare(off, part), /3 to 7/);
  assert.match(compare(off, part), /for 7/);
  assert.match(compare(part, off), /7 to 3/);
  const a = {
    winner: 1,
    layers: [[], [], [], [0.04, 0.6, 0.36]],
    disabled: [],
  };
  const b = {
    winner: 1,
    layers: [[], [], [], [0.24, 0.61, 0.15]],
    disabled: [1],
  };
  assert.match(compare(a, b), /for 1/);
});
test("The explanation accounts for the entire winning margin, including the output biases", () => {
  for (const input of ref.inputs)
    for (const mask of [[], [39], [32, 47], [0, 2, 31, 46]]) {
      const actual = classify(input, mask),
        start = classify(input, []);
      const e = explain(net, actual, start);
      const p = actual.layers[3];
      if (start.winner !== actual.winner) assert.equal(e.other, start.winner);
      assert.ok(Math.abs(Math.log(p[e.winner] / p[e.other]) - e.margin) < 1e-7);
      assert.ok(e.margin >= 0);
      assert.ok(
        Math.abs(e.bias + e.terms.reduce((s, n) => s + n.value, 0) - e.margin) <
          1e-8,
      );
    }
});
test("Covering ink keeps the drawing and all switches intact and agrees with Wasm", () => {
  const input = ref.inputs[7].slice(),
    masked = [32, 47],
    s = classify(input, masked);
  const e = explain(net, s, classify(input, []));
  const m = mapInk(net, s, e.other, classify);
  assert.ok(m.best >= 0 && input[m.best] > 0);
  for (let i = 0; i < input.length; i++) {
    const next = cover(s, i, classify);
    assert.deepEqual(next.disabled, masked);
    const f = new Float32Array(wasm.memory.buffer, wasm.buffer(), 202);
    f.fill(0);
    f.set(input);
    f[i] = 0;
    wasm.predict(0, 32769);
    assert.ok(
      next.layers[3].every((v, j) => Math.abs(v - f[192 + j]) < 0.00002),
    );
    if (!input[i]) assert.equal(m.effects[i], 0);
  }
  assert.deepEqual(input, ref.inputs[7]);
  const dot = Array(144).fill(0);
  dot[0] = 1;
  assert.ok(cover(classify(dot, []), 0, classify).blank);
});

import { garage, skipHeat, testDriver } from "../src/playground/grid.ts";
import { tracks } from "../src/driving.ts";
test("The actual Harbor winner goes to Summit with all 42 weights and neither career changes", () => {
  const g = garage(tracks[0]),
    other = garage(tracks[1]);
  for (const choice of [2, 0, 3, 1]) {
    g.choice = choice;
    skipHeat(g);
  }
  const car = g.race.leader;
  assert.equal(car.id, 20);
  assert.equal(car.finished, 840);
  const before = structuredClone([
    car,
    g.results,
    other.results,
    other.race.cars[0],
  ]);
  const drive = testDriver(other.track, car).race;
  assert.ok(drive.done);
  assert.equal(drive.cars.length, 1);
  assert.equal(drive.leader.id, car.id);
  assert.notEqual(drive.leader.genes, car.genes);
  assert.deepEqual(drive.leader.genes, car.genes);
  assert.equal(drive.leader.stopped, 299);
  assert.equal(drive.leader.reason, "Left the road");
  assert.equal(testDriver(g.track, car).race.leader.finished, 840);
  assert.deepEqual([car, g.results, other.results, other.race.cars[0]], before);
});
