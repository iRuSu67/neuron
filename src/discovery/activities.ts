import {
  activation,
  generalization,
  slopeTrial,
  xorTrial,
} from "../studio/lessons.ts";
import type { Signal } from "../model";
import { percent } from "./understand/compare.ts";

export const puzzles = [
  {
    name: "One neuron",
    goal: "Make the output reach 0.70",
    intro:
      "Move the slider or turn the dial. The weight controls how much of the input gets through.",
    hint: "To undo the bias, add 0.10 to the goal, then divide by 0.80. Use + and − for small steps.",
    take: "A weight of 1 lets the whole 0.80 through. The fixed adjustment takes away 0.10, leaving 0.70.",
    link: "Can more neurons sort a harder pattern?",
  },
  {
    name: "Layers",
    goal: "Sort at least 95% correctly",
    intro:
      "Circles belong on blue, squares on orange. Try extra neurons to bend the boundary. Crosses mark mistakes.",
    hint: "A straight cut can’t separate opposite corners. Try four neurons and look at the two orange regions.",
    take: "One line can’t separate opposite corners. Combining several cuts lets the model give each shape its own regions.",
    link: "How does the AI find better settings?",
  },
  {
    name: "Training",
    goal: "Get below the starting line",
    intro:
      "Loss is a penalty for wrong guesses. Change one weight to lower that penalty. Everything else stays fixed.",
    hint: "Return to zero, then press − once. Compare the point with the dotted starting line.",
    take: "That change reduced the penalty. A training algorithm uses the local slope to choose which way to step.",
    link: "What happens when a signal disappears?",
  },
  {
    name: "Predictions",
    goal: "Make the AI guess 3",
    intro:
      "Switch off exactly two signals. Tap a bar again to restore it. The ink stays the same.",
    hint: "Try neuron 1. Watch the score for 3 as you test a partner near the far end of the row.",
    take: "This pair put 3 ahead. Other pairs can work too. A signal can help one digit and hold another back.",
    link: "Can practice make an AI worse?",
  },
  {
    name: "New data",
    goal: "Find the lowest test loss",
    intro:
      "Some practice answers are wrong on purpose. Tap a point or slide to compare the same unseen test set. Lower is better.",
    hint: "Look for the valley in the solid test line. Compare the checkpoints on either side.",
    take: "After 200 passes, practice loss kept falling but test loss rose. Fitting practice mistakes can hurt performance on new data.",
    link: "Try training a model yourself.",
  },
] as const;

const fmt = (v: number) => v.toFixed(4);

// Reuse the same trained snapshots as the labs. Only the active puzzle is
// evaluated. The slope plot samples the whole range once per visit.
export function makeSlope() {
  const trial = slopeTrial();
  return {
    ...trial,
    values: Array.from({ length: 81 }, (_, i) => trial.loss((i - 40) / 20)),
  };
}
export function assess(
  id: number,
  value: number,
  muted: number[],
  predict: (mask: number[]) => Signal,
  slope: ReturnType<typeof makeSlope> | null,
  runs: ReturnType<typeof generalization> | null,
) {
  if (id === 0) {
    const y = activation(value),
      pass = Math.abs(y - 0.7) < 0.001;
    return {
      kind: "dial",
      y,
      pass,
      response: pass
        ? "On target."
        : y === 0
          ? "At zero, the output can’t fall further. Raise the weight."
          : y < 0.7
            ? `Need ${(0.7 - y).toFixed(2)} more. Increase the weight.`
            : `Over by ${(y - 0.7).toFixed(2)}. Reduce the weight.`,
      detail: `0.80 × ${value.toFixed(2)} − 0.10 = ${(value * 0.8 - 0.1).toFixed(2)}. The fixed adjustment is called a bias. Negative results become zero, a rule called ReLU.`,
    } as const;
  }
  if (id === 1) {
    const trial = xorTrial(value);
    return {
      kind: "xor",
      trial,
      pass: trial.accuracy >= 0.95,
      response:
        trial.accuracy >= 0.95
          ? "Above 95%. Only a few points are on the wrong side."
          : `${Math.round((1 - trial.accuracy) * trial.validation.length)} mistakes. Try more neurons to separate the corners.`,
      detail:
        "This arrangement is called XOR. Each choice starts a new network with the same seed, trains it for 100 passes, then measures accuracy on 256 points held out of training.",
    } as const;
  }
  if (id === 2 && slope) {
    const loss = slope.loss(value),
      pass = loss < slope.before - 1e-7;
    return {
      kind: "slope",
      slope,
      loss,
      pass,
      response: pass
        ? `Loss fell by ${fmt(slope.before - loss)}. This step helped.`
        : value === 0
          ? "You’re at the start. Try a small change."
          : `Loss rose by ${fmt(loss - slope.before)}. Move left of zero.`,
      detail: `This weight starts at ${fmt(slope.weight)} in the spiral network. The starting slope is ${fmt(slope.slope)}. A positive slope means a small decrease in weight should lower the loss.`,
    } as const;
  }
  if (id === 3) {
    const signal = predict(muted),
      reference = predict([]);
    const pass = muted.length === 2 && signal.winner === 3;
    const before = reference.layers[3][3],
      now = signal.layers[3][3];
    const change =
      before === now
        ? "The score for 3 is still " + percent(now) + "."
        : percent(before) === percent(now)
          ? "The score for 3 " +
            (now > before ? "rose" : "fell") +
            " slightly, but still rounds to " +
            percent(now) +
            "."
          : "The score for 3 went from " +
            percent(before) +
            " to " +
            percent(now) +
            ".";
    return {
      kind: "digits",
      signal,
      reference,
      pass,
      response: pass
        ? "Two off. The 3 is in front."
        : muted.length < 2
          ? `Choose ${muted.length === 0 ? "two neurons" : "one more neuron"}.`
          : muted.length > 2
            ? "Too many are silent. Switch some back on."
            : "Try a different partner. Tap a muted bar to turn it back on.",
      detail: `The bars show original activations in the second hidden layer. Muting sets their outputs to zero. ${change} The digit model learned from synthetic strokes.`,
    } as const;
  }
  if (!runs) throw new Error("Missing validation checkpoints");
  const best = runs.reduce((a, b) => (a.validation < b.validation ? a : b)),
    current = runs[value],
    pass = best === current;
  return {
    kind: "checkpoints",
    current,
    runs,
    pass,
    response: pass
      ? "The test loss is at its lowest."
      : current.epoch < best.epoch
        ? "Still improving. Check a later point."
        : "Practice improved but test loss rose. Try an earlier checkpoint.",
    detail:
      "One epoch is a pass through the practice examples. We flip one in five labels. The held-out examples form a validation set. Each chart point is a checkpoint, with a different number of epochs between points.",
  } as const;
}
export type Result = ReturnType<typeof assess>;
