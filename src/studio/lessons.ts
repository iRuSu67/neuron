import { makeRun, train, settings, evaluate, record } from "../learning.ts";

export const lessons = [
  {
    name: "Wake a neuron",
    tag: "Activation",
    goal: "Turn the dial until the neuron outputs 0.70.",
    explain:
      "A weight controls the strength of a signal. This neuron multiplies an input of 0.8 by your weight, subtracts a bias of 0.1 and clips negative results to zero. That last operation is ReLU.",
    hint: "To undo the bias add 0.1 to the target, then divide by 0.8.",
    insight:
      "The bias shifts the threshold where this neuron starts responding.",
  },
  {
    name: "Break the line",
    tag: "Architecture",
    goal: "Solve XOR with at least 95% validation accuracy after 100 training steps.",
    explain:
      "XOR puts the matching pairs in opposite corners. A network with no hidden layer can only cut the plane once. Try giving the model more units to combine several cuts.",
    hint: "A straight line cannot isolate two opposite corners. Try four hidden units.",
    insight:
      "Combining nonlinear features lets the model carve out two disconnected regions.",
  },
  {
    name: "Find the downhill step",
    tag: "Gradients",
    goal: "Lower the loss of the spiral model by changing one weight.",
    explain:
      "A gradient measures how loss changes when a weight increases. A positive slope means decreasing the weight should help. Make a small change, then compare the measured loss.",
    hint: "Move in the direction opposite to the slope. Start close to zero.",
    insight:
      "A derivative tells us which direction is locally downhill. A big step can overshoot.",
  },
  {
    name: "Flip a prediction",
    tag: "Intervention",
    goal: "Make the digit classifier predict 3 by silencing just two units.",
    explain:
      "The drawing stays fixed. Switch off units in the second hidden layer and watch its ten output scores shift. The tallest bars below show which units are most active, not necessarily most influential.",
    hint: "Try the first and last units. Restore a muted unit by pressing it again.",
    insight:
      "The model relies on combinations of features. Silencing a pair can change a decision even when the input stays identical.",
  },
  {
    name: "Know when to stop",
    tag: "Generalization",
    goal: "Choose the checkpoint with the lowest validation loss.",
    explain:
      "We flipped roughly one in five labels in the training set. The model can memorize these mistakes. Look at the unseen examples before you choose a checkpoint.",
    hint: "Read the orange line. A smaller number means the model predicts the clean examples better.",
    insight:
      "Validation catches the point where fitting the training examples more closely starts to hurt generalization.",
  },
];
export const activation = (w: number) => Math.max(0, 0.8 * w - 0.1);
export function xorTrial(units: number) {
  const r = makeRun({
    ...settings,
    shape: "XOR",
    widths: units ? [units] : [],
  });
  train(r, 100);
  const f = r.history[100];
  return {
    accuracy: evaluate(r.net, f.w, r.validation).accuracy,
    validation: r.validation,
    net: r.net,
    w: f.w,
  };
}
export function slopeTrial() {
  const r = makeRun(settings);
  const f = r.history[0];
  const idx = f.gradient.reduce(
    (best, v, i) => (Math.abs(v) > Math.abs(f.gradient[best]) ? i : best),
    0,
  );
  const loss = (delta: number) => {
    const w = f.w.slice();
    w[idx] += delta;
    return evaluate(r.net, w, r.data).loss;
  };
  return { loss, slope: f.gradient[idx], before: f.loss, weight: f.w[idx] };
}
export function generalization() {
  const r = makeRun(settings);
  r.data.forEach((p, i) => {
    if (i % 5 === 1) p.label = 1 - p.label;
  });
  let f = record(r.net, r.data);
  r.history[0] = f;
  return [0, 30, 70, 120, 200, 320, 600].map((epoch) => {
    train(r, epoch - r.cursor);
    f = r.history[epoch];
    return {
      epoch,
      train: f.loss,
      validation: evaluate(r.net, f.w, r.validation).loss,
    };
  });
}
export const progressKey = "neuron.academy.1";
export function readProgress() {
  try {
    const ids = JSON.parse(localStorage.getItem(progressKey) || "[]");
    if (Array.isArray(ids))
      return lessons.flatMap((_, i) => (ids.includes(i) ? [i] : []));
  } catch {}
  return [];
}
