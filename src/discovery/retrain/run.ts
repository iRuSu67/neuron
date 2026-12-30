import { type Network } from "../../brain/network.ts";
import {
  accumulate,
  copyState,
  features,
  head,
  propagate,
  update,
  workspace,
  type State,
} from "./math.ts";
import {
  generate,
  order,
  demonstration,
  type Data,
  type Pair,
} from "./data.ts";
import { add, counts, report, type Trial } from "./evidence.ts";
import { policy, modelId, validate, type Recipe } from "./recipe.ts";

// Generators give the worker and cooperative runner identical interrupt points.
export function finish<T>(task: Generator<void, T>): T {
  for (;;) {
    const next = task.next();
    if (next.done) return next.value;
  }
}

type Example = { pair: Pair; clean: Float64Array; moved: Float64Array };
function cache(net: Network, pair: Pair): Example {
  return {
    pair,
    clean: features(net, pair.clean),
    moved: features(net, pair.moved),
  };
}
type Models = { usual: State; shifted: State };
type Checkpoint = Models & { frame: Frame };
function read(
  s: State,
  x: Float64Array,
  scratch: ReturnType<typeof workspace>,
) {
  const guess = propagate(s, x, scratch);
  return { guess, scores: Array.from(scratch.p) };
}
type Reading = ReturnType<typeof read>;
export type Frame = {
  pass: number;
  updates: number;
  usual: Reading;
  shifted: Reading;
  loss: { usual: number; shifted: number } | null;
  progress: ReturnType<typeof counts>;
};

export type Run = {
  recipe: Recipe;
  net: Network;
  base: State;
  data: Data;
  practice: Example[];
  development: Example[];
  probe: Float64Array;
  history: Checkpoint[];
  a: ReturnType<typeof workspace>;
  b: ReturnType<typeof workspace>;
};

function trial(
  run: Run,
  models: Models,
  example: Example,
  moved: boolean,
): Trial {
  const { id, label, x, y, kept } = example.pair;
  const v = moved ? example.moved : example.clean;
  const blank = moved && !kept;
  return {
    id,
    label,
    x: moved ? x : 0,
    y: moved ? y : 0,
    kept: moved ? kept : 1,
    original: blank ? -1 : propagate(run.base, v, run.a),
    usual: blank ? -1 : propagate(models.usual, v, run.a),
    shifted: blank ? -1 : propagate(models.shifted, v, run.b),
  };
}
function* measure(
  run: Run,
  models: Models,
  pass: number,
  loss: Frame["loss"],
): Generator<void, Checkpoint> {
  const progress = counts();
  for (const example of run.development) {
    add(progress, trial(run, models, example, true));
    yield;
  }
  const { usual, shifted } = models;
  if (
    usual.step !== shifted.step ||
    usual.step !== (pass * policy.practice) / policy.batch
  )
    throw Error("Unequal budgets");
  const frame = {
    pass,
    updates: usual.step,
    loss,
    progress,
    usual: read(usual, run.probe, run.a),
    shifted: read(shifted, run.probe, run.b),
  };
  return { usual, shifted, frame };
}

export function* prepare(net: Network, input: Recipe): Generator<void, Run> {
  const recipe = validate(input);
  const data = yield* generate(recipe);
  const base = head(net);
  const run: Run = {
    recipe,
    net,
    base,
    data,
    practice: [],
    development: [],
    history: [],
    probe: features(net, demonstration(recipe).moved),
    a: workspace(base),
    b: workspace(base),
  };
  for (const split of ["practice", "development"] as const)
    for (const pair of data[split]) {
      run[split].push(cache(net, pair));
      yield;
    }
  run.history.push(
    yield* measure(
      run,
      { usual: copyState(base), shifted: copyState(base) },
      0,
      null,
    ),
  );
  return run;
}

// Never mutate a committed checkpoint, even if interrupted between batches.
export function* advance(
  run: Run,
  cursor = run.history.length - 1,
  retainFuture = false,
): Generator<void, Frame> {
  const previous = run.history[cursor];
  if (!Number.isInteger(cursor) || !previous || cursor >= policy.passes)
    throw Error("Invalid checkpoint");
  const usual = copyState(previous.usual),
    shifted = copyState(previous.shifted);
  const pass = cursor + 1;
  const schedule = order(run.recipe.seed, pass);
  let a = 0,
    b = 0;
  run.a.g.fill(0);
  run.b.g.fill(0);
  for (let i = 0; i < schedule.length; i++) {
    const example = run.practice[schedule[i]];
    a += accumulate(usual, example.clean, example.pair.label, run.a);
    b += accumulate(shifted, example.moved, example.pair.label, run.b);
    if ((i + 1) % policy.batch === 0) {
      update(usual, run.a, policy.batch, policy.rate);
      update(shifted, run.b, policy.batch, policy.rate);
    }
    if (i % 8 === 7) yield;
  }
  const loss = { usual: a / schedule.length, shifted: b / schedule.length };
  const next = yield* measure(run, { usual, shifted }, pass, loss);
  // An in-flight worker response can be canceled after this commit. A fixed
  // recipe gives identical futures, so keep them until the UI accepts a branch.
  if (!retainFuture) run.history.length = pass;
  run.history[pass] = next;
  return next.frame;
}

// JS math libraries can differ in the last bits of exp/log. Round only
// exported diagnostics. Training, ranking, intensity sums and counts stay exact.
function diagnostic(frame: Frame): Frame {
  const display = (x: number) => Number(x.toPrecision(9));
  const reading = ({ guess, scores }: Reading) => ({
    guess,
    scores: scores.map(display),
  });
  const { loss } = frame;
  return {
    ...frame,
    usual: reading(frame.usual),
    shifted: reading(frame.shifted),
    loss: loss && {
      usual: display(loss.usual),
      shifted: display(loss.shifted),
    },
  };
}

export function* evaluate(run: Run): Generator<void, Result> {
  const last = run.history[policy.passes];
  if (!last) throw Error("Complete the fixed practice budget first");
  function* assess(split: keyof Data) {
    const rows: Trial[] = [];
    for (const [i, pair] of run.data[split].entries()) {
      const example = split === "test" ? cache(run.net, pair) : run[split][i];
      rows.push(trial(run, last, example, false));
      // At radius zero there isn't a second practice placement.
      if (pair.x || pair.y) rows.push(trial(run, last, example, true));
      yield;
    }
    return { ...report(rows), rows };
  }
  const practice = yield* assess("practice"),
    development = yield* assess("development"),
    test = yield* assess("test");
  return {
    version: 1,
    model: modelId,
    recipe: run.recipe,
    policy,
    splits: {
      practice: run.data.practice.map((t) => t.id),
      development: run.data.development.map((t) => t.id),
      test: run.data.test.map((t) => t.id),
    },
    checkpoints: run.history.map((c) => diagnostic(c.frame)),
    practice: { totals: practice.totals, byDigit: practice.byDigit },
    development: { totals: development.totals, byDigit: development.byDigit },
    test,
  };
}
export type Result = {
  version: 1;
  model: string;
  recipe: Recipe;
  policy: typeof policy;
  splits: Record<keyof Data, number[]>;
  checkpoints: Frame[];
  practice: ReturnType<typeof report>;
  development: ReturnType<typeof report>;
  test: ReturnType<typeof report> & { rows: Trial[] };
};

export function reproduce(net: Network, recipe: Recipe) {
  const run = finish(prepare(net, recipe));
  for (let i = 0; i < policy.passes; i++) finish(advance(run));
  return finish(evaluate(run));
}
