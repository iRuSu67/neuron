import type { Signal } from "../../model";
import type { Network } from "../../brain/network";
import { order } from "./compare.ts";

// Softmax preserves ordering. Decompose the exact pre-softmax score difference
// between two digits, keeping the learned head start (bias) separate.
export function margin(
  net: Network,
  signal: Signal,
  winner: number,
  other: number,
) {
  const { weights, bias } = net.matrices[2],
    hidden = signal.layers[2];
  let total = bias[winner] - bias[other];
  for (let k = 0; k < hidden.length; k++)
    total +=
      hidden[k] *
      (weights[winner * hidden.length + k] -
        weights[other * hidden.length + k]);
  return total;
}
export function explain(net: Network, s: Signal, previous: Signal) {
  const winner = s.winner;
  const other =
    previous.winner !== winner ? previous.winner : order(s.layers[3])[1];
  const m = net.matrices[2],
    n = net.sizes[2];
  const bias = m.bias[winner] - m.bias[other];
  const terms = s.layers[2].map((v, i) => {
    const difference = m.weights[winner * n + i] - m.weights[other * n + i];
    return {
      i,
      value: v * difference,
      change: (v - previous.layers[2][i]) * difference,
    };
  });
  const leader = terms.reduce((a, b) => (a.value >= b.value ? a : b));
  const swing = terms.reduce((a, b) => (a.change >= b.change ? a : b));
  return {
    winner,
    other,
    bias,
    terms,
    leader,
    swing,
    margin: margin(net, s, winner, other),
  };
}

type Classify = (pixels: number[], mask: number[]) => Signal;
export function cover(s: Signal, i: number, classify: Classify) {
  const pixels = s.layers[0].slice();
  pixels[i] = 0;
  return classify(pixels, s.disabled);
}
// Each square gets an independent rerun. Effects can interact, so they do
// not add up to the score. Never use this exhaustive view for the large net.
export function mapInk(
  net: Network,
  s: Signal,
  other: number,
  classify: Classify,
) {
  const gap = margin(net, s, s.winner, other);
  let best = -1,
    peak = 0;
  const effects = s.layers[0].map((v, i) => {
    if (!v) return 0;
    const result = cover(s, i, classify);
    const effect = result.blank
      ? 0
      : gap - margin(net, result, s.winner, other);
    if (best === -1 || effect > peak) {
      best = i;
      peak = effect;
    }
    return effect;
  });
  return { effects, best };
}

export function reason(net: Network, signal: Signal, previous: Signal) {
  const { winner, other, swing, leader } = explain(net, signal, previous);
  const name = (i: number) =>
    "Neuron " + String(i + 1).padStart(2, "0") + " in layer 2";
  if (signal.layers[3][winner] === signal.layers[3][other])
    return "The scores tie. The lower digit wins.";
  if (swing.change > 0 && previous.winner !== winner) {
    const lost = previous.layers[2][swing.i] > signal.layers[2][swing.i];
    return (
      name(swing.i) +
      (lost
        ? " gave " + other + " an advantage. Its signal weakened."
        : " gained strength, helping " + winner + " over " + other + ".")
    );
  }
  if (leader.value > 0)
    return (
      name(leader.i) +
      " gives " +
      winner +
      " the biggest push over " +
      other +
      "."
    );
  return (
    "The starting advantage for " +
    winner +
    " outweighed the signals for " +
    other +
    "."
  );
}
