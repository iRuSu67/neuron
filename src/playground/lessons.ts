import {
  evaluate,
  forward,
  scratch,
  type Point,
  makeRun,
  maxEpoch,
  record,
  settings,
  train,
  type Run,
} from "../learning.ts";

export const tasks = ["Rings", "XOR", "Spirals", "Overfitting"] as const;
export type Task = (typeof tasks)[number];

export function experiment(task: Task, hidden = false, rate = settings.rate) {
  const noisy = task === "Overfitting";
  const run = makeRun({
    ...settings,
    shape: task === "Overfitting" ? "Spirals" : task,
    widths: task === "XOR" ? (hidden ? [4] : []) : settings.widths,
    rate,
  });
  if (noisy) {
    // Corrupt labels only in the examples used to update weights.
    run.data.forEach((p, i) => {
      if (i % 5 === 1) p.label = 1 - p.label;
    });
    run.history[0] = record(run.net, run.data, rate);
  }
  return {
    task,
    run,
    checks: [check(run)],
    linear: null as Run | null,
    choice: 0,
  };
}

function check(run: Run) {
  const { loss, accuracy } = evaluate(
    run.net,
    run.history[run.cursor].w,
    run.validation,
  );
  return { loss, accuracy };
}
export type Lesson = ReturnType<typeof experiment>;
export function practice(lesson: Lesson, n: number, rate: number) {
  const { run, checks } = lesson;
  checks.length = run.cursor + 1;
  for (let i = 0; i < n && run.cursor < maxEpoch; i++) {
    train(run, 1, rate);
    checks.push(check(run));
  }
}
export const stops = [30, 200, 600];
export function bestStop(lesson: Lesson) {
  const available = stops.filter((e) => lesson.checks[e]);
  return available.length
    ? available.reduce((a, b) =>
        lesson.checks[a].loss <= lesson.checks[b].loss ? a : b,
      )
    : null;
}

export function guess(run: Run, epoch: number, point: Point) {
  return Number(
    forward(
      run.net,
      run.history[epoch].w,
      point.x,
      point.y,
      scratch(run.net),
    ) >= 0,
  );
}

// Prefer the first misclassified circle, then the first misclassified
// square. Only the displayed weights are consulted, never later passes.
export function firstMiss(run: Run, epoch: number, data: Point[]) {
  const a = scratch(run.net);
  for (const group of [0, 1]) {
    const index = data.findIndex(
      ({ x, y, label }) =>
        label === group &&
        Number(forward(run.net, run.history[epoch].w, x, y, a) >= 0) !== label,
    );
    if (index !== -1) return index;
  }
  return 0;
}

export function countRight(run: Run, epoch: number, fresh: boolean) {
  const frame = run.history[epoch];
  return fresh
    ? Math.round(
        evaluate(run.net, frame.w, run.validation).accuracy *
          run.validation.length,
      )
    : Math.round(frame.accuracy * run.data.length);
}
