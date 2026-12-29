import {
  makeRun,
  maxEpoch,
  seek,
  train,
  type Config,
  type Run,
} from "../learning.ts";

export const rates = [0.001, 0.01, 0.03, 0.1, 0.2];
export const vaultKey = "neuron.runs.1";
export const maxBytes = 16384;
export const limit = 20;
export type Entry = {
  version: 1;
  name: string;
  config: Config;
  schedule: string;
  next: number;
  cursor: number;
};
export function pack(run: Run, next: number, name: string): Entry {
  return {
    version: 1,
    name: name.trim().slice(0, 48) || run.config.shape + " · " + run.cursor,
    config: run.config,
    schedule: run.history
      .slice(1)
      .map((f) => rates.indexOf(f.rate))
      .join(""),
    next,
    cursor: run.cursor,
  };
}
function validate(input: unknown): Entry {
  const fail = () => {
    throw new Error("Use a valid NEURON v1 training file.");
  };
  if (!input || typeof input !== "object") return fail();
  const { version, name, config, schedule, next, cursor } = input as Entry;
  if (
    version !== 1 ||
    typeof name !== "string" ||
    !name.trim() ||
    name.length > 48 ||
    !config ||
    typeof schedule !== "string" ||
    schedule.length > maxEpoch ||
    /[^0-4]/.test(schedule) ||
    !Number.isInteger(cursor) ||
    cursor < 0 ||
    cursor > schedule.length ||
    !rates.includes(next)
  )
    return fail();
  const { shape, activation, widths, seed, rate } = config;
  if (
    !["XOR", "Rings", "Moons", "Spirals"].includes(shape) ||
    !["Tanh", "ReLU"].includes(activation) ||
    !Array.isArray(widths) ||
    widths.length > 3 ||
    widths.some((n) => !Number.isInteger(n) || n < 1 || n > 10) ||
    !Number.isInteger(seed) ||
    seed < 0 ||
    seed > 0xffffffff ||
    !rates.includes(rate)
  )
    return fail();
  return {
    version,
    name,
    config: { shape, activation, widths, seed, rate },
    schedule,
    next,
    cursor,
  };
}
export function serialize(e: Entry) {
  return JSON.stringify(validate(e), null, 2);
}
export function unpack(text: string): Entry {
  if (text.length > maxBytes) throw new Error("This file is too large.");
  return validate(JSON.parse(text));
}
export function openRun(entry: Entry): Run {
  const { config, schedule, cursor } = validate(entry);
  const run = makeRun(config);
  for (const code of schedule) train(run, 1, rates[Number(code)]);
  seek(run, cursor);
  return run;
}
export function readVault(text: string | null): Entry[] {
  try {
    const entries = JSON.parse(text || "[]");
    if (!Array.isArray(entries)) return [];
    return entries.slice(0, limit).flatMap((e) => {
      try {
        return [validate(e)];
      } catch {
        return [];
      }
    });
  } catch {
    return [];
  }
}

// Recipes are all ASCII once the user-chosen name has been discarded.
export const sharedPrefix = "#training/run/";
export function runFragment(entry: Entry) {
  const anonymous = validate({ ...entry, name: "Shared run" });
  return (
    sharedPrefix +
    btoa(JSON.stringify(anonymous))
      .replaceAll("+", "-")
      .replaceAll("/", "_")
      .replace(/=+$/, "")
  );
}
export function parseShared(fragment: string): Entry {
  const code = fragment.slice(sharedPrefix.length);
  if (
    !fragment.startsWith(sharedPrefix) ||
    code.length > 1800 ||
    !/^[0-9a-zA-Z_-]+$/.test(code)
  )
    throw Error("Invalid link");
  return unpack(atob(code.replaceAll("-", "+").replaceAll("_", "/")));
}
