import {
  advance,
  evaluate,
  prepare,
  type Run,
  type Result,
  type Frame,
} from "./run.ts";
import type { Recipe } from "./recipe.ts";
import type { Network } from "../../brain/network.ts";
import type { Pair } from "./data.ts";

export type Command =
  | { kind: "open"; id: number; recipe: Recipe; network: Network }
  | { kind: "pause" | "wake" | "cancel"; id: number }
  | { kind: "next" | "test"; id: number; token: number; cursor: number };
export type Evidence = { result: Result; pixels: Float32Array[] };
export type Response = { id: number } & (
  | { kind: "ready"; frame: Frame; strip: Pair[] }
  | { kind: "frame"; token: number; frame: Frame }
  | { kind: "result"; token: number; evidence: Evidence }
  | { kind: "failure"; message: string }
);

// One outstanding request. Both implementations yield between bounded chunks.
// A pause releases partial updates. Resume always starts at the visible pass.
export function runner(send: (message: Response) => void, budget: number) {
  let id = -1,
    run: Run | undefined,
    task: Generator<void, void> | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let asleep = false;
  function schedule() {
    if (timer === undefined && task && !asleep) timer = setTimeout(pump, 0);
  }
  function pump() {
    timer = undefined;
    if (asleep || !task) return;
    const until = performance.now() + budget;
    try {
      do {
        if (task.next().done) {
          task = undefined;
          return;
        }
      } while (performance.now() < until);
      schedule();
    } catch (e) {
      task = undefined;
      send({
        kind: "failure",
        id,
        message:
          e instanceof Error ? e.message : "Could not complete this run.",
      });
    }
  }
  function* open(network: Network, recipe: Recipe) {
    run = yield* prepare(network, recipe);
    const strip: Pair[] = [];
    for (const pair of run.data.practice) {
      if (!strip.some((p) => p.label === pair.label)) strip.push(pair);
      if (strip.length === 6) break;
    }
    send({ kind: "ready", id, frame: run.history[0].frame, strip });
  }
  function* next(current: Run, cursor: number, token: number) {
    const frame = yield* advance(current, cursor, true);
    send({ kind: "frame", id, frame, token });
  }
  function* test(current: Run, token: number) {
    const result = yield* evaluate(current);
    const pixels = current.data.test.flatMap((pair) => [
      pair.clean,
      pair.moved,
    ]);
    send({ kind: "result", id, token, evidence: { result, pixels } });
  }
  function receive(command: Command) {
    if (command.kind === "open") {
      id = command.id;
      run = undefined;
      task = open(command.network, command.recipe);
    } else if (id !== command.id) return;
    else if (command.kind === "pause") {
      asleep = true;
      clearTimeout(timer);
      timer = undefined;
      if (run) task = undefined;
    } else if (command.kind === "wake") asleep = false;
    else if (command.kind === "cancel") {
      if (run) task = undefined;
    } else if (run && command.kind === "next")
      task = next(run, command.cursor, command.token);
    else if (run && command.kind === "test") task = test(run, command.token);
    schedule();
  }
  function dispose() {
    clearTimeout(timer);
    run = undefined;
    task = undefined;
  }
  return { receive, dispose };
}
