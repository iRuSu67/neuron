import { scratch, forward } from "../learning.ts";
import {
  advance,
  evaluate,
  type Frame,
  type Net,
  type Run,
} from "../learning.ts";
export function coordinates(net: Net) {
  const paths = [];
  for (let l = 1; l < net.sizes.length; l++) {
    const n = net.sizes[l - 1];
    for (let j = 0; j < net.sizes[l]; j++)
      for (let i = 0; i <= n; i++) {
        const from =
          i === n
            ? "Bias"
            : l === 1
              ? ["x", "y"][i]
              : "L" + (l - 1) + " · N" + (i + 1);
        const to =
          l === net.sizes.length - 1 ? "Output" : "L" + l + " · N" + (j + 1);
        paths.push({ from, to, layer: l, unit: j, index: paths.length });
      }
  }
  return paths;
}
// Evaluate one point at a time, preserving the original batch normalization.
// Compare that decomposition with a central difference of the scalar loss.
export function trace(run: Run, f: Frame, index: number, rate: number) {
  const { net, data } = run;
  const parts = data.map(
    (p) => evaluate(net, f.w, [p]).gradient[index] / data.length,
  );
  const epsilon = 1e-5,
    w = f.w.slice();
  w[index] += epsilon;
  const plus = evaluate(net, w, data).loss;
  w[index] = f.w[index] - epsilon;
  const minus = evaluate(net, w, data).loss;
  const next = advance(net, f, data, rate);
  const numeric = (plus - minus) / (2 * epsilon);
  const error = Math.abs(numeric - f.gradient[index]);
  return {
    parts,
    numeric,
    error,
    after: next.w[index],
    m: next.m[index],
    v: next.v[index],
    plus,
    minus,
    epsilon,
  };
}

// Compare the same held-out examples under two different sets of weights.
export function compareFrames(run: Run, left: Frame, right: Frame) {
  const buf = scratch(run.net);
  let fixed = 0,
    lost = 0,
    correct = 0;
  for (const { x, y, label } of run.validation) {
    const a = Number(forward(run.net, left.w, x, y, buf) >= 0) === label;
    const b = Number(forward(run.net, right.w, x, y, buf) >= 0) === label;
    if (a) correct++;
    if (!a && b) fixed++;
    if (a && !b) lost++;
  }
  const n = run.validation.length;
  return {
    fixed,
    lost,
    n,
    left: correct / n,
    right: (correct + fixed - lost) / n,
  };
}
