import type { Signal } from "../../model";

export const pair = [32, 47] as const;

export function flipPair(mask: number[]) {
  const keep = mask.filter((id) => !pair.some((n) => n === id));
  return mask.length - keep.length === pair.length ? keep : [...keep, ...pair];
}

export function percent(value: number) {
  if (!value) return "0%";
  if (value >= 0.9995) return ">99.9%";
  return value < 0.0005 ? "<0.1%" : (value * 100).toFixed(1) + "%";
}

// Keep small nonzero scores and differences legible even if both bars round to zero.
export function precise(value: number) {
  const n = value * 100;
  return n !== 0 && n < 0.01
    ? n.toExponential(3) + "%"
    : +n.toPrecision(7) + "%";
}

export function order(values: number[]) {
  return values.map((_, i) => i).sort((a, b) => values[b] - values[a]);
}

// Exhaustive single-switch tests use copied outputs from the same local model.
// Prefer a different winner, then the lowest remaining score for today's guess.
// On a tie prefer the second layer so a "Why" clue is easy to follow.
export function suggest(
  signal: Signal,
  classify: (pixels: number[], mask: number[]) => Signal,
) {
  if (signal.blank) return null;
  const { winner, disabled, layers } = signal;
  let best: { id: number; after: Signal } | null = null;
  for (let i = 0; i < 48; i++) {
    const id = (i + 32) % 48;
    if (disabled.includes(id) || !layers[id < 32 ? 1 : 2][id % 32]) continue;
    const after = classify(layers[0], [...disabled, id]);
    const flips = after.winner !== winner;
    const drop = layers[3][winner] - after.layers[3][winner];
    if (!flips && drop <= 0) continue;
    if (best) {
      const priorFlip = best.after.winner !== winner;
      if (
        priorFlip !== flips
          ? !flips
          : after.layers[3][winner] >= best.after.layers[3][winner]
      )
        continue;
    }
    best = { id, after };
  }
  return best;
}

export function unitName(id: number) {
  return "Neuron " + String((id % 32) + 1).padStart(2, "0");
}

export function compare(base: Signal, current: Signal) {
  if (current.blank || base.blank) return "";
  const before = base.layers[3],
    now = current.layers[3];
  const a = base.winner,
    b = current.winner;
  const tied = now.filter((v) => v === now[b]).length > 1;
  const title =
    a === b ? `Still ${b}.` : `The guess flipped from ${a} to ${b}.`;
  if (tied)
    return (
      title + " The top scores tie. The model picks the lower digit first."
    );
  // Follow the digit on screen. The largest movement may belong to an unrelated class.
  const k = b;
  const diff = now[k] - before[k];
  if (now.every((v, i) => v === before[i]))
    return title + " All ten scores stayed the same.";
  if (!diff) return title + " Its score held steady. Other scores changed.";
  const points = Math.abs(diff) * 100;
  const evidence =
    percent(before[k]) === percent(now[k])
      ? `Score for ${k} ${diff > 0 ? "rose" : "fell"} by ${points < 0.01 ? "less than 0.01" : +points.toFixed(2)} percentage points.`
      : `Score for ${k} went from ${percent(before[k])} to ${percent(now[k])}.`;
  return `${title} ${evidence}`;
}
