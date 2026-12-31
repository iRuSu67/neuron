import { readFileSync } from "node:fs";
import { readNetwork } from "../src/brain/network.ts";
import { bindModel } from "../src/inference.ts";
import { parseRecipe, standard } from "../src/discovery/retrain/recipe.ts";
import { reproduce } from "../src/discovery/retrain/run.ts";

const args = process.argv.slice(2);
const json = args[0] === "--json";
if (json) args.shift();
let recipe = standard;
try {
  if (args.length) {
    if (args.length !== 2 || args[0] !== "--recipe")
      throw Error(
        "Usage: node scripts/retrain.mjs [--json] [--recipe '{...}']",
      );
    recipe = parseRecipe(args[1]);
  }
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
const { instance } = await WebAssembly.instantiate(
  readFileSync(new URL("../src/neuron.wasm", import.meta.url)),
);
const result = reproduce(readNetwork(bindModel(instance).weight), recipe);
if (json) console.log(JSON.stringify(result));
else {
  console.log(
    "Practice radius",
    recipe.radius,
    "· Passes",
    result.policy.passes,
    "· Correct guesses on the locked synthetic test",
  );
  console.table(result.test.totals);
  console.log(
    "Fixes and regressions compare shifted practice to usual practice. N excludes blank marks.",
  );
  console.log("Recipe", JSON.stringify(result.recipe));
}
