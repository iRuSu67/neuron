// A layer-local index stays zero-based throughout the renderer. Only labels
// convert to the one-based IDs in the lab's inspector.
import type { Signal } from "../model";

export type Unit = { layer: number; index: number };
export type Link = { from: Unit; to: Unit };
export type Layer = { weights: Float32Array; bias: Float32Array };
export type Network = { sizes: number[]; matrices: Layer[]; large: boolean };
export const names = ["Ink", "Layer 1", "Layer 2", "Scores"];
export const colors = ["#f7e8ce", "#9dd7ee", "#78b9ed", "#ffb36b"];

export function label({ layer, index }: Unit) {
  if (layer === 3) return "Digit " + index;
  return (
    (layer === 0 ? "Pixel " : "Layer " + layer + " · ") +
    String(index + 1).padStart(2, "0")
  );
}
export function same(a: Unit | null, b: Unit | null) {
  return a?.layer === b?.layer && a?.index === b?.index;
}

export function readNetwork(weight: (index: number) => number): Network {
  const sizes = [144, 32, 16, 10];
  let offset = 0;
  const read = (n: number) =>
    Float32Array.from({ length: n }, () => weight(offset++));
  const matrices = sizes.slice(1).map((n, i) => ({
    weights: read(sizes[i] * n),
    bias: read(n),
  }));
  return { sizes, matrices, large: false };
}

// Expand each trained channel into independently perturbed copies. Divide
// outgoing weights by the replication factor so fan-in doesn't blow up.
export function expand(base: Network): Network {
  let seed = 731;
  function jitter() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296 - 0.5;
  }
  const sizes = [144, 2048, 2048, 10];
  const matrices = base.matrices.map((m, i) => {
    const width = sizes[i],
      count = sizes[i + 1],
      old = base.sizes[i];
    const weights = new Float32Array(width * count),
      bias = new Float32Array(count);
    for (let j = 0; j < count; j++) {
      const parent = j % m.bias.length;
      bias[j] = m.bias[parent] + jitter() * 0.06;
      for (let k = 0; k < width; k++) {
        weights[j * width + k] =
          (m.weights[parent * old + (k % old)] + jitter() * 0.12) *
          (old / width);
      }
    }
    return { weights, bias };
  });
  return { sizes, matrices, large: true };
}

// Large mode evaluates every connection, independently of display sampling.
export function forward(
  net: Network,
  pixels: number[],
  disabled: number[],
): Signal {
  const layers = [pixels],
    blank = !pixels.some(Boolean);
  const mask = new Set(disabled);
  for (const [i, { weights, bias }] of net.matrices.entries()) {
    const prev = layers[i],
      next = Array<number>(bias.length).fill(0);
    if (!blank) {
      for (let j = 0; j < next.length; j++) {
        if (i < 2 && mask.has(j + (i === 1 ? net.sizes[1] : 0))) continue;
        let z = bias[j];
        for (let k = 0, p = j * prev.length; k < prev.length; k++)
          z += weights[p++] * prev[k];
        next[j] = i === 2 ? z : Math.max(0, z);
      }
      if (i === 2) {
        const max = Math.max(...next);
        let total = 0;
        for (let j = 0; j < next.length; j++)
          total += next[j] = Math.exp(next[j] - max);
        for (let j = 0; j < next.length; j++) next[j] /= total;
      }
    }
    layers.push(next);
  }
  const winner = blank ? -1 : layers[3].indexOf(Math.max(...layers[3]));
  return { layers, winner, blank, disabled };
}

export function maskId(net: Network, u: Unit) {
  if (u.layer === 1) return u.index;
  if (u.layer === 2) return net.sizes[1] + u.index;
  return -1;
}
export function weightAt(net: Network, from: Unit, to: Unit) {
  return net.matrices[from.layer].weights[
    to.index * net.sizes[from.layer] + from.index
  ];
}

export function inspect(net: Network, signal: Signal, unit: Unit) {
  const { layer, index } = unit,
    outgoing = layer === 0;
  const bias = outgoing ? 0 : net.matrices[layer - 1].bias[index];
  let sum = bias;
  const products = signal.layers[outgoing ? 1 : layer - 1].map((v, i) => {
    const other = { layer: outgoing ? 1 : layer - 1, index: i };
    const weight = outgoing
      ? weightAt(net, unit, other)
      : weightAt(net, other, unit);
    const value = outgoing ? signal.layers[0][index] : v,
      product = value * weight;
    if (!outgoing) sum += product;
    return { other, value, weight, product };
  });
  products.sort((a, b) => Math.abs(b.product) - Math.abs(a.product));
  return { bias, sum, products, outgoing };
}

// A local explanation, not a causal attribution. Start at the actual winner
// and walk back along the largest positive products. An all-muted frontier
// ends the trace instead of inventing an active path.
export function trace(net: Network, signal: Signal): Unit[] {
  if (signal.blank) return [];
  const path = [{ layer: 3, index: signal.winner }];
  for (let layer = 2; layer >= 0; layer--) {
    let best = 0,
      index = -1;
    const prev = signal.layers[layer],
      w = net.matrices[layer].weights,
      offset = path[0].index * prev.length;
    for (let i = 0; i < prev.length; i++) {
      const p = prev[i] * w[offset + i];
      if (p > best) {
        best = p;
        index = i;
      }
    }
    if (index < 0) break;
    path.unshift({ layer, index });
  }
  return path;
}

export function score(value: number) {
  if (value > 0.9995) return ">99.9%";
  if (value > 0 && value < 0.0005) return "<0.1%";
  return (100 * value).toFixed(1) + "%";
}
