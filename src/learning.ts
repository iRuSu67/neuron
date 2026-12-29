// A small dense network with full-batch Adam. No shared state across runs.
export type Point = { x: number; y: number; label: number };
export type Shape = "XOR" | "Rings" | "Spirals" | "Moons";
export type Config = {
  shape: Shape;
  activation: "Tanh" | "ReLU";
  widths: number[];
  seed: number;
  rate: number;
};
export const settings: Config = {
  shape: "Spirals",
  activation: "Tanh",
  widths: [8, 6],
  seed: 42,
  rate: 0.03,
};
export const maxEpoch = 600;
export function random(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
export function dataset(shape: Shape, seed: number, n = 128): Point[] {
  const rand = random(seed);
  return Array.from({ length: n }, (_, i) => {
    const label = i % 2,
      sign = label ? 1 : -1,
      t = (Math.floor(i / 2) + rand()) / (n / 2);
    const jitter = () => (rand() + rand() - 1) * 0.076;
    let x: number, y: number;
    if (shape === "XOR") {
      const side = i % 4 < 2 ? 1 : -1;
      x = side * (0.12 + 0.76 * rand());
      y = side * sign * (0.12 + 0.76 * rand());
    } else if (shape === "Moons") {
      x = sign * (0.61 * Math.cos(t * Math.PI) - 0.31);
      y = sign * (0.82 * Math.sin(t * Math.PI) - 0.25);
    } else {
      const spiral = shape === "Spirals";
      const r = spiral ? 0.1 + 0.81 * t : (label ? 0.74 : 0.33) + jitter();
      const angle = t * (spiral ? 5.6 : Math.PI * 2);
      x = sign * Math.cos(angle) * r;
      y = sign * Math.sin(angle) * r;
    }
    return { x: x + jitter(), y: y + jitter(), label };
  });
}
export function build(config: Config) {
  const sizes = [2, ...config.widths, 1],
    offsets = [0],
    params: number[] = [];
  const rand = random(config.seed + 371);
  for (let l = 1; l < sizes.length; l++) {
    const m = sizes[l - 1],
      n = sizes[l];
    for (let j = 0; j < n; j++) {
      // Each unit owns its input weights followed by its bias.
      for (let k = 0; k < m; k++)
        params.push((2 * rand() - 1) * Math.sqrt(6 / (m + n)));
      params.push((rand() - 0.5) * 0.1);
    }
    offsets.push(params.length);
  }
  return {
    sizes,
    offsets,
    initial: Float64Array.from(params),
    activation: config.activation,
  };
}
export type Net = ReturnType<typeof build>;
const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));
export function scratch(net: Net) {
  return net.sizes.map((n) => new Float64Array(n));
}
export function forward(
  net: Net,
  w: Float64Array,
  x: number,
  y: number,
  a: Float64Array[],
) {
  a[0][0] = x;
  a[0][1] = y;
  for (let l = 1; l < a.length; l++) {
    let k = net.offsets[l - 1];
    for (let j = 0; j < a[l].length; j++) {
      let z = 0;
      for (let i = 0; i < a[l - 1].length; i++) z += a[l - 1][i] * w[k++];
      z += w[k++];
      if (l === a.length - 1) {
        a[l][j] = sigmoid(z);
        return z;
      }
      a[l][j] = net.activation === "Tanh" ? Math.tanh(z) : Math.max(0, z);
    }
  }
  throw Error("Missing output layer");
}
export function evaluate(net: Net, w: Float64Array, data: Point[]) {
  const a = scratch(net),
    delta = scratch(net),
    gradient = new Float64Array(w.length),
    last = a.length - 1;
  let loss = 0,
    hits = 0;
  for (const { x, y, label } of data) {
    const z = forward(net, w, x, y, a);
    loss += Math.max(z, 0) - label * z + Math.log1p(Math.exp(-Math.abs(z)));
    hits += Number(z >= 0 === Boolean(label));
    delta[last][0] = (a[last][0] - label) / data.length;
    for (let l = last; l > 0; l--) {
      let k = net.offsets[l - 1];
      delta[l - 1].fill(0);
      for (let j = 0; j < delta[l].length; j++) {
        const d = delta[l][j];
        for (let i = 0; i < delta[l - 1].length; i++) {
          gradient[k] += d * a[l - 1][i];
          delta[l - 1][i] += d * w[k++];
        }
        gradient[k++] += d;
      }
      if (l > 1)
        for (let i = 0; i < delta[l - 1].length; i++) {
          const v = a[l - 1][i];
          delta[l - 1][i] *=
            net.activation === "Tanh" ? 1 - v * v : Number(v > 0);
        }
    }
  }
  return { gradient, loss: loss / data.length, accuracy: hits / data.length };
}
export type Frame = {
  w: Float64Array;
  m: Float64Array;
  v: Float64Array;
  gradient: Float64Array;
  epoch: number;
  rate: number;
  accuracy: number;
  loss: number;
};
export function record(net: Net, data: Point[], rate = settings.rate): Frame {
  const w = net.initial.slice();
  return {
    w,
    m: new Float64Array(w.length),
    v: new Float64Array(w.length),
    epoch: 0,
    rate,
    ...evaluate(net, w, data),
  };
}
export function advance(
  net: Net,
  f: Frame,
  data: Point[],
  rate: number,
): Frame {
  const w = f.w.slice(),
    m = f.m.slice(),
    v = f.v.slice(),
    epoch = f.epoch + 1;
  const c1 = 1 - 0.9 ** epoch,
    c2 = 1 - 0.999 ** epoch;
  for (let i = 0; i < w.length; i++) {
    const g = f.gradient[i];
    m[i] = 0.9 * m[i] + 0.1 * g;
    v[i] = 0.999 * v[i] + 0.001 * g * g;
    w[i] -= (rate * (m[i] / c1)) / (Math.sqrt(v[i] / c2) + 1e-8);
  }
  return { w, m, v, epoch, rate, ...evaluate(net, w, data) };
}
export function makeRun(config: Config) {
  const net = build(config),
    data = dataset(config.shape, config.seed);
  return {
    net,
    data,
    validation: dataset(config.shape, config.seed + 3983, 256),
    config,
    history: [record(net, data, config.rate)],
    cursor: 0,
  };
}
export type Run = ReturnType<typeof makeRun>;
export function seek(run: Run, epoch: number) {
  run.cursor = Math.max(0, Math.min(run.history.length - 1, Math.round(epoch)));
}
export function train(run: Run, count: number, rate?: number) {
  if (count <= 0) return;
  run.history.length = run.cursor + 1;
  for (let i = 0; i < count && run.cursor < maxEpoch; i++) {
    const f = run.history[run.cursor];
    run.history.push(advance(run.net, f, run.data, rate ?? f.rate));
    run.cursor++;
  }
}
