import type { bindModel, Signal } from "../../inference.ts";
import { readNetwork } from "../../brain/network.ts";
import { explain, margin } from "../understand/evidence.ts";

function snapshot(signal: Signal) {
  const layers = signal.layers.map((values) => Object.freeze([...values]));
  return Object.freeze({
    ...signal,
    layers: Object.freeze(layers),
    disabled: Object.freeze([...signal.disabled]),
  });
}

export function compare(
  model: Pick<ReturnType<typeof bindModel>, "fromPixels" | "weight">,
  first: ArrayLike<number>,
  second: ArrayLike<number>,
  disabled: number[],
) {
  const a = model.fromPixels(first, [...disabled]),
    b = model.fromPixels(second, [...disabled]);
  if (a.blank || b.blank) return null;
  const net = readNetwork(model.weight);
  const {
    winner: p,
    other: q,
    bias,
    terms: parts,
    margin: after,
  } = explain(net, b, a);
  const terms = parts.map((t) => ({
    ...t,
    gap:
      net.matrices[2].weights[p * 16 + t.i] -
      net.matrices[2].weights[q * 16 + t.i],
    off: disabled.includes(t.i + 32),
  }));
  // Prefer a change toward p. With no such change, inspect the strongest
  // opposing shift, or the largest remaining contribution for equal readings.
  const available = terms.filter((t) => !t.off);
  const strongest = available.some((t) => t.change > 0);
  available.sort(
    (x, y) =>
      (strongest
        ? y.change - x.change
        : Math.abs(y.change) - Math.abs(x.change)) ||
      Math.abs(y.value) - Math.abs(x.value) ||
      x.i - y.i,
  );
  return {
    a: snapshot(a),
    b: snapshot(b),
    net,
    p,
    q,
    bias,
    terms,
    after,
    before: margin(net, a, p, q),
    identical: a.layers[0].every((v, i) => v === b.layers[0][i]),
    suggested: available[0]?.i ?? null,
    scale: [
      1,
      ...[1, 2].map((layer) =>
        Math.max(
          1,
          Math.ceil(Math.max(...a.layers[layer], ...b.layers[layer]) * 1.08),
        ),
      ),
    ],
  };
}
export type Comparison = NonNullable<ReturnType<typeof compare>>;

export function observed(c: Comparison, first = false) {
  const ref = first ? c.a : c.b;
  return {
    levels: ref.layers[2],
    scores: ref.layers[3],
    winner: ref.winner,
    margin: first ? c.before : c.after,
    edited: false,
  };
}
export type Outcome = ReturnType<typeof observed>;

// The only editable site is one post-mask activation of B. No Wasm calls,
// earlier layers, model parameters or shared masks participate in this step.
export function intervene(c: Comparison, i: number, value: number): Outcome {
  if (
    !Number.isInteger(i) ||
    !c.terms[i] ||
    c.terms[i].off ||
    !Number.isFinite(value) ||
    value < 0
  )
    throw new RangeError("Invalid signal edit");
  if (value === c.b.layers[2][i]) return observed(c);
  const levels = c.b.layers[2].slice();
  levels[i] = value;
  const { weights, bias } = c.net.matrices[2];
  const scores = Array<number>(bias.length);
  for (let d = 0; d < scores.length; d++) {
    let z = bias[d];
    for (let j = 0; j < levels.length; j++)
      z += weights[levels.length * d + j] * levels[j];
    scores[d] = z;
  }
  const margin = scores[c.p] - scores[c.q];
  const max = Math.max(...scores);
  const winner = scores.indexOf(max);
  let total = 0;
  for (let d = 0; d < scores.length; d++)
    total += scores[d] = Math.exp(scores[d] - max);
  for (let d = 0; d < scores.length; d++) scores[d] /= total;
  return { levels, scores, winner, margin, edited: true };
}

// Show the largest changes to the weighted sum, even when the gate closes.
// A negative sum and a zero output are different measurements.
export function incoming(c: Comparison, layer: 1 | 2, index: number) {
  const { weights, bias } = c.net.matrices[layer - 1];
  const a = c.a.layers[layer - 1],
    b = c.b.layers[layer - 1];
  let before = bias[index],
    after = before;
  const changes = a
    .map((v, i) => {
      const weight = weights[index * a.length + i];
      before += weight * v;
      after += weight * b[i];
      return { i, weight, change: (b[i] - v) * weight };
    })
    .filter((t) => t.change !== 0)
    .sort((u, v) => Math.abs(v.change) - Math.abs(u.change));
  return { layer, index, changes, bias: bias[index], before, after };
}

// Only consult this after a failed restore. A score drop alone cannot
// establish whether returning some other signal would recover A's winner.
export function canRecover(c: Comparison) {
  return (
    c.a.winner !== c.p &&
    c.terms.some(
      ({ i, off }) =>
        !off &&
        c.b.layers[2][i] !== c.a.layers[2][i] &&
        intervene(c, i, c.a.layers[2][i]).winner === c.a.winner,
    )
  );
}
