import { random } from "./learning.ts";
export type Track = { name: string; points: number[][] };
export const tracks: Track[] = [
  {
    name: "Harbor",
    points: [
      [270, 101],
      [598, 69],
      [806, 96],
      [900, 186],
      [896, 330],
      [775, 452],
      [595, 438],
      [457, 332],
      [333, 342],
      [223, 438],
      [95, 403],
      [72, 247],
      [130, 138],
    ],
  },
  {
    name: "Summit",
    points: [
      [289, 77],
      [499, 150],
      [766, 68],
      [898, 154],
      [804, 306],
      [872, 421],
      [672, 458],
      [462, 307],
      [364, 433],
      [146, 428],
      [66, 297],
      [127, 124],
    ],
  },
  {
    name: "Switchback",
    points: [
      [212, 98],
      [383, 69],
      [496, 217],
      [595, 83],
      [794, 89],
      [909, 228],
      [827, 419],
      [695, 371],
      [519, 454],
      [356, 339],
      [224, 452],
      [81, 375],
      [80, 202],
    ],
  },
];
export const W = 976,
  H = 530,
  half = 37,
  population = 24,
  maxTicks = 1260;
export const rays = [-1.23, -0.58, 0, 0.58, 1.23];
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
function makeRoad(track: Track) {
  const p = track.points,
    n = p.length;
  // Resample a closed, smooth centerline and associate each road pixel with
  // its closest arc length. The same line also drives the drawing.
  const raw: number[][] = [];
  p.forEach((b, i) => {
    const a = p[(i + n - 1) % n],
      c = p[(i + 1) % n],
      d = p[(i + 2) % n];
    for (let k = 0; k < 100; k++) {
      const t = k / 100;
      raw.push(
        b.map(
          (v, j) =>
            0.5 *
            (2 * v +
              (c[j] - a[j]) * t +
              (2 * a[j] - 5 * v + 4 * c[j] - d[j]) * t * t +
              (-a[j] + 3 * v - 3 * c[j] + d[j]) * t * t * t),
        ),
      );
    }
  });
  const line: number[][] = [],
    arc = new Float32Array(W * H).fill(-1),
    dist = new Float32Array(W * H).fill(Infinity);
  let length = 0;
  raw.forEach(([x, y], k) => {
    line.push([x, y, length]);
    for (
      let j = Math.max(0, Math.ceil(y - half));
      j <= Math.min(H - 1, Math.floor(y + half));
      j++
    )
      for (
        let i = Math.max(0, Math.ceil(x - half));
        i <= Math.min(W - 1, Math.floor(x + half));
        i++
      ) {
        const r = (i - x) ** 2 + (j - y) ** 2;
        if (r <= half * half && r < dist[j * W + i]) {
          dist[j * W + i] = r;
          arc[j * W + i] = length;
        }
      }
    const next = raw[(k + 1) % raw.length];
    length += Math.hypot(next[0] - x, next[1] - y);
  });
  return {
    line,
    length,
    at: (x: number, y: number) =>
      x >= 0 && x < W && y >= 0 && y < H
        ? arc[Math.floor(y) * W + Math.floor(x)]
        : -1,
  };
}
type Road = ReturnType<typeof makeRoad>;
export type Command = {
  scanX: number;
  scanY: number;
  scanAngle: number;
  steer: number;
  sensors: number[];
};
const car = (road: Road, genes: number[], id: number) => {
  const [x, y] = road.line[0],
    n = road.line[3];
  return {
    x,
    y,
    angle: Math.atan2(n[1] - y, n[0] - x),
    speed: 1.6,
    steer: 0,
    progress: 0,
    previous: 0,
    fitness: 0,
    alive: true,
    id,
    genes,
    sensors: [0, 0, 0, 0, 0],
    scanX: x,
    scanY: y,
    scanAngle: 0,
    trail: [[x, y]],
    commands: [] as Command[],
    finished: 0,
    stuck: 0,
    parent: null as number | null,
    changes: 0,
    stopped: 0,
    reason: "",
    skipped: 0,
  };
};
export type Car = ReturnType<typeof car>;
export function createRace(
  track: Track,
  seed = track.name === "Harbor" ? 4 : 107,
) {
  const rng = random(seed),
    road = makeRoad(track);
  const cars = Array.from({ length: population }, (_, i) =>
    car(
      road,
      Array.from({ length: 42 }, () => rng() * 2 - 1),
      i,
    ),
  );
  return {
    road,
    cars,
    leader: cars[0],
    rng,
    tick: 0,
    done: false,
    generation: 1,
    history: [] as { best: number; average: number }[],
  };
}
export type Race = ReturnType<typeof createRace>;
function drive(c: Car, r: Race) {
  const { road } = r;
  c.scanX = c.x;
  c.scanY = c.y;
  c.scanAngle = c.angle;
  for (let i = 0; i < 5; i++) {
    const angle = c.angle + rays[i],
      dx = Math.cos(angle),
      dy = Math.sin(angle);
    let d = 3;
    while (d < 150 && road.at(c.x + dx * d, c.y + dy * d) >= 0) d += 3;
    c.sensors[i] = d / 150;
  }
  // 5 range readings → 5 tanh hidden units → steering and throttle
  let steer = c.genes[40],
    throttle = c.genes[41];
  for (let j = 0; j < 5; j++) {
    let v = c.genes[j * 6 + 5];
    for (let i = 0; i < 5; i++) v += c.genes[j * 6 + i] * c.sensors[i];
    const h = Math.tanh(v);
    steer += h * c.genes[30 + j];
    throttle += h * c.genes[35 + j];
  }
  c.steer = Math.tanh(steer);
  c.speed += 0.12 * (2.95 + 1.56 * Math.tanh(throttle) - c.speed);
  c.angle += c.steer * 0.021 * c.speed;
  c.x += Math.cos(c.angle) * c.speed;
  c.y += Math.sin(c.angle) * c.speed;
  const arc = road.at(c.x, c.y);
  if (arc < 0) {
    c.reason = "Left the road";
    c.alive = false;
    return;
  }
  let d = arc - c.previous;
  if (d > road.length / 2) d -= road.length;
  if (d < -road.length / 2) d += road.length;
  c.previous = arc;
  if (Math.abs(d) > 18) {
    c.reason = "Missed the bend";
    c.skipped = Math.abs(d);
    c.alive = false;
    return;
  }
  c.progress += d;
  c.stuck = d > 0 ? 0 : c.stuck + 1;
  if (r.tick % 3 === 0) {
    c.trail.push([c.x, c.y]);
    // Record the scan that produced this move. The next tick overwrites
    // the sensor array, so a reference to the live readings would drift.
    c.commands.push({
      scanX: c.scanX,
      scanY: c.scanY,
      scanAngle: c.scanAngle,
      steer: c.steer,
      sensors: c.sensors.slice(),
    });
  }
  if (c.progress >= road.length) {
    c.alive = false;
    c.finished = r.tick;
    c.reason = "Full lap";
  }
  if (c.stuck > 26 || c.progress < -35) {
    c.alive = false;
    c.reason = c.progress < -35 ? "Went backwards" : "Stopped advancing";
  }
  c.fitness = Math.max(
    c.fitness,
    c.finished ? 1 + (maxTicks - r.tick) / maxTicks : c.progress / road.length,
  );
}
export function stepRace(r: Race) {
  if (r.done) return;
  r.tick++;
  for (const c of r.cars)
    if (c.alive) {
      drive(c, r);
      if (r.tick === maxTicks && c.alive) {
        c.reason = "Out of time";
        c.alive = false;
      }
      if (!c.alive) c.stopped = r.tick;
    }
  r.leader = r.cars.reduce((a, b) => (b.fitness > a.fitness ? b : a));
  r.done = r.tick >= maxTicks || !r.cars.some((c) => c.alive);
}
export function newGeneration(r: Race, variation = 1) {
  if (!r.done) return;
  const elite = [...r.cars].sort((a, b) => b.fitness - a.fitness).slice(0, 4);
  r.history.push({
    best: elite[0].fitness,
    average: r.cars.reduce((s, c) => s + c.fitness, 0) / population,
  });
  r.generation++;
  r.cars = r.cars.map((_, i) => {
    const parent = elite[i < 2 ? i : Math.floor(r.rng() * 4)];
    const base = parent.genes,
      scale = [0.08, 0.25, 0.62][i % 3] * variation;
    const child = car(
      r.road,
      i < 2
        ? base.slice()
        : base.map((w) =>
            r.rng() < 0.28
              ? clamp(w + (r.rng() + r.rng() - 1) * scale, -3, 3)
              : w,
          ),
      i,
    );
    child.parent = parent.id;
    child.changes = child.genes.filter((v, k) => v !== base[k]).length;
    return child;
  });
  r.done = false;
  r.tick = 0;
  r.leader = r.cars[0];
}
