import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { readNetwork, forward } from "../src/brain/network.ts";
import {
  suggest,
  compare,
  percent,
} from "../src/discovery/understand/compare.ts";
import { population, finishGeneration } from "../src/arena/evolution.ts";
import { Match } from "../src/arena/match.ts";
import fixtures from "./reference.json" with { type: "json" };

const {
  instance: { exports: engine },
} = await WebAssembly.instantiate(readFileSync("src/neuron.wasm"));
const net = readNetwork(engine.weight);
const run = (pixels, disabled) => {
  const memory = new Float32Array(engine.memory.buffer, engine.buffer(), 202);
  memory.set(pixels);
  engine.predict(
    ...[0, 32].map((start) =>
      disabled
        .filter((i) => i >= start && i < start + 32)
        .reduce((mask, i) => mask | (1 << (i - start)), 0),
    ),
  );
  const layers = [0, 144, 176, 192].map((n, i) =>
    Array.from(memory.slice(n, [144, 176, 192, 202][i])),
  );
  return {
    layers,
    disabled,
    blank: false,
    winner: layers[3].indexOf(Math.max(...layers[3])),
  };
};
test("A suggested switch tests the current pixels and only weakens the guess or changes it", () => {
  const found = new Set();
  for (const pixels of fixtures.inputs.slice(0, 10))
    for (const mask of [[], [32], [32, 47], [1, 6, 33]]) {
      const before = run(pixels, mask);
      const hint = suggest(before, run);
      const options = Array.from({ length: 48 }, (_, i) => i)
        .filter((i) => !mask.includes(i))
        .map((i) => run(pixels, [...mask, i]));
      const changes = options.some((s) => s.winner !== before.winner);
      if (!hint) {
        assert.ok(!changes);
        assert.ok(
          options.every(
            (s) =>
              s.layers[3][before.winner] >= before.layers[3][before.winner],
          ),
        );
        continue;
      }
      const { id, after } = hint;
      found.add(id);
      assert.ok(!mask.includes(id));
      assert.deepEqual(after, run(pixels, [...mask, id]));
      assert.equal(changes, after.winner !== before.winner);
      assert.ok(
        changes ||
          after.layers[3][before.winner] < before.layers[3][before.winner],
      );
      const ref = forward(net, pixels, [...mask, id]);
      assert.equal(ref.winner, after.winner);
      ref.layers[3].forEach((v, i) =>
        assert.ok(Math.abs(v - after.layers[3][i]) < 1e-4),
      );
      assert.doesNotMatch(
        compare(before, after),
        /Try turning off|different neuron|Compare the two/,
      );
    }
  assert.ok(found.size > 3);
  assert.equal(
    suggest({ blank: true }, () => assert.fail()),
    null,
  );
  assert.equal(
    suggest(
      run(
        fixtures.inputs[0],
        Array.from({ length: 48 }, (_, i) => i),
      ),
      run,
    ),
    null,
  );
  assert.equal(percent(1.462e-6), "<0.1%");
});
test("Blue dunes records the actual fall, and keeps the final tournament scores", () => {
  const teams = [0.15, 0.7].map((mutation) => {
    const p = population({ seed: 42, mutation });
    for (let g = 0; g < 8; g++) finishGeneration(p);
    return p.champion.weights;
  });
  const m = new Match(...teams, true);
  while (!m.done) m.advance();
  assert.deepEqual(m.totals, [2463, 3643]);
  const fall = m.results[1].contacts[1];
  assert.equal(fall.reason, "Knee hit the ground");
  assert.equal(fall.tick, 581);
  assert.ok(Number.isFinite(fall.x) && Number.isFinite(fall.y));
  assert.equal(m.results[1].contacts[0], null);
});
