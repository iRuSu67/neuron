// Run the same measured experiment in CI or from a clean checkout.
import { readFileSync } from "node:fs";
import { bindModel } from "../src/inference.ts";
import paths from "../training/paths.json" with { type: "json" };
import { report, groups, totals, toCSV } from "../src/discovery/shift.ts";

const { instance } = await WebAssembly.instantiate(
  readFileSync(new URL("../src/neuron.wasm", import.meta.url)),
);
const rows = report(bindModel(instance), paths);
if (process.argv.includes("--csv")) {
  process.stdout.write(toCSV(rows));
} else {
  const table = rows.map(({ digit, grid, stats }) => ({
    group: "Sample " + digit,
    cases: grid.length,
    ...stats,
  }));
  for (const [group, accept] of Object.entries(groups))
    table.push({ group, ...totals(rows, accept) });
  console.log(
    "Correct guesses on ten synthetic templates, all neurons active.",
  );
  console.table(table);
  console.log(
    "Fixed and broken count paired changes. The last three subsets partition the full sweep.",
  );
  console.log(
    "Use npm run --silent evaluate -- --csv to print individual cases.",
  );
}
