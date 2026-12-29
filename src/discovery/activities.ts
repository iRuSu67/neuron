import {
  activation,
  generalization,
  slopeTrial,
  xorTrial,
} from "../studio/lessons.ts";
import type { Signal } from "../model";

export const puzzles = [
  {
    name: "One neuron",
    lead: "Turn up",
    end: "the signal.",
    intro:
      "A neuron takes in a number and sends a number on. Its weight works like a volume dial. Slide it and watch the output bar on the right.",
    goal: "Set the output to 0.70.",
    hint: "To undo the bias, add 0.10 to the target, then divide by 0.80. You can use the arrow keys for small changes.",
    take: "You tuned one connection. With a weight of 1 the input passes through at full strength, then the neuron takes away 0.10.",
    link: "Can several neurons solve a problem one alone can’t?",
  },
  {
    name: "Layers",
    lead: "Separate",
    end: "the corners.",
    intro:
      "Opposite corners belong together. The background shows where the AI would put each shape. With no extra neurons it can only draw one straight line.",
    goal: "Add neurons until at least 95% of new points land on the correct side.",
    hint: "Try one neuron, then four. Look for a separate region around each orange square.",
    take: "Several neurons can combine their dividing lines. That lets the AI separate corners that a single straight cut couldn’t.",
    link: "How does training find the right settings?",
  },
  {
    name: "Training",
    lead: "Find the",
    end: "downhill step.",
    intro:
      "An AI learns by reducing a penalty for wrong guesses. We call this penalty loss. Try moving one weight in either direction.",
    goal: "Move below the starting loss.",
    hint: "The dotted line marks the starting loss. Start at zero and take a small step to the left.",
    take: "You made a training step. The slope tells the model which direction to try. Checking the new loss tells it whether that step helped.",
    link: "What if you remove signals from a trained model?",
  },
  {
    name: "Predictions",
    lead: "Change",
    end: "the answer.",
    intro:
      "This AI learned from many variations of the digit 7. Each bar shows how active a neuron is for this particular drawing. A tall bar can help one digit and hurt another.",
    goal: "Silence exactly two neurons to make the AI guess 3. Tap again to restore.",
    hint: "Try neuron 1. Watch the score for 3 as you test a partner near the other end of the row.",
    take: "You changed the prediction without touching the ink. Each neuron affects several scores, so one pair can change the winner.",
    link: "Can a model get better at practice but worse at a real test?",
  },
  {
    name: "New data",
    lead: "Know when",
    end: "to stop.",
    intro:
      "Some practice answers are wrong on purpose. With enough time the model can memorize these mistakes. The test line tracks its errors on fresh, clean examples.",
    goal: "Pick the checkpoint where the test loss is lowest.",
    hint: "Look for the valley in the solid orange test line. Compare the two neighboring checkpoints.",
    take: "Practice loss kept falling, but test loss started rising. This is overfitting. Keeping an earlier model can help on new examples.",
    link: "Try the same idea on the spiral in Training Lab.",
  },
] as const;

const fmt = (v: number) => v.toFixed(4);
const pct = (v: number) => (v > 0.9995 ? ">99.9%" : (100 * v).toFixed(1) + "%");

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
          ? "The signal is off. Raise the weight."
          : y < 0.7
            ? "Too low. Increase the weight."
            : "Too high. Reduce the weight.",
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
          ? "All four corners have their own team’s color."
          : "A corner is still mixed up. Add more neurons.",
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
        ? "Lower than the starting line."
        : value === 0
          ? "You’re at the start. Try a small change."
          : "Loss rose. Try the other direction.",
      detail: `This weight starts at ${fmt(slope.weight)} in the spiral network. The starting slope is ${fmt(slope.slope)}. A positive slope means a small decrease in weight should lower the loss.`,
    } as const;
  }
  if (id === 3) {
    const signal = predict(muted),
      reference = predict([]);
    const pass = muted.length === 2 && signal.winner === 3;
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
      detail: `The bars show original activations in the second hidden layer. Muting sets their outputs to zero. The score for 3 moved from ${pct(reference.layers[3][3])} to ${pct(signal.layers[3][3])}. The digit model learned from synthetic strokes.`,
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
        : "The model is memorizing mistakes. Look earlier.",
    detail:
      "One epoch is a pass through the practice examples. We flip one in five labels. The held-out examples form a validation set. Each chart point is a checkpoint, with a different number of epochs between points.",
  } as const;
}
export type Result = ReturnType<typeof assess>;
