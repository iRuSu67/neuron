import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ref from "./reference.json" with { type: "json" };
import {
  expand,
  forward,
  inspect,
  maskId,
  readNetwork,
  trace,
  weightAt,
} from "../src/brain/network.ts";
import { layout, position, scene } from "../src/brain/anatomy.ts";
import { budget, visible } from "../src/brain/paint.ts";

const { instance } = await WebAssembly.instantiate(
  readFileSync("src/neuron.wasm"),
);
const { weight, buffer, memory, predict } = instance.exports;
const net = readNetwork(weight);
const pixel = ref.inputs[4];
const blend = pixel.map((v, i) => (v + ref.inputs[8][i]) / 2);
const big = expand(net);
const baseline = forward(net, pixel, []);

test("Brain matrix offsets and masks match the offline engine on intermediate values as well as scores", () => {
  const wasm = new Float32Array(memory.buffer, buffer(), 202);
  for (const input of [pixel, blend, ref.inputs[7]]) {
    for (const disabled of [[], [0], [31], [32], [47], [32, 47], [39]]) {
      const s = forward(net, input, disabled);
      wasm.set(input);
      predict(
        disabled.filter((n) => n < 32).reduce((m, n) => m | (1 << n), 0),
        disabled
          .filter((n) => n >= 32)
          .reduce((m, n) => m | (1 << (n - 32)), 0),
      );
      s.layers
        .flat()
        .forEach((x, i) =>
          assert.ok(Math.abs(x - wasm[i]) < 0.00002, "buffer index " + i),
        );
    }
  }
});

test("the opening trace supports a reversible intervention on a real hidden unit", () => {
  const path = trace(net, baseline);
  assert.deepEqual(
    path.map((n) => n.layer),
    [0, 1, 2, 3],
  );
  assert.equal(baseline.winner, 4);
  const h = path[2],
    id = maskId(net, h);
  assert.equal(id, 39);
  for (let j = 1; j < 4; j++) {
    const w = weightAt(net, path[j - 1], path[j]);
    const product = w * baseline.layers[j - 1][path[j - 1].index];
    const { products } = inspect(net, baseline, path[j]);
    assert.equal(product, Math.max(...products.map((row) => row.product)));
    assert.ok(product > 0);
  }
  const changed = forward(net, pixel, [id]);
  assert.equal(changed.winner, 8);
  assert.equal(changed.layers[2][h.index], 0);
  assert.ok(inspect(net, changed, h).sum > 0);
  assert.deepEqual(forward(net, pixel, []), baseline);
  assert.equal(maskId(net, path[0]), -1);
  assert.equal(maskId(net, path[3]), -1);
});

test("blank, partial and fully silenced inputs never invent a signal", () => {
  for (const model of [net, big]) {
    const empty = forward(model, Array(144).fill(0), []);
    assert.equal(empty.winner, -1);
    assert.deepEqual(trace(model, empty), []);
    assert.ok(empty.layers.flat().every((v) => v === 0));
    const partial = forward(model, [0.3, ...Array(143).fill(0)], []);
    assert.ok(partial.layers.flat().every(Number.isFinite));
    const off = forward(
      model,
      pixel,
      Array.from({ length: model.sizes[2] }, (_, i) => model.sizes[1] + i),
    );
    assert.deepEqual(trace(model, off), [{ layer: 3, index: off.winner }]);
    assert.ok(off.layers[2].every((v) => v === 0));
  }
});

test("expanded channels run dense inference, support individual masks and preserve normalized scores", () => {
  assert.equal(
    big.sizes.reduce((x, y) => x + y),
    4250,
  );
  assert.equal(
    big.matrices.reduce((a, m) => a + m.weights.length, 0),
    4509696,
  );
  assert.notEqual(
    big.matrices[0].weights[0],
    big.matrices[0].weights[32 * 144],
  );
  const s = forward(big, blend, []);
  const route = trace(big, s);
  assert.equal(route.length, 4);
  const changed = forward(big, blend, [maskId(big, route[2])]);
  assert.notDeepEqual(s.layers[3], changed.layers[3]);
  assert.equal(changed.layers[2][route[2].index], 0);
  // Recompute a subset independently by direct input products, then
  // normalize all output logits. No sampled drawing geometry participates.
  for (const signal of [s, changed]) {
    const logits = signal.layers[3].map(
      (_, index) => inspect(big, signal, { layer: 3, index }).sum,
    );
    const total = logits.reduce((sum, x) => sum + Math.exp(x), 0);
    logits.forEach((x, i) =>
      assert.ok(Math.abs(Math.exp(x) / total - signal.layers[3][i]) < 1e-10),
    );
    for (const layer of [1, 2]) {
      for (const index of [0, 1, 1011, 2047]) {
        const u = { layer, index };
        const sum = inspect(big, signal, u).products.reduce(
          (acc, p) => acc + p.product,
          big.matrices[layer - 1].bias[index],
        );
        if (!signal.disabled.includes(maskId(big, u)))
          assert.ok(
            Math.abs(Math.max(0, sum) - signal.layers[layer][index]) < 1e-8,
          );
      }
    }
  }
  assert.deepEqual(s, forward(big, blend, []));
});

test("every sampled axon and chase segment joins the corresponding units, even at low detail", () => {
  for (const model of [net, big]) {
    const signal = forward(model, pixel, []),
      graph = layout(model);
    const picked = { layer: 2, index: model.sizes[2] - 1 };
    const s = scene(model, graph, signal, picked);
    assert.equal(s.route.length, s.path.length - 1);
    assert.ok(visible(s, s.selected, 0));
    assert.ok(s.path.every((n) => visible(s, n, 0)));
    assert.ok(
      budget({ scene: s, detail: 3 }) > budget({ scene: s, detail: 0 }),
    );
    if (model.large)
      assert.ok(
        graph.nodes[1].some((n) => !visible(s, n, 0) && visible(s, n, 3)),
      );
    for (const w of [...graph.wires, ...s.route, ...s.links]) {
      assert.ok(w.points.every(Number.isFinite));
      assert.ok(position(w, 0).distanceTo(w.from.p) < 1e-5);
      assert.ok(position(w, 1).distanceTo(w.to.p) < 1e-5);
      assert.equal(w.from.layer + 1, w.to.layer);
      assert.equal(w.weight, weightAt(model, w.from, w.to));
    }
  }
});
