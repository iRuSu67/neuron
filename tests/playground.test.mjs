import test from "node:test";
import assert from "node:assert/strict";
import { makeRun, train } from "../src/learning.ts";
import { experiment, practice, bestStop } from "../src/playground/lessons.ts";
import { garage, evolve, tick, skipHeat } from "../src/playground/grid.ts";
import { tracks } from "../src/driving.ts";
import { Session, defaults } from "../src/arena/session.ts";
import {
  score,
  TICKS,
  training,
  raceCourse,
  heldOut,
} from "../src/arena/physics.ts";

// Independent row-wise forward pass and negative log likelihood. This does
// not call the implementation's forward, evaluate or scratch helpers.
function reference(run, epoch, points) {
  const weights = run.history[epoch].w;
  let hits = 0,
    total = 0;
  for (const { x, y, label } of points) {
    let row = [x, y],
      j = 0;
    const widths = run.config.widths;
    for (const [level, width] of [...widths, 1].entries()) {
      row = Array.from({ length: width }, () => {
        const v =
          row.reduce((value, a) => value + a * weights[j++], 0) + weights[j++];
        return level === widths.length ? v : Math.tanh(v);
      });
    }
    if (Number(row[0] >= 0) === label) hits++;
    total += Math.log1p(Math.exp((1 - 2 * label) * row[0]));
  }
  return { accuracy: hits / points.length, loss: total / points.length };
}

test("lessons start cold and measure new examples against an independent forward pass", () => {
  for (const [task, passes] of [
    ["Rings", 30],
    ["Spirals", 100],
    ["XOR", 100],
  ]) {
    const lesson = experiment(task, true);
    const { run, checks } = lesson;
    assert.equal(run.cursor, 0);
    assert.equal(run.history.length, 1);
    assert.ok(run.history[0].accuracy < 0.6);
    const examples = new Set(run.data.map((p) => p.x + "," + p.y));
    assert.ok(run.validation.every((p) => !examples.has(p.x + "," + p.y)));
    practice(lesson, passes, 0.03);
    for (const epoch of [0, 1, passes / 2, passes]) {
      const expected = reference(run, epoch, run.validation);
      assert.equal(checks[epoch].accuracy, expected.accuracy);
      assert.ok(Math.abs(checks[epoch].loss - expected.loss) < 1e-12);
      assert.equal(
        run.history[epoch].accuracy,
        reference(run, epoch, run.data).accuracy,
      );
    }
    assert.ok(checks[passes].accuracy > 0.95);
    const direct = makeRun(run.config);
    train(direct, passes);
    assert.deepEqual(run.history, direct.history);
  }
});
test("changing model capacity and step size has a measurable effect at equal budgets", () => {
  const line = experiment("XOR"),
    hidden = experiment("XOR", true);
  assert.deepEqual(line.run.data, hidden.run.data);
  practice(line, 100, 0.03);
  practice(hidden, 100, 0.03);
  assert.ok(hidden.checks.at(-1).accuracy - line.checks.at(-1).accuracy > 0.4);
  const tiny = experiment("Rings", false, 0.001),
    normal = experiment("Rings");
  practice(tiny, 30, 0.001);
  practice(normal, 30, 0.03);
  assert.ok(tiny.run.history.at(-1).loss > normal.run.history.at(-1).loss);
});
test("overfitting corrupts only practice labels, and later practice can hurt generalization", () => {
  const a = experiment("Overfitting"),
    b = experiment("Spirals");
  assert.equal(
    a.run.data.filter((p, i) => p.label !== b.run.data[i].label).length,
    26,
  );
  assert.deepEqual(a.run.validation, b.run.validation);
  practice(a, 600, 0.03);
  const i = bestStop(a);
  assert.equal(i, 200);
  assert.ok(a.run.history[i].loss > a.run.history[600].loss);
  assert.ok(a.checks[i].loss < a.checks[600].loss);
  assert.ok(a.checks[i].accuracy > a.checks[600].accuracy);
  assert.ok(
    Math.abs(reference(a.run, i, a.run.validation).loss - a.checks[i].loss) <
      1e-12,
  );
});
test("the circuit keeps real parent IDs, exact copies, and measured mutation counts", () => {
  const g = garage(tracks[0]);
  assert.equal(g.race.tick, 0);
  skipHeat(g);
  assert.equal(g.first, g.race.leader);
  assert.ok(g.race.cars.every((c) => c.reason && c.stopped > 0));
  const first = structuredClone(g.first);
  g.choice = 0;
  skipHeat(g);
  assert.equal(g.results[0].best, g.results[1].best);
  assert.ok(g.race.cars.every((c) => c.changes === 0));
  const prev = g.race.cars;
  g.choice = 3;
  evolve(g);
  for (const [i, c] of g.race.cars.entries()) {
    assert.ok(g.results[1].ranking.some((r) => r.id === c.parent));
    const parent = prev[c.parent];
    assert.notEqual(c.genes, parent.genes);
    assert.equal(
      c.changes,
      c.genes.filter((w, k) => w !== parent.genes[k]).length,
    );
    if (i < 2) assert.equal(c.changes, 0);
  }
  assert.ok(g.race.cars.some((c) => c.changes > 0));
  g.choice = 1;
  skipHeat(g);
  assert.equal(g.results[2].choice, 3);
  assert.deepEqual(g.first, first);
  assert.ok(g.race.leader.fitness > first.fitness);
});
test("all three tracks improve to full laps and instant results agree with tick playback", () => {
  for (const track of tracks) {
    const a = garage(track),
      b = garage(track);
    for (let n = 1; n <= 14; n++) {
      skipHeat(a);
      evolve(b);
      while (!b.race.done) tick(b);
      assert.deepEqual(a.results, b.results);
      assert.deepEqual(a.race.leader, b.race.leader);
      if (a.race.leader.finished) break;
    }
    assert.ok(a.first.fitness < 0.5);
    assert.ok(a.race.leader.finished > 0);
    assert.ok(a.race.leader.fitness > a.first.fitness);
  }
});
test("a learner sees their actual first walker fall, then the winner, then two comparable generations", () => {
  const s = new Session(defaults, 0);
  s.stopAfterHeat = true;
  assert.equal(s.warming, false);
  assert.equal(s.completed, 0);
  assert.equal(s.tick, 0);
  const entrants = s.labs[0].walkers.slice();
  s.toggle();
  for (let i = 0; i < TICKS; i++) s.advance();
  assert.equal(s.playing, false);
  assert.equal(s.completed, 1);
  assert.equal(s.subject, entrants[0]);
  assert.ok(s.subject.fallen);
  assert.equal(score(s.subject), 0);
  const lab = s.labs[0];
  lab.rankedIds.forEach((id, i) =>
    assert.equal(lab.ranked[i], entrants[id - 1]),
  );
  assert.ok(score(lab.champion) > 0);
  for (let n = 1; n < 8; n++) s.finish();
  const snapshot = structuredClone(lab.history);
  s.compareGenerations();
  s.finish();
  assert.deepEqual(s.replay.walkers, [lab.first, lab.champion]);
  assert.ok(score(s.replay.walkers[1]) > score(s.replay.walkers[0]));
  s.toggle();
  assert.equal(s.replay.tick, 0);
  s.finish();
  assert.deepEqual(lab.history, snapshot);
  s.switchTo("Tournament");
  s.finish();
  assert.equal(
    new Set([training.seed, raceCourse.seed, ...heldOut.map((c) => c.seed)])
      .size,
    7,
  );
  assert.deepEqual(lab.history, snapshot);
  const results = structuredClone(s.match.results);
  s.reset();
  s.finish();
  assert.deepEqual(s.match.results, results);
});
