import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readNetwork } from "../src/brain/network.ts";
import { bindModel, raster } from "../src/inference.ts";
import { random } from "../src/learning.ts";
import paths from "../training/paths.json" with { type: "json" };
import { shift } from "../src/discovery/shift.ts";
import { features, head } from "../src/discovery/retrain/math.ts";
import {
  advance,
  finish,
  prepare,
  evaluate,
  reproduce,
} from "../src/discovery/retrain/run.ts";
import {
  generate,
  order,
  shape,
  practiceRaster,
  ink,
} from "../src/discovery/retrain/data.ts";
import {
  standard,
  validate,
  parseRecipe,
  policy,
  modelId,
  retrainRoute,
} from "../src/discovery/retrain/recipe.ts";
import { report } from "../src/discovery/retrain/evidence.ts";
const wasm = bindModel(
  (await WebAssembly.instantiate(readFileSync("src/neuron.wasm"))).instance,
);
const net = readNetwork(wasm.weight);
const base = structuredClone(net);
const runToEnd = (run) => {
  for (let i = run.history.length - 1; i < policy.passes; i++)
    finish(advance(run));
};
const standardRun = finish(prepare(net, standard));
runToEnd(standardRun);
const result = finish(evaluate(standardRun));

test("all public cases preserve the map suffix, including centering, and no personal route is accepted", () => {
  assert.equal(retrainRoute("#digits/retrain").source, standard.source);
  for (let digit = 0; digit < 10; digit++)
    for (let x = -4; x <= 4; x++)
      for (let y = -4; y <= 4; y++)
        for (const centered of [true, false]) {
          const suffix =
            "/" + [digit, x, y].join("/") + (centered ? "/centered" : "");
          const source = "#digits/retrain" + suffix;
          assert.deepEqual(retrainRoute(source), {
            source,
            x,
            y,
            centered,
            digit,
            back: "#digits/shift" + suffix,
          });
        }
  for (const text of [
    "/current",
    "/9/2/0/mask",
    "/3/5/0",
    "/7/-2.5/0",
    "/9/2/0?ink",
    "/0/0/0/centered/",
  ])
    assert.equal(retrainRoute("#digits/retrain" + text), null);
  assert.equal(retrainRoute("#digits/shift"), null);
});

test("CLI and browser recipe parser reject bad settings, unbounded input and any imported state", () => {
  for (const input of [
    null,
    [],
    {},
    false,
    { ...standard, version: 0 },
    { ...standard, seed: -1 },
    { ...standard, source: "file:///a" },
    { ...standard, source: "#digits/retrain/current" },
    ...[-1, 4, 1.5, 1e10, Infinity, NaN, "2"].map((radius) => ({
      ...standard,
      radius,
    })),
    { ...standard, w: [1] },
    { ...standard, passes: 1e8 },
    { ...standard, prediction: 9 },
  ]) {
    assert.throws(() => validate(input));
    assert.throws(() => parseRecipe(JSON.stringify(input)));
    assert.throws(() => finish(prepare(net, input)));
  }
  for (const text of [
    "",
    "{}",
    "undefined",
    "{",
    " ".repeat(256) + JSON.stringify(standard),
    JSON.stringify(standard).replace('"radius":2', '"radius":1e999'),
  ])
    assert.throws(() => parseRecipe(text));
  assert.deepEqual(parseRecipe(JSON.stringify(standard)), standard);
  assert.throws(() =>
    execFileSync(process.execPath, ["scripts/retrain.mjs", "--recipe", "{}"], {
      stdio: "ignore",
    }),
  );
});

test("optimized practice raster is pixel-identical to the production raster for the entire cohort", () => {
  const rng = random(standard.seed + 20000);
  const samples = Object.values(standardRun.data)
    .flat()
    .sort((a, b) => a.id - b.id);
  for (const pair of samples) {
    const strokes = shape(pair.label, rng);
    assert.deepEqual(practiceRaster(strokes), raster(strokes));
    assert.deepEqual(pair.clean, raster(strokes));
  }
});

test("balanced disjoint identities and pixels, no map samples, held-out sets independent of practice radius", () => {
  const key = (p) => Buffer.from(p.buffer).toString("base64");
  const originals = new Set();
  for (const path of paths)
    for (let i = -4; i <= 4; i++)
      for (let j = -4; j <= 4; j++)
        originals.add(key(shift(raster(path), i, j)));
  for (const radius of [0, 1, 2, 3]) {
    const data = finish(generate({ ...standard, radius }));
    const pixels = new Set(originals),
      ids = new Set();
    for (const [split, pairs] of Object.entries(data)) {
      const n = policy[split];
      assert.equal(pairs.length, n);
      assert.deepEqual(
        pairs.map((p) => p.id),
        result.splits[split],
      );
      for (let d = 0; d < 10; d++)
        assert.equal(pairs.filter((p) => p.label === d).length, n / 10);
      if (split !== "practice")
        assert.deepEqual(pairs, standardRun.data[split]);
      for (const [index, p] of pairs.entries()) {
        assert.deepEqual(p.clean, standardRun.data[split][index].clean);
        assert.ok(!ids.has(p.id));
        ids.add(p.id);
        const k = split === "practice" ? radius : policy.testRadius;
        assert.ok(Math.abs(p.x) <= k && Math.abs(p.y) <= k);
        assert.equal(!!(p.x || p.y), !!k);
        assert.deepEqual(shift(p.clean, p.x, p.y), p.moved);
        assert.equal(p.kept, ink(p.moved) / ink(p.clean));
        assert.ok(p.kept > 0 && p.kept <= 1);
        for (const raster of k ? [p.clean, p.moved] : [p.clean]) {
          assert.ok(!pixels.has(key(raster)));
          pixels.add(key(raster));
        }
      }
    }
    assert.equal(ids.size, 1600);
  }
});

test("unchanged model identifier, first layer and cached features, no mutable state shared with the copies", () => {
  const snapshot = structuredClone(standardRun.base);
  assert.equal(
    modelId,
    "sha256:" +
      createHash("sha256")
        .update(readFileSync("engine/model.bin"))
        .digest("hex"),
  );
  assert.deepEqual(net, base);
  assert.deepEqual(net, readNetwork(wasm.weight));
  assert.deepEqual(snapshot, head(base));
  for (const { pair, clean, moved } of standardRun.practice) {
    assert.deepEqual(features(base, pair.clean), clean);
    assert.deepEqual(features(base, pair.moved), moved);
  }
  const initial = standardRun.history[0];
  for (const name of ["usual", "shifted"]) {
    assert.notEqual(initial[name].w, standardRun.base.w);
    assert.deepEqual(initial[name], snapshot);
    assert.notDeepEqual(standardRun.history.at(-1)[name].w, snapshot.w);
  }
});

test("pass numbers, shuffled coverage, budgets, rollback, interruption inside a batch and bounded history", () => {
  const run = finish(prepare(net, standard));
  assert.throws(() => finish(evaluate(run)));
  for (let pass = 1; pass <= 24; pass++) {
    const schedule = order(42, pass);
    assert.equal(new Set(schedule).size, 1000);
    assert.equal(Math.max(...schedule), 999);
    const interrupted = advance(run);
    assert.equal(interrupted.next().done, false);
    interrupted.return();
    assert.equal(run.history.length, pass);
    const frame = finish(advance(run));
    assert.equal(frame.pass, pass);
    assert.equal(frame.updates, pass * 25);
    assert.equal(run.history[pass].usual.step, run.history[pass].shifted.step);
    assert.ok(Number.isFinite(frame.loss.shifted + frame.loss.usual));
  }
  assert.throws(() => finish(advance(run)));
  assert.throws(() => finish(advance(run, -1)));
  assert.throws(() => finish(advance(run, 100000)));
  assert.deepEqual(run.history, standardRun.history);
  finish(advance(run, 3));
  assert.equal(run.history.length, 5);
  runToEnd(run);
  assert.equal(run.history.length, 25);
  assert.deepEqual(run.history, standardRun.history);
  assert.deepEqual(finish(evaluate(run)), result);
});

test("zero translation makes both arms bit-identical, with neither fixes nor regressions", () => {
  const run = finish(prepare(net, { ...standard, radius: 0 }));
  runToEnd(run);
  for (const c of run.history) {
    assert.deepEqual(c.usual, c.shifted);
    assert.deepEqual(c.frame.usual, c.frame.shifted);
  }
  for (const row of finish(evaluate(run)).test.rows)
    assert.equal(row.usual, row.shifted);
});

test("perturbing only final labels cannot affect learned weights, optimizer state or development history", () => {
  const altered = finish(prepare(net, standard));
  for (const pair of altered.data.test) pair.label = (pair.label + 1) % 10;
  runToEnd(altered);
  assert.deepEqual(altered.history, standardRun.history);
  const other = finish(evaluate(altered));
  assert.deepEqual(other.development, result.development);
  assert.notDeepEqual(other.test.totals, result.test.totals);
  assert.deepEqual(
    other.test.rows.map((t) => t.shifted),
    result.test.rows.map((t) => t.shifted),
  );
});

test("paired accounting from raw cases, reference predictions, ordinary cost and empty marks", () => {
  const rows = result.test.rows;
  assert.equal(rows.length, 800);
  for (const [i, row] of rows.entries()) {
    const pair = standardRun.data.test[Math.floor(i / 2)];
    const pixels = i % 2 ? pair.moved : pair.clean;
    assert.equal(pair.id, row.id);
    assert.equal(wasm.fromPixels(pixels, []).winner, row.original);
  }
  const select = {
    moved: (r) => r.x !== 0 || r.y !== 0,
    ordinary: (r) => !r.x && !r.y,
    intact: (r) => !!(r.x || r.y) && r.kept === 1,
    clipped: (r) => r.kept < 1,
  };
  for (const [i, partition] of [
    result.test.totals,
    ...result.test.byDigit,
  ].entries()) {
    for (const [group, c] of Object.entries(partition)) {
      const subset = rows.filter(
        (t) => select[group](t) && (!i || i - 1 === t.label),
      );
      assert.equal(subset.length, c.n);
      for (const name of ["original", "usual", "shifted"])
        assert.equal(subset.filter((t) => t.label === t[name]).length, c[name]);
      assert.equal(
        c.fixes,
        subset.filter((t) => t.label !== t.usual && t.label === t.shifted)
          .length,
      );
      assert.equal(
        c.regressions,
        subset.filter((t) => t.label === t.usual && t.label !== t.shifted)
          .length,
      );
    }
  }
  for (const split of ["practice", "development", "test"])
    for (const block of [result[split].totals, ...result[split].byDigit])
      for (const c of Object.values(block)) {
        assert.equal(c.usual + c.fixes - c.regressions, c.shifted);
        assert.equal(c.fixes + c.regressions + c.bothRight + c.bothWrong, c.n);
        assert.equal(c.usual, c.bothRight + c.regressions);
      }
  const { ordinary, moved, intact, clipped } = result.test.totals;
  assert.equal(moved.n, intact.n + clipped.n);
  assert.ok(intact.n >= 100);
  assert.ok(moved.shifted > moved.usual);
  assert.ok(ordinary.shifted < ordinary.usual);
  assert.deepEqual(
    [
      moved.original,
      moved.usual,
      moved.shifted,
      moved.fixes,
      moved.regressions,
    ],
    [146, 148, 216, 88, 20],
  );
  const blank = report([
    { ...rows[1], kept: 0, original: -1, usual: -1, shifted: -1 },
  ]).totals;
  assert.equal(blank.moved.n, 0);
  assert.equal(blank.clipped.blank, 1);
});

test("selected probe has no effect on curriculum or metrics. CLI JSON reproduces all cases and checkpoints", () => {
  const recipe = { ...standard, source: "#digits/retrain/6/-3/-1/centered" };
  const rerun = reproduce(net, recipe);
  assert.deepEqual(rerun.test, result.test);
  assert.deepEqual(rerun.development, result.development);
  assert.equal(rerun.checkpoints[0].usual.guess, 6);
  const text = execFileSync(
    process.execPath,
    ["scripts/retrain.mjs", "--json", "--recipe", JSON.stringify(recipe)],
    { encoding: "utf8" },
  );
  assert.ok(text.length < 150000);
  assert.deepEqual(JSON.parse(text), rerun);
});
