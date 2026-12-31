import { margin } from "../understand/evidence.ts";
import { raster, type Drawing, type bindModel } from "../../inference.ts";
import { shift } from "../shift.ts";
import {
  compare,
  incoming,
  intervene,
  observed,
  type Outcome,
} from "../xray/decision.ts";

export const id = (index: number) => String(index + 1).padStart(2, "0");
export const signed = (v: number) =>
  (v > 0 ? "+" : v < 0 ? "−" : "") +
  (v !== 0 && Math.abs(v) < 0.005
    ? Math.abs(v).toPrecision(2)
    : Math.abs(v).toFixed(2));
export const score = (p: number) =>
  p > 0.9995
    ? ">99.9%"
    : p > 0 && p < 0.0005
      ? "<0.1%"
      : (p * 100).toFixed(1) + "%";
export const address = (i: number) =>
  "Row " + (1 + Math.floor(i / 12)) + ", column " + (1 + (i % 12));
export function leaders(scores: readonly number[]) {
  const top = Math.max(...scores);
  return scores.flatMap((v, d) => (v === top ? [d] : []));
}
export function crossing(dial: readonly Outcome[], from: number, to: number) {
  // A rounded percentage, or two bars crossing below a third, isn't a win.
  let lastFrom = -1;
  for (const [i, { scores }] of dial.entries()) {
    const top = leaders(scores);
    if (top.length === 1) {
      if (top[0] === to && lastFrom >= 0 && from !== to)
        return [lastFrom, i] as const;
      lastFrom = top[0] === from ? i : -1;
    } else if (!top.includes(from) || !top.includes(to) || top.length !== 2)
      lastFrom = -1;
  }
}

export function measure(model: ReturnType<typeof bindModel>, ink: Drawing) {
  const pixels = raster(ink);
  const c = compare(model, pixels, shift(pixels, 2, 0), [])!;
  const key = c.suggested!;
  // Walk back from the largest shift toward B's winner to an active
  // first-layer input whose contribution to that unit fell the most.
  const neuron = incoming(c, 2, key)
    .changes.filter(({ i }) => c.a.layers[1][i] > 0)
    .sort((a, b) => a.change - b.change)[0].i;
  const sum = incoming(c, 1, neuron);
  const weights = Array.from(
    c.net.matrices[0].weights.subarray(neuron * 144, (neuron + 1) * 144),
  );
  const inputs = c.a.layers[0];
  const exemplar = (accept: (v: number) => boolean) =>
    inputs.reduce(
      (best, v, i) =>
        accept(v) && (best < 0 || v * weights[i] > inputs[best] * weights[best])
          ? i
          : best,
      -1,
    );
  const cells = [
    exemplar((v) => v === 0),
    exemplar((v) => v > 0.25 && v < 0.65),
    exemplar((v) => v === 1),
  ];
  const middle = model.fromPixels(shift(pixels, 1, 0), []);
  const positions = [c.a, middle, c.b];
  const readings: Outcome[] = [
    observed(c, true),
    {
      levels: middle.layers[2],
      scores: middle.layers[3],
      winner: middle.winner,
      edited: false,
      margin: margin(c.net, middle, c.p, c.q),
    },
    observed(c),
  ];
  const low = c.b.layers[2][key],
    high = c.a.layers[2][key];
  const dial = Array.from({ length: 101 }, (_, i) =>
    intervene(c, key, i === 100 ? high : low + ((high - low) * i) / 100),
  );
  const flip = crossing(dial, c.b.winner, c.a.winner);
  return {
    c,
    key,
    neuron,
    sum,
    weights,
    inputs,
    cells,
    positions,
    readings,
    low,
    high,
    dial,
    flip,
  };
}
export type Study = ReturnType<typeof measure>;

export function trace(study: Study, i: number) {
  const value = study.inputs[i],
    weight = study.weights[i],
    term = value * weight;
  const other = study.inputs.reduce(
    (s, v, j) => (j === i ? s : s + v * study.weights[j]),
    0,
  );
  const bias = study.sum.bias;
  return {
    value,
    weight,
    term,
    other,
    bias,
    level: Math.max(0, other + term + bias),
  };
}
