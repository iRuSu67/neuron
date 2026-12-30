import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  compare,
  flipPair,
  order,
  percent,
  precise,
} from "../src/discovery/understand/compare.ts";
import { forward, readNetwork } from "../src/brain/network.ts";
import { assess, makeSlope } from "../src/discovery/activities.ts";
import { xorTrial } from "../src/studio/lessons.ts";
import { forward as classify, scratch } from "../src/learning.ts";
import ref from "./reference.json" with { type: "json" };

const { instance } = await WebAssembly.instantiate(
  readFileSync("src/neuron.wasm"),
);
const net = readNetwork(instance.exports.weight);
test("Pair edits are independent of all other silenced units, even after a partial restore", () => {
  const mask = [0, 31, 46];
  const off = flipPair(mask);
  assert.deepEqual(off, [0, 31, 46, 32, 47]);
  assert.deepEqual(flipPair([0, 31, 46, 47]), off);
  assert.deepEqual(flipPair(off), mask);
  assert.deepEqual(
    forward(net, ref.inputs[7], mask),
    forward(net, ref.inputs[7], flipPair(off)),
  );
});
test("No-change explanation distinguishes a tiny real movement from a quiet neuron", () => {
  const base = forward(net, ref.inputs[0], []);
  const muted = forward(net, ref.inputs[0], flipPair([]));
  assert.equal(percent(base.layers[3][0]), percent(muted.layers[3][0]));
  assert.notEqual(base.layers[3][0], muted.layers[3][0]);
  assert.match(compare(base, muted), /Still 0/);
  assert.doesNotMatch(compare(base, muted), /stayed the same/);
  const quiet = base.layers[2].indexOf(0);
  assert.ok(quiet >= 0);
  assert.match(
    compare(base, forward(net, ref.inputs[0], [32 + quiet])),
    /stayed the same/,
  );
  const seven = forward(net, ref.inputs[7], []);
  assert.match(
    compare(seven, forward(net, ref.inputs[7], flipPair([]))),
    /7 to 3/,
  );
});
test("Model order wins over rounded labels, including ties, very small scores and blank input", () => {
  const result = (values) => ({
    layers: [[], [], [], values],
    winner: values.indexOf(Math.max(...values)),
    blank: false,
    disabled: [],
  });
  const near = result([0.49999, 0.50001, 0]);
  assert.equal(percent(0.49999), percent(0.50001));
  assert.deepEqual(order(near.layers[3]), [1, 0, 2]);
  assert.doesNotMatch(compare(near, near), /tie/);
  const tied = result([0.5, 0.5, 0]);
  assert.deepEqual(order(tied.layers[3]), [0, 1, 2]);
  assert.match(compare(near, tied), /tie/);
  assert.notEqual(precise(0.0000000002), precise(0.0000000001));
  assert.equal(compare(near, { blank: true }), "");
});
test("All plotted XOR examples use the same unseen points and reproduce the counted hits", () => {
  let first;
  for (const units of [0, 1, 4, 8]) {
    const { net, w, accuracy, validation } = xorTrial(units),
      a = scratch(net);
    first ??= validation;
    assert.deepEqual(validation, first);
    const hits = validation.filter(
      (p) => classify(net, w, p.x, p.y, a) >= 0 === Boolean(p.label),
    );
    assert.equal(hits.length / validation.length, accuracy);
  }
});
test("A failed dial or slope attempt points in the direction of a real improvement", () => {
  const slope = makeSlope();
  const attempt = (i, v) => assess(i, v, [], () => assert.fail(), slope, null);
  assert.match(attempt(0, 1.5).response, /Reduce/);
  assert.match(attempt(0, 0.7).response, /Increase/);
  assert.match(attempt(2, 0.05).response, /left/);
  assert.ok(attempt(2, -0.05).pass);
});
