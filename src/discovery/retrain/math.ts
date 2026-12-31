import type { Network } from "../../brain/network.ts";

// The only layer that feeds this cache is immutable. No backward path to it.
export function features(net: Network, pixels: Float32Array) {
  const { weights, bias } = net.matrices[0],
    result = new Float64Array(bias.length);
  for (let j = 0, k = 0; j < result.length; j++) {
    let z = bias[j];
    for (let i = 0; i < pixels.length; i++) z += weights[k++] * pixels[i];
    result[j] = Math.max(0, z);
  }
  return result;
}

export function head(net: Network) {
  const [, b, c] = net.matrices;
  const w = Float64Array.from([
    ...b.weights,
    ...b.bias,
    ...c.weights,
    ...c.bias,
  ]);
  return {
    input: net.sizes[1],
    hidden: b.bias.length,
    output: c.bias.length,
    w,
    m: new Float64Array(w.length),
    v: new Float64Array(w.length),
    step: 0,
  };
}
export type State = ReturnType<typeof head>;
export function copyState(s: State) {
  return { ...s, w: s.w.slice(), m: s.m.slice(), v: s.v.slice() };
}

export function workspace(s: State) {
  return {
    h: new Float64Array(s.hidden),
    dh: new Float64Array(s.hidden),
    logits: new Float64Array(s.output),
    p: new Float64Array(s.output),
    g: new Float64Array(s.w.length),
    peak: 0,
    denominator: 0,
  };
}
type Scratch = ReturnType<typeof workspace>;

// Each output owns one contiguous row. Bias blocks follow each matrix.
export function propagate(
  { w, input, hidden, output }: State,
  x: Float64Array,
  a: Scratch,
) {
  const { h, p, logits } = a;
  let k = 0;
  for (let j = 0; j < hidden; j++) {
    let z = w[input * hidden + j];
    for (let i = 0; i < input; i++) z += w[k++] * x[i];
    h[j] = Math.max(0, z);
  }
  k += hidden;
  const bias = k + hidden * output;
  let top = 0;
  for (let j = 0; j < output; j++) {
    let z = w[bias + j];
    for (let i = 0; i < hidden; i++) z += w[k++] * h[i];
    logits[j] = z;
    if (z > logits[top]) top = j;
  }
  a.peak = logits[top];
  let sum = 0;
  for (let j = 0; j < output; j++) sum += p[j] = Math.exp(logits[j] - a.peak);
  if (!Number.isFinite(sum)) throw Error("Non-finite prediction");
  a.denominator = sum;
  for (let j = 0; j < output; j++) p[j] /= sum;
  return top;
}

// Sum gradients within a batch. Loss uses log-sum-exp even if p[y] underflows.
export function accumulate(s: State, x: Float64Array, y: number, a: Scratch) {
  propagate(s, x, a);
  const { hidden, input, output, w } = s,
    { h, dh, p, g } = a;
  const loss = a.peak - a.logits[y] + Math.log(a.denominator);
  if (!Number.isFinite(loss)) throw Error("Non-finite loss");
  dh.fill(0);
  let k = (input + 1) * hidden;
  const bias = k + hidden * output;
  for (let j = 0; j < output; j++) {
    const d = p[j] - Number(j === y);
    g[bias + j] += d;
    for (let i = 0; i < hidden; i++) {
      dh[i] += w[k] * d;
      g[k++] += d * h[i];
    }
  }
  for (let j = 0; j < hidden; j++) {
    if (h[j] <= 0) continue;
    const d = dh[j];
    g[input * hidden + j] += d;
    for (let i = 0; i < input; i++) g[j * input + i] += d * x[i];
  }
  return loss;
}

export function update(s: State, a: Scratch, batch: number, rate: number) {
  const { w, m, v } = s,
    t = ++s.step,
    c1 = 1 - 0.9 ** t,
    c2 = 1 - 0.999 ** t;
  for (let i = 0; i < w.length; i++) {
    const d = a.g[i] / batch;
    m[i] = 0.9 * m[i] + 0.1 * d;
    v[i] = 0.999 * v[i] + 0.001 * d * d;
    w[i] -= (rate * (m[i] / c1)) / (Math.sqrt(v[i] / c2) + 1e-8);
    if (!Number.isFinite(w[i]) || !Number.isFinite(v[i]))
      throw Error("Non-finite update");
  }
  a.g.fill(0);
}
