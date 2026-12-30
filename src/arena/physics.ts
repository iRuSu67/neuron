// Metres, seconds, radians. Y points up. Controller updates occur every four ticks.
export const HZ = 120,
  DT = 1 / HZ,
  TICKS = 6 * HZ;
export const HALF = 0.54,
  LINK = 0.58,
  MAX_REACH = 1.14,
  MIN_REACH = 0.3;
const GRAVITY = 9.81,
  FOOT_MASS = 0.05,
  INERTIA = 0.26;
const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));

export function random(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Course = {
  name: string;
  seed: number;
  heights: Float64Array;
};
export const DENSITY = 12;
const OFFSET = 32 * DENSITY;
function course(
  name: string,
  seed: number,
  relief: number,
  frequency: number,
): Course {
  const rng = random(seed);
  const heights = new Float64Array(96 * DENSITY + 1);
  const waves = [1, 2.4, 4.6, 8.2].map((rate, i) => ({
    rate: rate * frequency * (0.8 + 0.4 * rng()),
    phase: rng() * 2 * Math.PI,
    amplitude: relief / [1, 2.5, 6, 14][i],
  }));
  // A level starting gate and a smooth transition onto each seeded profile.
  for (let i = 0; i < heights.length; i++) {
    const x = (i - OFFSET) / DENSITY;
    const f = clamp((Math.abs(x) - 1.1) / 1.7, 0, 1);
    for (const wave of waves)
      heights[i] +=
        f *
        f *
        (3 - 2 * f) *
        wave.amplitude *
        Math.sin(x * wave.rate + wave.phase);
  }
  return { name, seed, heights };
}
export const training = course("Lunar basin", 17, 0.054, 1);
export const raceCourse = course("Relay ridge", 43, 0.07, 1.24);
export const heldOut = [
  course("Salt flats", 121, 0.035, 1.45),
  course("Blue dunes", 317, 0.155, 0.73),
  course("Shale pass", 508, 0.082, 1.5),
  course("North rim", 661, 0.105, 1.15),
  course("Fault line", 983, 0.115, 1.53),
];

export function ground(c: Course, x: number) {
  const p = clamp(x * DENSITY + OFFSET, 0, c.heights.length - 1.001);
  const i = p | 0;
  return c.heights[i] + (c.heights[i + 1] - c.heights[i]) * (p - i);
}

// Fully recurrent hidden layer, followed by one 2D motor readout per leg.
// No clock, target trajectories, phase input or source of motion outside the weights.
const HIDDEN = 4,
  INPUTS = 8,
  ROW = 1 + INPUTS + HIDDEN;
export const GENE_COUNT = HIDDEN * ROW + 8 * (HIDDEN + 1);
export function genome(rng: () => number) {
  const weights = new Float64Array(GENE_COUNT);
  const signed = () => 2 * rng() - 1;
  for (let i = 0; i < HIDDEN; i++) {
    const start = i * ROW;
    weights[start] = 0.18 * signed();
    for (let k = 1; k <= INPUTS; k++) weights[start + k] = 0.24 * signed();
    for (let k = 0; k < HIDDEN; k++)
      weights[start + 1 + INPUTS + k] =
        k === i ? 1.22 + 0.38 * signed() : signed();
  }
  for (let i = HIDDEN * ROW; i < weights.length; i++)
    weights[i] = (i - HIDDEN * ROW) % 5 === 0 ? 0.3 * signed() : signed();
  return weights;
}

function foot(i: number) {
  const end = i % 2 === 0 ? -1 : 1;
  const hip = end * HALF;
  const spread = end * (i < 2 ? 0.025 : 0.295);
  return {
    hip,
    x: hip + spread,
    y: 0,
    vx: 0,
    vy: 0,
    tx: 0,
    ty: 0,
    motorX: (spread + hip * -0.26) / 0.48,
    motorY: 0,
    planted: true,
    locked: true,
    lastPlant: hip + spread,
    lift: 0,
    steps: 0,
    strike: -100,
    strikeX: 0,
    impact: 0,
  };
}

export type FallContact = {
  reason: "Knee hit the ground" | "Body touched down" | "Tipped over";
  x: number;
  y: number;
  tick: number;
};

export function spawn(weights: Float64Array) {
  return {
    weights,
    hidden: new Float64Array(HIDDEN),
    next: new Float64Array(HIDDEN),
    feet: Array.from({ length: 4 }, (_, i) => foot(i)),
    x: 0,
    y: 0.86,
    vx: 0,
    vy: 0,
    angle: 0,
    omega: 0,
    tick: 0,
    fallen: false,
    contact: null as FallContact | null,
    progress: 0,
    slip: 0,
    steps: 0,
  };
}
export type Walker = ReturnType<typeof spawn>;

function control(w: Walker) {
  const { weights, feet, hidden, next } = w;
  let j = 0;
  for (let i = 0; i < HIDDEN; ++i) {
    let z = weights[j++];
    for (const f of feet) z += weights[j++] * (f.planted ? 1 : -1);
    z += weights[j++] * w.angle * 3 + weights[j++] * w.omega * 0.45;
    z += weights[j++] * w.vx * 0.4 + weights[j++] * w.vy * 0.5;
    for (let k = 0; k < HIDDEN; ++k) z += weights[j++] * hidden[k];
    next[i] = 0.4 * hidden[i] + 0.6 * Math.tanh(z);
  }
  hidden.set(next);
  for (const f of feet) {
    let swing = weights[j++];
    for (let k = 0; k < HIDDEN; k++) swing += weights[j++] * hidden[k];
    let lift = weights[j++];
    for (let k = 0; k < HIDDEN; k++) lift += weights[j++] * hidden[k];
    f.tx = Math.tanh(swing);
    f.ty = Math.tanh(lift);
  }
}

// Static friction cancels tangential velocity up to the Coulomb limit. A sliding
// foot uses kinetic friction instead. Only a stopped, loaded foot can bank progress.
function contact(
  w: Walker,
  f: Walker["feet"][number],
  c: Course,
  oldX: number,
  hipX: number,
  hipY: number,
) {
  const y = ground(c, f.x);
  f.locked = false;
  if (f.y > y + 1e-8) {
    f.planted = false;
    f.lift = Math.max(f.lift, f.y - y);
    return;
  }
  const slope = (ground(c, f.x + 0.001) - y) * 1000;
  const inv = 1 / Math.sqrt(1 + slope * slope);
  const normal = Math.max(0, (slope * f.vx - f.vy) * inv);
  const tangent = (f.vx + slope * f.vy) * inv;
  if (Math.abs(tangent) <= 2.25 * normal) {
    if (f.planted) f.x = oldX;
    f.vx = f.vy = 0;
    f.locked = true;
  } else {
    const speed = (tangent - Math.sign(tangent) * 1.7 * normal) * 0.5;
    f.vx = speed * inv;
    f.vy = slope * f.vx;
    if (f.planted) {
      f.x = oldX + f.vx * DT;
      w.slip += Math.abs(f.x - oldX) / 4;
    }
  }
  // Release the toe if the stance would hyperextend the leg.
  const limit = MAX_REACH ** 2 - (f.x - hipX) ** 2;
  f.y = ground(c, f.x);
  if ((hipY - f.y) ** 2 > limit) {
    f.y = hipY - Math.sqrt(Math.max(0, limit));
    f.planted = f.locked = false;
    return;
  }
  if (!f.planted && f.lift > 0.032) {
    if (Math.abs(f.x - f.lastPlant) > 0.065) {
      f.steps++;
      w.steps++;
    }
    f.strike = w.tick;
    f.strikeX = f.x;
    f.impact = normal;
  }
  f.lastPlant = f.x;
  f.lift = 0;
  f.planted = true;
}

// The knee is the intersection of two fixed-length links. Coordinates here
// are hip-relative, with positive drop below the hip, in both solver and view.
export function bend(dx: number, drop: number, rear: boolean) {
  const squared = dx * dx + drop * drop;
  return (
    (rear ? 1 : -1) *
    Math.sqrt(Math.max(0, (LINK * LINK) / Math.max(1e-12, squared) - 0.25))
  );
}

export function step(w: Walker, c: Course) {
  if (w.fallen || w.tick >= TICKS) return;
  if (w.tick % 4 === 0) control(w);
  w.tick++;
  const cos = Math.cos(w.angle),
    sin = Math.sin(w.angle);
  let ax = -0.16 * w.vx,
    ay = -GRAVITY - 0.42 * w.vy,
    torque = -0.25 * w.omega;

  // Floating unit-mass torso. Bounded endpoint servos act between it and four
  // massive feet. Apply the opposite force AND moment, including during flight.
  for (const f of w.feet) {
    const dx = f.x - w.x,
      dy = f.y - w.y;
    f.motorX += clamp(0.15 * (f.tx - f.motorX), -0.1, 0.1);
    f.motorY += clamp(0.15 * (f.ty - f.motorY), -0.14, 0.14);
    const rx = f.hip * 1.26 + 0.48 * f.motorX;
    const ry = -0.865 + 0.275 * f.motorY;
    let fx = clamp(
      clamp(105 * (cos * rx - sin * ry - dx), -17, 17) -
        3.5 * (f.vx - w.vx + w.omega * dy),
      -10,
      10,
    );
    let fy = clamp(
      clamp(105 * (sin * rx + cos * ry - dy), -17, 17) -
        3.5 * (f.vy - w.vy - w.omega * dx),
      -9,
      9,
    );
    if (f.planted) {
      // Limit drive force at a loaded toe to available traction. Resolve
      // tangential demand before applying the equal and opposite reaction.
      const slope = (ground(c, f.x + 0.001) - f.y) * 1000;
      const weight = FOOT_MASS * GRAVITY;
      const normal = fx * slope - fy + weight;
      if (normal > 0) {
        const tangent = fx + (fy - weight) * slope;
        const cut =
          (tangent - clamp(tangent, -normal * 2.0, normal * 2.0)) /
          (1 + slope * slope);
        fx -= cut;
        fy -= cut * slope;
      }
    }
    ax -= fx;
    ay -= fy;
    torque += dy * fx - dx * fy;
    f.vx += (DT * fx) / FOOT_MASS;
    f.vy += DT * (fy / FOOT_MASS - GRAVITY);
  }
  w.vx += ax * DT;
  w.vy += ay * DT;
  w.omega += (torque * DT) / INERTIA;
  w.x += w.vx * DT;
  w.y += w.vy * DT;
  w.angle += w.omega * DT;

  const hx = HALF * Math.cos(w.angle),
    hy = HALF * Math.sin(w.angle);
  let support = false,
    com = w.x,
    moved = 0;
  for (const f of w.feet) {
    const oldX = f.x;
    f.x += f.vx * DT;
    f.y += f.vy * DT;
    const x = w.x + (f.hip < 0 ? -hx : hx);
    const y = w.y + (f.hip < 0 ? -hy : hy);
    const dx = f.x - x,
      dy = f.y - y;
    const d2 = dx * dx + dy * dy;
    if (d2 > MAX_REACH ** 2 || d2 < MIN_REACH ** 2) {
      const d = Math.sqrt(d2) || 1e-9;
      const excess = d - clamp(d, MIN_REACH, MAX_REACH);
      const nx = dx / d,
        ny = dy / d;
      // Joint stop. Remove only outward relative velocity along the limb.
      const radial = (f.vx - w.vx) * nx + (f.vy - w.vy) * ny;
      const impulse = radial * excess > 0 ? radial / (1 / FOOT_MASS + 1) : 0;
      f.x -= nx * excess;
      f.y -= ny * excess;
      f.vx -= (nx * impulse) / FOOT_MASS;
      f.vy -= (ny * impulse) / FOOT_MASS;
      w.vx += nx * impulse;
      w.vy += ny * impulse;
    }
    contact(w, f, c, oldX, x, y);
    // A knee collision ends the trial. Skip the intersection when even a
    // vertical upper link could not reach this part of the course.
    if (y < 1) {
      const xGap = f.x - x,
        drop = y - f.y;
      const k = bend(xGap, drop, f.hip < 0);
      const kneeX = x + xGap * 0.5 + drop * k;
      const kneeY = y - drop * 0.5 + xGap * k;
      if (!w.contact && kneeY < ground(c, kneeX) + 0.065)
        w.contact = {
          reason: "Knee hit the ground",
          x: kneeX,
          y: kneeY,
          tick: w.tick,
        };
    }
    support ||= f.locked;
    com += f.x * FOOT_MASS;
    if (f.steps > 0) moved++;
  }
  if (!w.contact) {
    if (Math.abs(w.angle) > 0.88)
      w.contact = { reason: "Tipped over", x: w.x, y: w.y, tick: w.tick };
    else if (w.y - hy < ground(c, w.x - hx) + 0.37)
      w.contact = {
        reason: "Body touched down",
        x: w.x - hx,
        y: w.y - hy - 0.37,
        tick: w.tick,
      };
    else if (w.y + hy < ground(c, w.x + hx) + 0.37)
      w.contact = {
        reason: "Body touched down",
        x: w.x + hx,
        y: w.y + hy - 0.37,
        tick: w.tick,
      };
  }
  w.fallen = !!w.contact;
  // No credit for a ballistic finish or drifting backwards after takeoff.
  // Even a locked contact cannot earn unlimited travel by shuffling in place.
  const net = com / (1 + FOOT_MASS * 4);
  if (support && moved >= 2) w.progress = Math.min(net, w.steps * 0.9);
  else w.progress = Math.min(w.progress, net);
}

// Integer centimetres give an unambiguous, visible tie rule.
export function score(w: Walker) {
  return w.fallen ? 0 : Math.max(0, Math.round(100 * (w.progress - w.slip)));
}
