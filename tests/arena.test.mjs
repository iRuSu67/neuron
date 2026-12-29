import test from "node:test";
import assert from "node:assert/strict";
import {
  population,
  trainStep,
  finishGeneration,
  SIZE,
} from "../src/arena/evolution.ts";
import {
  TICKS,
  score,
  training,
  raceCourse,
  heldOut,
  spawn,
  step,
} from "../src/arena/physics.ts";
import { Match, outcome } from "../src/arena/match.ts";
import { Session, defaults } from "../src/arena/session.ts";

function train(config, n = 8) {
  const p = population(config);
  for (let i = 0; i < n; i++) finishGeneration(p);
  return p;
}
function evaluate(weights, course) {
  const w = spawn(weights);
  for (let i = 0; i < TICKS; i++) step(w, course);
  return w;
}
function complete(match) {
  while (!match.done) match.advance();
  return match;
}

test("selection keeps the two best genomes intact and actually mutates offspring", () => {
  const lab = train(defaults[0], 1);
  const old = lab.walkers.map((w) => w.weights.slice());
  const first = lab.ranked;
  trainStep(lab);
  assert.equal(lab.generation, 2);
  assert.equal(lab.walkers.length, SIZE);
  assert.deepEqual(
    lab.walkers.slice(0, 2).map((w) => w.weights),
    old.slice(0, 2),
  );
  for (const w of lab.walkers.slice(2)) {
    const changes = old
      .slice(0, 6)
      .map((parent) => w.weights.filter((v, k) => v !== parent[k]).length);
    assert.ok(
      Math.min(...changes) > 0 && Math.min(...changes) < w.weights.length / 2,
    );
  }
  assert.deepEqual(
    first.map((w) => w.weights),
    old,
  );
});

test("both default populations improve in score, average and actual displacement", () => {
  for (const config of defaults) {
    const p = train(config);
    const first = evaluate(p.first.weights, training);
    const best = evaluate(p.champion.weights, training);
    assert.deepEqual(best, p.champion);
    assert.ok(best.x > first.x + 2);
    assert.ok(score(best) > score(first) + 200);
    assert.ok(p.history.at(-1).mean > p.history[0].mean);
    assert.ok(
      p.history.every((pt, i) => i === 0 || pt.best >= p.history[i - 1].best),
    );
    assert.ok(best.steps > 10 && best.slip < 0.15 && !best.fallen);
    assert.ok(best.feet.every((f) => f.steps >= 2));
    assert.equal(
      p.history.at(-1).mean,
      p.ranked.reduce((sum, w) => sum + score(w), 0) / SIZE,
    );
  }
});

test("independent seeds, identical setup reproduces, mutation changes offspring", () => {
  const a = train(defaults[0], 3);
  const b = train({ ...defaults[0], mutation: 0.7 }, 3);
  const c = train(defaults[0], 3);
  assert.deepEqual(a.ranked, c.ranked);
  assert.deepEqual(a.first, b.first);
  assert.notDeepEqual(a.ranked, b.ranked);
  assert.notDeepEqual(a.first.weights, train(defaults[1], 1).first.weights);
});

test("all course seeds and profiles are distinct and training never accesses evaluation geometry", () => {
  const courses = [training, raceCourse, ...heldOut];
  assert.ok(heldOut.length >= 3);
  assert.equal(new Set(courses.map((c) => c.seed)).size, courses.length);
  for (const [i, c] of courses.entries())
    for (const other of courses.slice(i + 1))
      assert.notDeepEqual(c.heights, other.heights);
  const saved = courses.slice(1).map((c) => c.heights);
  const clean = train(defaults[1], 3);
  try {
    for (const c of courses.slice(1))
      c.heights = new Proxy(c.heights, {
        get() {
          throw Error("held-out access");
        },
      });
    const blind = train(defaults[1], 3);
    assert.deepEqual(clean.ranked, blind.ranked);
  } finally {
    courses.slice(1).forEach((c, i) => (c.heights = saved[i]));
  }
});

test("tournament draws share rank, sums are exact, swapping lanes reverses only the scores", () => {
  const [a, b] = defaults.map((config) => train(config).champion.weights);
  const cup = complete(new Match(a, b, true));
  const reverse = complete(new Match(b, a, true));
  const same = complete(new Match(a, a, true));
  assert.deepEqual(cup.results, complete(new Match(a, b, true)).results);
  assert.equal(cup.results.length, heldOut.length);
  assert.equal(outcome(same.totals), "Tie");
  assert.ok(same.results.every((r) => outcome(r.scores) === "Tie"));
  for (let i = 0; i < heldOut.length; i++) {
    const expected = [a, b].map((weights) => evaluate(weights, heldOut[i]));
    assert.deepEqual(cup.results[i].scores, expected.map(score));
    assert.deepEqual(
      cup.results[i].falls,
      expected.map((w) => w.fallen),
    );
    assert.deepEqual(
      reverse.results[i].scores,
      cup.results[i].scores.toReversed(),
    );
  }
  assert.deepEqual(
    cup.totals,
    [0, 1].map((k) => cup.results.reduce((sum, r) => sum + r.scores[k], 0)),
  );
  assert.ok(cup.totals.every((t) => t > 0));
  assert.equal(outcome([1100, 1099]), "Kestrel");
  assert.equal(outcome([1099, 1100]), "Vesper");
  assert.equal(outcome([0, 0]), "Tie");
  assert.equal(outcome(complete(new Match(a, a, false)).totals), "Tie");
});

test("replay snapshots, evaluation and partial heats never mutate an ongoing training run", () => {
  const s = new Session();
  s.warm(10000);
  assert.equal(s.completed, 8);
  s.toggle();
  for (let i = 0; i < 201; i++) s.advance();
  s.toggle();
  const state = structuredClone(s.labs.map((l) => l.walkers));
  for (const [first, rank] of [
    [true, 0],
    [false, 0],
    [false, SIZE - 1],
  ]) {
    s.playReplay(first, rank);
    for (let i = 0; i < TICKS; i++) s.advance();
    assert.ok(!s.playing);
    assert.deepEqual(
      s.replay.walkers,
      s.labs.map((l) => (first ? l.first : l.ranked[rank])),
    );
  }
  s.switchTo("Race");
  const expected = complete(
    new Match(...s.labs.map((l) => l.champion.weights), false),
  );
  assert.notEqual(s.match.entrants[0], s.labs[0].champion.weights);
  s.finish();
  assert.deepEqual(s.match.results, expected.results);
  s.reset();
  assert.equal(s.tick, 0);
  s.switchTo("Tournament");
  s.finish();
  s.switchTo("Train");
  assert.equal(s.tick, 201);
  assert.deepEqual(
    s.labs.map((l) => l.walkers),
    state,
  );
  s.finish();
  assert.equal(s.completed, 9);
  assert.deepEqual(s.labs[0].ranked, train(defaults[0], 9).ranked);
  s.switchTo("Tournament");
  assert.equal(s.match.done, false);
  s.switchTo("Train");
  s.reset();
  assert.equal(s.completed, 0);
  assert.equal(s.labs[0].champion, null);
  assert.deepEqual(s.labs[0].walkers, population(defaults[0]).walkers);
});

test("generation boundaries, mode switches and different tick batches keep the same experiment", () => {
  const s = new Session();
  s.reset();
  s.switchTo("Race");
  while (s.warming) s.warm(0);
  assert.equal(s.completed, 1);
  assert.equal(s.match.tick, 0);
  s.switchTo("Train");
  s.configure(
    [
      { seed: 120, mutation: 0.7 },
      { seed: 120, mutation: 0.7 },
    ],
    4,
  );
  while (s.warming) s.warm(0);
  const referee = train({ seed: 120, mutation: 0.7 }, 4);
  assert.deepEqual(s.labs[0].ranked, referee.ranked);
  assert.notEqual(s.labs[0].rng, s.labs[1].rng);
  assert.notEqual(s.labs[0].champion.weights, s.labs[1].champion.weights);
  s.switchTo("Tournament");
  s.toggle();
  let batch = 0;
  while (s.playing) {
    const ticks = [2, 8, 24][batch++ % 3];
    for (let i = 0; i < ticks && s.playing; i++) s.advance();
    if (batch > 5000) assert.fail("tournament did not finish");
  }
  assert.equal(outcome(s.match.totals), "Tie");
  const results = structuredClone(s.match.results);
  s.reset();
  s.finish();
  assert.deepEqual(s.match.results, results);
  s.switchTo("Train");
  s.configure(defaults, 8);
  while (s.warming) s.warm(1);
  assert.equal(s.completed, 8);
  assert.deepEqual(s.labs[0].history, train(defaults[0]).history);
});
