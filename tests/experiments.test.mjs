import test from "node:test";
import assert from "node:assert/strict";
import {
  experiment,
  practice,
  firstMiss,
  guess,
  countRight,
} from "../src/playground/lessons.ts";
import {
  garage,
  tick,
  skipHeat,
  front,
  trailAt,
  commandAt,
  gain,
} from "../src/playground/grid.ts";
import { tracks } from "../src/driving.ts";
import { Session, defaults } from "../src/arena/session.ts";
import { score } from "../src/arena/physics.ts";
import { credit, verdict } from "../src/arena/evidence.ts";

test("the pinned mistake is selected before training and the comparison stays on the displayed set", () => {
  const lesson = experiment("Rings"),
    r = lesson.run;
  const i = firstMiss(r, 0, r.data),
    p = r.data[i];
  assert.equal(r.history.length, 1);
  assert.notEqual(guess(r, 0, p), p.label);
  practice(lesson, 30, r.config.rate);
  assert.equal(i, firstMiss(r, 0, r.data));
  assert.equal(guess(r, 1, p), p.label);
  assert.deepEqual(
    [0, 1, 30].map((e) => countRight(r, e, false)),
    [66, 77, 128],
  );
  assert.deepEqual(
    [0, 1, 30].map((e) => countRight(r, e, true)),
    [130, 155, 256],
  );
  assert.equal(r.cursor, 30);
});

test("a better batch can still break an individual guess and loss can fall with fewer hits", () => {
  const l = experiment("Spirals");
  practice(l, 2, 0.03);
  const { run } = l;
  assert.ok(
    run.data.some(
      (p) => guess(run, 0, p) === p.label && guess(run, 1, p) !== p.label,
    ),
  );
  assert.ok(countRight(run, 1, false) > countRight(run, 0, false));
  assert.ok(countRight(run, 2, false) < countRight(run, 1, false));
  assert.ok(run.history[2].loss < run.history[1].loss);
  for (const e of [0, 1, 2]) {
    assert.equal(
      countRight(run, e, true),
      run.validation.filter((p) => guess(run, e, p) === p.label).length,
    );
  }
});

test("a retired record holder can differ from the moving leader and path review uses actual positions", () => {
  for (const track of tracks) {
    const g = garage(track),
      r = g.race;
    const paths = r.cars.map(() => []);
    let passed = false;
    while (!r.done) {
      tick(g);
      const car = front(r);
      if (!r.done) {
        const moving = r.cars.filter((c) => c.alive);
        assert.equal(car.progress, Math.max(...moving.map((c) => c.progress)));
        assert.ok(car.alive);
        if (!r.leader.alive) passed = true;
      }
      for (const c of r.cars)
        if (r.tick % 3 === 0 || c.stopped === r.tick)
          paths[c.id].push([r.tick, c.x, c.y]);
    }
    assert.ok(passed);
    assert.equal(front(r), r.leader);
    const driver = g.first;
    for (const [time, x, y] of paths[driver.id])
      assert.deepEqual(trailAt(driver, time), [x, y]);
    assert.deepEqual(trailAt(driver, driver.stopped + 60), [
      driver.x,
      driver.y,
    ]);
    g.choice = 0;
    skipHeat(g);
    g.choice = 2;
    assert.equal(g.applied, 0);
    assert.match(gain(g), /Exact copies/);
    assert.deepEqual(r.leader.trail, driver.trail);
    skipHeat(g);
    assert.equal(g.applied, 2);
    assert.ok(r.leader.fitness > driver.fitness);
    if (track.name === "Harbor") {
      assert.equal(r.leader.finished, 743);
      assert.equal(gain(g), "Now the fastest lap wins.");
    } else {
      assert.equal(r.leader.finished, 0);
      assert.match(gain(g), /farther than last heat/);
    }
  }
});

test("car replays preserve each live sensor scan and steering command through the final partial sample", () => {
  const g = garage(tracks[0]);
  const samples = new Map();
  assert.equal(commandAt(g.race.leader, 0), null);
  while (!g.race.done) {
    tick(g);
    for (const c of g.race.cars) {
      if (!(c.alive && g.race.tick % 3 === 0) && c.stopped !== g.race.tick)
        continue;
      const frames = samples.get(c) ?? [];
      frames.push([
        g.race.tick,
        [c.scanX, c.scanY, c.scanAngle, ...c.sensors, c.steer],
      ]);
      samples.set(c, frames);
    }
  }
  let partial = 0;
  for (const [car, frames] of samples) {
    if (car.stopped % 3) partial++;
    assert.equal(commandAt(car, 0), null);
    for (const [time, expected] of frames) {
      const c = commandAt(car, time);
      assert.deepEqual(
        [c.scanX, c.scanY, c.scanAngle, ...c.sensors, c.steer],
        expected,
      );
    }
    assert.equal(commandAt(car, car.stopped + 60).steer, car.steer);
  }
  assert.ok(partial);
});

test("first walker, team best and replay are distinct and match conclusions use actual final scores", () => {
  const s = new Session(defaults, 0);
  s.finish();
  const lab = s.labs[0],
    walker = s.subject;
  assert.ok(walker.x > 2 && walker.fallen);
  assert.equal(score(walker), 0);
  assert.match(credit(walker), /Fell at 4.80 s/);
  assert.equal(lab.rankedIds[0], 24);
  assert.equal(score(lab.first), 39);
  const other = lab.ranked.find(
    (w) => !w.fallen && w.feet.filter((f) => f.steps > 0).length === 1,
  );
  assert.match(credit(other), /one foot/);
  assert.equal(score(other), 0);
  for (let i = 0; i < 4; i++) s.finish();
  assert.equal(score(lab.champion) - score(lab.first), 99);
  s.compareGenerations();
  s.finish();
  assert.deepEqual(s.replay.walkers.map(score), [39, 138]);
  s.switchTo("Race");
  s.finish();
  assert.deepEqual(s.match.totals, [273, 580]);
  assert.match(verdict(s.match), /5\.80 m to 2\.73 m after slip/);
  s.switchTo("Tournament");
  s.finish();
  assert.match(verdict(s.match), /15\.53 m/);
  assert.equal(s.completed, 5);
});

test("identical controls are identified from the actual entrants on all five held-out surfaces", () => {
  const s = new Session([defaults[0], defaults[0]], 0);
  s.finish();
  s.finish();
  s.switchTo("Tournament");
  s.finish();
  assert.equal(s.match.results.length, 5);
  assert.ok(s.match.results.every((r) => r.scores[0] === r.scores[1]));
  assert.match(verdict(s.match), /Identical controls/);
});
