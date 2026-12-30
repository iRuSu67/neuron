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
  const remaining = pair.filter((n) => !current.disabled.includes(n));
  const next =
    remaining.length === 1
      ? "Try turning off " + (remaining[0] === 32 ? "01" : "16") + " too."
      : a === b
        ? "Try a different neuron."
        : "Compare the two scores.";
  if (now.every((v, i) => v === before[i]))
    return (
      title + " All ten scores stayed the same at model precision. " + next
    );
  if (!diff) return title + " Its score held steady. Other scores changed.";
  const points = Math.abs(diff) * 100;
  const evidence =
    percent(before[k]) === percent(now[k])
      ? `Score for ${k} ${diff > 0 ? "rose" : "fell"} by ${points < 0.01 ? "less than 0.01" : +points.toPrecision(2)} percentage points.`
      : `Score for ${k} went from ${percent(before[k])} to ${percent(now[k])}.`;
  return `${title} ${evidence} ${next}`;
}
