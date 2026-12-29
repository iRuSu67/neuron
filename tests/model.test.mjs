import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import ref from "./reference.json" with { type: "json" };
const { instance } = await WebAssembly.instantiate(
  readFileSync("src/neuron.wasm"),
);
const { buffer, memory, predict } = instance.exports;
const values = new Float32Array(memory.buffer, buffer(), 202);
for (let digit = 0; digit < 10; digit++)
  test("Wasm agrees with sklearn for " + digit, () => {
    values.set(ref.inputs[digit]);
    predict(0, 0);
    const scores = Array.from(values.slice(192));
    assert.equal(scores.indexOf(Math.max(...scores)), digit);
    assert.ok(Math.abs(scores.reduce((a, b) => a + b) - 1) < 1e-6);
    scores.forEach((v, i) =>
      assert.ok(Math.abs(v - ref.expected[digit][i]) < 1e-6),
    );
  });
test("muting a layer changes inference and reset restores it", () => {
  values.set(ref.inputs[7]);
  predict(0, 0);
  const baseline = values.slice();
  predict(-1, 65535);
  assert.equal(values.slice(144, 192).some(Boolean), false);
  assert.notDeepEqual(values.slice(192), baseline.slice(192));
  predict(0, 0);
  assert.deepEqual(values, baseline);
});
test("the sample 7 becomes a 3 when two hidden units are disabled", () => {
  values.set(ref.inputs[7]);
  predict(0, 1 | (1 << 15));
  assert.equal(values[176], 0);
  assert.equal(values[191], 0);
  assert.equal(values[195], Math.max(...values.slice(192)));
  predict(1 << 31, 0);
  assert.equal(values[175], 0);
});
test("microscope reconstructs each activation from incoming weights", () => {
  const input = ref.inputs[7].map((x, i) => (x + ref.inputs[3][i]) / 2);
  values.set(input);
  predict(0, 0);
  const w = instance.exports.weight;
  for (const [offset, src, width, count] of [
    [0, 0, 144, 32],
    [4640, 144, 32, 16],
  ]) {
    for (let n = 0; n < count; n++) {
      let sum = w(offset + width * count + n);
      for (let i = 0; i < width; i++)
        sum += values[src + i] * w(offset + n * width + i);
      assert.ok(Math.abs(Math.max(0, sum) - values[src + width + n]) < 0.00001);
    }
  }
});
