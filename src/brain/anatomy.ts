// The anatomy is a spatial layout, never an additional source of units.
// Each cable is a polyline between two addresses in adjacent weight matrices.
import { CatmullRomCurve3, Vector3 } from "three";
import {
  inspect,
  same,
  trace,
  weightAt,
  type Network,
  type Unit,
} from "./network.ts";
import type { Signal } from "../model";

const tau = 2 * Math.PI;
function random(n: number) {
  let x = Math.imul(n ^ (n >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}
function contour(pairs: number[][]) {
  return new CatmullRomCurve3(
    pairs.map(([x, y]) => new Vector3(x, y, 0)),
    true,
    "catmullrom",
    0.48,
  );
}

// Lateral profile, starting at the occipital pole. The notch on the
// underside leaves room for the temporal lobe, hindbrain and stem.
const mantle = contour([
  [5, 0.38],
  [4.95, 1.12],
  [4.58, 1.96],
  [3.94, 2.56],
  [3.2, 3.12],
  [2.2, 3.57],
  [1.08, 3.85],
  [0, 3.9],
  [-1.1, 3.84],
  [-2.2, 3.53],
  [-3.18, 3.11],
  [-4.02, 2.49],
  [-4.7, 1.69],
  [-5.05, 0.85],
  [-5.08, 0.14],
  [-4.86, -0.47],
  [-4.38, -0.86],
  [-3.62, -0.97],
  [-3.04, -0.83],
  [-2.64, -0.62],
  [-2.71, -1.23],
  [-2.18, -1.8],
  [-1.42, -1.85],
  [-0.57, -1.55],
  [0.29, -1.15],
  [1.23, -0.86],
  [2.14, -0.68],
  [3.24, -0.73],
  [4.34, -0.53],
  [4.88, -0.19],
]);
const hind = contour([
  [4.04, -1.04],
  [3.6, -0.74],
  [2.66, -0.78],
  [1.6, -0.96],
  [0.7, -1.35],
  [0.25, -1.72],
  [0.61, -2.24],
  [1.35, -2.55],
  [2.27, -2.67],
  [3.16, -2.51],
  [3.84, -1.91],
]);
const stem = new CatmullRomCurve3([
  new Vector3(0.55, 0.12, 0),
  new Vector3(0.18, -1.02, 0),
  new Vector3(-0.17, -1.84, 0),
  new Vector3(0.28, -2.53, 0),
  new Vector3(0.75, -3.09, 0),
  new Vector3(1.11, -3.9, 0),
]);
const scratch = new Vector3(),
  axis = new Vector3(1, 0, 0);
function surface(dir: Vector3, small: boolean, inset: number, out: Vector3) {
  const { x, y, z } = dir;
  const a = (Math.atan2(y, x) / tau + 1) % 1,
    r = Math.sqrt(x * x + y * y);
  const edge = (small ? hind : mantle).getPoint(a, scratch);
  const cx = small ? 2.15 : 0,
    cy = small ? -1.65 : 1.04;
  const wave =
    Math.sin(11 * x + 4 * y + 2 * Math.sin(5 * y - 2 * z)) +
    Math.sin(13 * y - 5 * z + 2 * Math.sin(4 * x + z));
  const crease = Math.exp(-5 * wave * wave);
  const fold =
    1 -
    (small ? 0.035 : 0.057) * crease +
    0.014 * Math.sin(25 * x + 17 * y + 4 * z) +
    0.011 * Math.cos(37 * y - 10 * z);
  const radius = r * fold * inset;
  out.set(
    cx + (edge.x - cx) * radius,
    cy + (edge.y - cy) * radius,
    z * inset * (small ? 1.72 : 3.18) * (fold - 0.1 * crease),
  );
  // Narrow interhemispheric groove.
  if (!small && y > 0.1) out.y -= 0.22 * y * Math.exp(-z * z * 65);
  return out;
}

export type Node = Unit & {
  sheet?: boolean;
  dir: Vector3;
  p: Vector3;
  small: boolean;
  depth: number;
};
export type Wire = {
  from: Node;
  to: Node;
  points: Float32Array;
  phase: number;
  weight: number;
};
export type Layout = { sheet: boolean; nodes: Node[][]; wires: Wire[] };
function place(net: Network, layer: number, index: number): Node {
  const n = net.sizes[layer],
    small = layer === 2 && (net.large ? index % 8 === 0 : index % 4 !== 3);
  const i =
    layer === 2 && net.large
      ? small
        ? index / 8
        : index - 1 - Math.floor(index / 8)
      : layer === 2
        ? small
          ? index - Math.floor(index / 4)
          : Math.floor(index / 4)
        : index;
  const count =
    layer === 2 && net.large
      ? small
        ? n / 8
        : (7 * n) / 8
      : layer === 2
        ? small
          ? (3 * n) / 4
          : n / 4
        : n;
  const a = i * 2.39996323 + layer * 1.7,
    z = 1 - (2 * (i + 0.5)) / count,
    r = Math.sqrt(1 - z * z);
  const dir = new Vector3(Math.cos(a) * r, Math.sin(a) * r, z);
  // Keep an accessible near-side unit in the opening view.
  if (layer === 2 && index === 7) dir.set(0.8, 0.23, 0.56).normalize();
  const depth =
    net.large && i % 5 === 1
      ? 0.47 + 0.5 * random(i + 97)
      : 0.97 + 0.045 * random(index * 31 + 67 * layer);
  const p = surface(dir, small, depth, new Vector3());
  if (layer === 3) {
    stem.getPoint(0.55 + 0.45 * (index / 9), p);
    p.x += 0.16 * Math.sin(a);
    p.z = 0.24 * Math.cos(a);
  }
  return { layer, index, p, dir, small, depth };
}

// Bend a unit-sphere arc before draping it over the folded profile. Vary
// depth to route a minority of longer connections through the interior.
function arc(a: Vector3, b: Vector3, seed: number) {
  const normal = new Vector3().crossVectors(a, b).normalize();
  const angle = a.angleTo(b);
  const side = (random(seed + 63) - 0.5) * Math.min(angle * 0.62, 1.05);
  const dir = new Vector3();
  return (t: number) => {
    const bow = Math.sin(t * Math.PI);
    const mix = side * bow + 0.065 * bow * Math.sin(9 * t + seed);
    return dir
      .copy(a)
      .multiplyScalar(Math.sin((1 - t) * angle))
      .addScaledVector(b, Math.sin(t * angle))
      .normalize()
      .addScaledVector(normal, mix)
      .normalize();
  };
}
export function wire(net: Network, from: Node, to: Node): Wire {
  const seed = from.index * 3191 + to.index * 13 + from.layer * 1000003 + 1;
  const phase = random(seed),
    points = new Float32Array(3 * 49);
  const p = new Vector3();
  if (from.sheet) {
    for (let j = 0; j <= 48; j++) {
      const t = j / 48;
      p.lerpVectors(from.p, to.p, t * t * (3 - 2 * t));
      p.x = from.p.x * (1 - t) + to.p.x * t;
      p.toArray(points, 3 * j);
    }
    return { from, to, phase, points, weight: weightAt(net, from, to) };
  }
  const inset =
    phase < 0.19 ? 0.17 + phase * 2.6 : 0.01 + 0.105 * random(seed + 24);
  const route = arc(from.dir, to.dir, seed);
  let sample: (t: number) => Vector3;
  if (to.layer === 3) {
    const start = from.p,
      middle = stem.getPoint(0.37 + phase * 0.21),
      end = to.p;
    middle.x += 0.79 * (random(seed + 24) - 0.5);
    middle.z += (random(seed + 54) - 0.5) * 1.12;
    const spline = new CatmullRomCurve3([
      start,
      new Vector3()
        .lerpVectors(start, middle, 0.5)
        .add(
          new Vector3(
            -0.6 + phase,
            0.56 * phase,
            0.7 * (random(seed + 71) - 0.5),
          ),
        ),
      middle,
      stem
        .getPoint(0.5 + (0.38 * to.index) / 9)
        .add(new Vector3((phase - 0.5) * 0.44, 0, middle.z * 0.55)),
      end,
    ]);
    sample = (t) => spline.getPoint(t, p);
  } else if (to.small) {
    const entrance = new Vector3(
      (random(seed + 84) - 0.5) * 1.85,
      0.54,
      random(seed + 43) - 0.5,
    ).normalize();
    const join = surface(entrance, true, 1, new Vector3());
    const tail = arc(entrance, to.dir, seed);
    const bend = from.p.clone().lerp(join, 0.56);
    bend.y += 0.66 + phase * 0.9;
    bend.z += random(seed + 91) - 0.5;
    const bridge = new CatmullRomCurve3([from.p, bend, join]);
    sample = (t) => {
      if (t < 0.43) return bridge.getPoint(t / 0.43, p);
      const u = (t - 0.43) / 0.57;
      const dir = tail(u);
      dir.applyAxisAngle(axis, Math.sin(u * Math.PI) * (phase - 0.5) * 4.9);
      return surface(
        dir,
        true,
        1 + (to.depth - 1) * u - 0.04 * Math.sin(Math.PI * u),
        p,
      );
    };
  } else {
    sample = (t) =>
      surface(
        route(t),
        false,
        from.depth +
          (to.depth - from.depth) * t -
          inset * Math.sin(t * Math.PI),
        p,
      );
  }
  for (let j = 0; j <= 48; j++) {
    const t = j / 48,
      v = sample(t);
    const drift = 0.046 * Math.sin(t * Math.PI);
    v.x += drift * Math.sin(17 * t + seed);
    v.y += drift * Math.cos(19 * t - seed);
    v.z += drift * Math.cos(23 * t + seed);
    v.toArray(points, 3 * j);
  }
  from.p.toArray(points, 0);
  to.p.toArray(points, 144);
  return { from, to, phase, points, weight: weightAt(net, from, to) };
}

export function position(w: Wire, t: number, out = new Vector3()) {
  const f = Math.max(0, Math.min(1, t)) * 48,
    i = Math.min(47, Math.floor(f)),
    m = f - i,
    p = w.points;
  return out.set(
    p[3 * i] * (1 - m) + p[3 * i + 3] * m,
    p[3 * i + 1] * (1 - m) + p[3 * i + 4] * m,
    p[3 * i + 2] * (1 - m) + p[3 * i + 5] * m,
  );
}

export function layout(net: Network, sheet = false): Layout {
  const nodes = net.sizes.map((n, l) =>
    Array.from({ length: n }, (_, i) => place(net, l, i)),
  );
  // Keep the classifier in reading order. The input plane preserves raster
  // addresses and each ellipse has one position per learned neuron.
  if (sheet) {
    for (const group of nodes)
      for (const n of group) {
        n.sheet = true;
        const i = n.index;
        if (n.layer === 0) {
          const x = (i % 12) - 5.5;
          n.p.set(
            -4.05 + x * 0.215,
            (5.5 - Math.floor(i / 12)) * 0.235,
            x * 0.088,
          );
        } else if (n.layer === 3) n.p.set(4.7, 2.88 - i * 0.64, 0);
        else {
          const first = n.layer === 1;
          const a = (tau * (i + 0.5)) / group.length + (first ? 0 : -1.35);
          n.p.set(
            (first ? -0.98 : 1.89) + (first ? 0.91 : 0.73) * Math.sin(a),
            (first ? 3.62 : 2.92) * Math.cos(a),
            (first ? 1.28 : 1.05) * Math.sin(a),
          );
        }
      }
  }
  const wires: Wire[] = [];
  // A stratified prefix provides coverage of every layer even at the
  // smallest edge budget. Extra strands resolve on approach.
  const seen = new Set<number>();
  function add(a: Node, b: Node) {
    const key = (a.layer * 4096 + a.index) * 4096 + b.index;
    if (!seen.has(key)) {
      wires.push(wire(net, a, b));
      seen.add(key);
    }
  }
  if (net.large) {
    for (let round = 0; round < 2; round++) {
      for (let i = 0; i < net.sizes[1]; i++) {
        const j = (i * 617) % net.sizes[1],
          k = (i * 139) % net.sizes[2];
        add(nodes[0][(i * 31 + round) % 144], nodes[1][j]);
        add(nodes[1][(j + round * 17) % net.sizes[1]], nodes[2][k]);
        if (i % 7 === 0) add(nodes[2][k], nodes[3][(i + round) % 10]);
      }
    }
  } else {
    for (let pass = 0; pass < 14; pass++) {
      for (let i = 0; i < 144; i++) {
        add(nodes[0][i], nodes[1][(i * 11 + pass * 7) % 32]);
        if (i < 32) add(nodes[1][i], nodes[2][(i + pass * 7) % 16]);
        if (i < 16 && pass < 10)
          add(nodes[2][i], nodes[3][(i * 3 + pass * 7) % 10]);
      }
    }
  }
  return { nodes, wires, sheet };
}

export type Scene = ReturnType<typeof scene>;
export function scene(
  net: Network,
  graph: Layout,
  signal: Signal,
  focus: Unit | null,
) {
  const strength = signal.layers.map((values) => {
    const scale = Math.max(1, ...values);
    return values.map((v) => v / scale);
  });
  const node = (u: Unit) => graph.nodes[u.layer][u.index];
  const path = trace(net, signal).map(node);
  const route = path.slice(1).map((n, i) => wire(net, path[i], n));
  const selected = focus ? node(focus) : null;
  const links: Wire[] = [];
  if (selected) {
    const { products, outgoing } = inspect(net, signal, selected);
    for (const { other } of products.slice(0, 16)) {
      links.push(
        outgoing
          ? wire(net, selected, node(other))
          : wire(net, node(other), selected),
      );
    }
  }
  const isWinning = (u: Unit) => u.layer === 3 && u.index === signal.winner;
  const activity = (u: Unit) => strength[u.layer][u.index];
  const prominent = (u: Unit) =>
    isWinning(u) || same(u, selected) || path.includes(node(u));
  return {
    graph,
    signal,
    path,
    route,
    selected,
    links,
    activity,
    isWinning,
    prominent,
    large: net.large,
  };
}
