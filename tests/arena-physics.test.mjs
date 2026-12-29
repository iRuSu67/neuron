import test from "node:test";
import assert from "node:assert/strict";
import {
  GENE_COUNT,
  HZ,
  LINK,
  MAX_REACH,
  MIN_REACH,
  TICKS,
  genome,
  ground,
  heldOut,
  raceCourse,
  random,
  score,
  spawn,
  step,
  training,
} from "../src/arena/physics.ts";
import { joint } from "../src/arena/walker.ts";

const near = (a, b, eps = 1e-10) =>
  assert.ok(Math.abs(a - b) < eps, a + " differs from " + b);
const zero = () => new Float64Array(GENE_COUNT);

test("zero weights settle without crawling, slipping or scoring", () => {
  const w = spawn(zero());
  for (let tick = 0; tick < TICKS; tick++) step(w, training);
  near(w.x, 0);
  assert.equal(w.steps, 0);
  assert.equal(score(w), 0);
  assert.equal(w.slip, 0);
  assert.ok(w.feet.every((f) => f.locked && !f.vx && !f.vy));
  assert.equal(w.tick, TICKS);
  const end = structuredClone(w);
  step(w, training);
  assert.deepEqual(w, end);
});

test("gravity and internal motors conserve horizontal momentum in free flight", () => {
  const w = spawn(genome(random(38)));
  w.y += 2;
  for (const f of w.feet) f.y += 2;
  const momentum = (k) =>
    w[k] + w.feet.reduce((sum, f) => sum + f[k] * 0.05, 0);
  step(w, training);
  near(momentum("vx"), 0);
  near(momentum("vy"), (-1.2 * 9.81) / HZ);
  assert.ok(w.feet.every((f) => !f.planted));
  assert.equal(score(w), 0);
});

test("a separate matrix calculation matches recurrent state and all eight motor readouts", () => {
  const weights = genome(random(19));
  const w = spawn(weights);
  w.hidden.set([0.2, -0.33, 0.4, 0.12]);
  w.feet[1].planted = false;
  w.angle = 0.02;
  w.vy = -0.21;
  w.vx = 0.5;
  w.omega = -0.42;
  const inputs = [1, 1, -1, 1, 1, 0.06, -0.42 * 0.45, 0.2, -0.105, ...w.hidden];
  const dense = (x, offset) =>
    Math.tanh(x.reduce((s, v, i) => s + v * weights[offset + i], 0));
  const hidden = Array.from(
    w.hidden,
    (v, i) => 0.4 * v + 0.6 * dense(inputs, i * 13),
  );
  const commands = Array.from({ length: 8 }, (_, i) =>
    dense([1, ...hidden], 52 + 5 * i),
  );
  step(w, training);
  w.hidden.forEach((v, i) => near(v, hidden[i]));
  w.feet.flatMap((f) => [f.tx, f.ty]).forEach((v, i) => near(v, commands[i]));
  for (let i = 0; i < 3; i++) step(w, training);
  w.hidden.forEach((v, i) => near(v, hidden[i]));
  step(w, training);
  assert.ok(w.hidden.some((v, i) => Math.abs(v - hidden[i]) > 1e-5));
});

test("no reward for a launch, one-foot drag, backward finish, collapse or sustained shuffle", () => {
  const w = spawn(zero());
  w.x = 4;
  for (const f of w.feet) f.x += 4;
  w.steps = w.feet[0].steps = 9;
  step(w, training);
  assert.equal(score(w), 0);
  // The next test has two steps, so even a body placed ahead cannot claim 4 m.
  w.steps = 2;
  w.feet[0].steps = w.feet[1].steps = 1;
  step(w, training);
  assert.ok(score(w) <= 180);
  w.progress = 1.7;
  w.slip = 0.25;
  assert.equal(score(w), 145);
  w.progress = -1;
  assert.equal(score(w), 0);
  w.progress = 1.7;
  w.angle = 1.1;
  step(w, training);
  assert.equal(w.fallen, true);
  assert.equal(score(w), 0);
  const frame = structuredClone(w);
  step(w, training);
  assert.deepEqual(w, frame);
});

test("random and saturated networks keep bounded bodies, exact links and fixed stance on every terrain", () => {
  const rng = random(913);
  let contacts = 0,
    pinned = 0,
    falls = 0,
    ticks = 0;
  for (const c of [training, raceCourse, ...heldOut]) {
    for (let trial = 0; trial < 18; trial++) {
      const weights = genome(rng);
      if (trial % 3 === 0) weights.set(weights.map((v) => Math.sign(v) * 4));
      const w = spawn(weights);
      for (let i = 0; i < TICKS && !w.fallen; i++) {
        const x = w.x,
          y = w.y;
        const before = w.feet.map((f) => [f.x, f.y, f.planted]);
        step(w, c);
        ticks++;
        assert.ok(Math.hypot(x - w.x, y - w.y) < 0.1);
        assert.ok(Math.abs(w.angle) < 1.05 && Math.abs(w.omega) < 12);
        assert.ok(w.y < 2.5 && Number.isFinite(score(w)));
        w.feet.forEach((f, k) => {
          const [ox, oy, planted] = before[k];
          assert.ok(Math.hypot(ox - f.x, oy - f.y) < 0.125);
          const hx = w.x + Math.cos(w.angle) * f.hip;
          const hy = w.y + Math.sin(w.angle) * f.hip;
          const dx = f.x - hx,
            drop = hy - f.y;
          const reach = Math.hypot(dx, drop);
          assert.ok(reach <= MAX_REACH + 1e-9 && reach >= MIN_REACH - 1e-9);
          const [jx, jy] = joint(dx, drop, f.hip < 0);
          near(Math.hypot(jx, jy), LINK);
          near(Math.hypot(jx - dx, jy - drop), LINK);
          assert.ok(hy - jy >= ground(c, hx + jx));
          assert.ok(f.y >= ground(c, f.x) - 1e-9);
          if (f.planted) {
            contacts++;
            near(f.y, ground(c, f.x));
            if (f.locked) {
              pinned++;
              if (planted) assert.equal(ox, f.x);
            }
          }
        });
      }
      if (w.fallen) {
        falls++;
        assert.equal(score(w), 0);
      }
    }
  }
  assert.ok(ticks > 30000 && falls > 0 && pinned > 0.9 * contacts);
});
