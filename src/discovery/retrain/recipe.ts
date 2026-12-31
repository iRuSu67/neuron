import { positionRoute, side, radius as mapRadius } from "../shift.ts";

export const standard = {
  version: 1,
  seed: 42,
  radius: 2,
  source: "#digits/retrain/9/2/0",
} as const;
export type Recipe = { version: 1; seed: 42; radius: number; source: string };
export const policy = {
  passes: 24,
  batch: 40,
  rate: 0.003,
  practice: 1000,
  development: 200,
  test: 400,
  testRadius: 2,
} as const;
export const modelId =
  "sha256:f76f3a1c743d1805813282a82e24a24195586cda500a095ac4087e69c566dd1e";

export function retrainRoute(hash: string) {
  if (hash.length > 64 || !hash.startsWith("#digits/retrain")) return null;
  const source = hash === "#digits/retrain" ? standard.source : hash;
  const back = source.replace("#digits/retrain", "#digits/shift");
  const start = positionRoute(back);
  if (!start || start.digit < 0 || start.index === undefined) return null;
  return {
    source,
    back,
    digit: start.digit,
    centered: start.centered,
    x: (start.index % side) - mapRadius,
    y: Math.floor(start.index / side) - mapRadius,
  };
}
export type Source = NonNullable<ReturnType<typeof retrainRoute>>;

export function validate(input: unknown): Recipe {
  if (
    input &&
    typeof input === "object" &&
    !Array.isArray(input) &&
    Object.keys(input).sort().join(",") === "radius,seed,source,version"
  ) {
    const { version, seed, radius, source } = input as Recipe;
    const entry = typeof source === "string" && retrainRoute(source);
    if (
      version === 1 &&
      seed === standard.seed &&
      Number.isInteger(radius) &&
      radius >= 0 &&
      radius <= 3 &&
      entry
    )
      return { version, seed, radius, source: entry.source };
  }
  throw Error(
    "Expected a version 1 recipe with a built-in digit and a shift of 0 to 3 pixels.",
  );
}
export function parseRecipe(text: string) {
  if (typeof text !== "string" || text.length > 256)
    throw Error("Use a short recipe (up to 256 characters).");
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw Error("Paste just the recipe JSON.");
  }
  return validate(data);
}
