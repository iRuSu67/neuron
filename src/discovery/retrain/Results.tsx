import { useState } from "react";
import { ChevronLeft, ChevronRight, Download } from "lucide-react";
import {
  groups,
  includes,
  outcome,
  type Group,
  type Counts,
  type Trial,
} from "./evidence";
import type { Evidence } from "./runner";
import { Raster, inkText, movement } from "./Rasters";

const names = {
  ordinary: "In place",
  moved: "All moves",
  intact: "All ink kept",
  clipped: "Clipped",
};
const transitions = {
  fixes: "Fix",
  regressions: "Regression",
  bothRight: "Both right",
  bothWrong: "Both wrong",
  blank: "Blank",
};
type Kind = keyof typeof transitions;
export function conclusion(c: Counts) {
  const delta = c.shifted - c.usual;
  return delta === 0
    ? "Both copies got the same number right."
    : "Shifted practice got " +
        Math.abs(delta) +
        (delta > 0 ? " more" : " fewer") +
        " right.";
}

export function Ledger({ c }: { c: Counts }) {
  return (
    <div className="rt-ledger">
      {(["original", "usual", "shifted"] as const).map((key, i) => (
        <div key={key}>
          <span>{["Original", "Usual practice", "Shifted practice"][i]}</span>
          <div aria-hidden="true">
            <i style={{ width: (100 * c[key]) / (c.n || 1) + "%" }} />
          </div>
          <b>
            {c[key]} / {c.n}
          </b>
        </div>
      ))}
    </div>
  );
}

function exportResult({ result }: Evidence) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(result) + "\n"], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "neuron-comparison.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function Card({ trial, pixels }: { trial: Trial; pixels: Float32Array }) {
  return (
    <div className="rt-case" aria-live="polite" aria-atomic="true">
      <Raster
        pixels={pixels}
        label={"Test " + trial.label + ", " + movement(trial.x, trial.y)}
      />
      <div>
        <h3>
          {transitions[outcome(trial)]} · It’s a {trial.label}
        </h3>
        <p>
          {movement(trial.x, trial.y)} · {inkText(trial.kept)}
        </p>
        <div className="rt-answers" aria-label="Predictions">
          {(["original", "usual", "shifted"] as const).map((key, i) => (
            <div key={key}>
              {["Original", "Usual", "Shifted"][i]}
              <b className={trial[key] === trial.label ? "rt-hit" : "rt-miss"}>
                {trial[key]}
              </b>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Breakdown({ evidence, group }: { evidence: Evidence; group: Group }) {
  const { test } = evidence.result;
  return (
    <details>
      <summary>Results by digit &amp; type of move</summary>
      <p>
        Correct guesses out of N. A fix earns one and a regression costs one,
        relative to usual practice. Both right and both wrong leave the count
        unchanged.
      </p>
      <div
        className="rt-table"
        tabIndex={0}
        role="region"
        aria-label="Paired counts by move and digit, scroll for all columns"
      >
        <table>
          <thead>
            <tr>
              {[
                "Cases",
                "N",
                "Original",
                "Usual",
                "Shifted",
                "Fixes",
                "Regressions",
                "Both right",
                "Both wrong",
                "Blank",
              ].map((t) => (
                <th key={t} scope="col">
                  {t}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[
              ...groups.map((g) => [names[g], test.totals[g]] as const),
              ...test.byDigit.map(
                (row, i) => [names[group] + " · " + i, row[group]] as const,
              ),
            ].map(([name, c]) => (
              <tr key={name}>
                <th scope="row">{name}</th>
                {[
                  c.n,
                  c.original,
                  c.usual,
                  c.shifted,
                  c.fixes,
                  c.regressions,
                  c.bothRight,
                  c.bothWrong,
                  c.blank,
                ].map((v, i) => (
                  <td key={i}>{v}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        One usual view and one move per synthetic shape. Moves of up to two
        pixels per axis may cut off ink. “All ink kept” means the intensity sum
        survived exactly. Blank views are excluded from N.
      </p>
    </details>
  );
}

export type Previous = {
  radius: number;
  totals: Evidence["result"]["test"]["totals"];
};
export function Results({
  evidence,
  previous,
}: {
  evidence: Evidence;
  previous?: Previous[];
}) {
  const [group, choose] = useState<Group>("moved");
  const [kind, select] = useState<Kind | "all">("all");
  const [index, seek] = useState(0);
  const { test } = evidence.result;
  const c = test.totals[group];
  const radius = evidence.result.recipe.radius;
  const runs = [
    ...(previous ?? []).filter((row) => row.radius !== radius),
    { radius, totals: test.totals },
  ].sort((a, b) => a.radius - b.radius);
  const filtered = test.rows.flatMap((t, i) =>
    includes(group, t) && t.kept && (kind === "all" || outcome(t) === kind)
      ? [i]
      : [],
  );
  const current = filtered[index];
  const ordinary = test.totals.ordinary;
  const cost = ordinary.shifted - ordinary.usual;
  function activate(value: Kind | "all") {
    select(value);
    seek(0);
  }
  return (
    <>
      <h2>Did it work on fresh digits?</h2>
      <p>
        <strong>
          Practice shift · {evidence.result.recipe.radius} px maximum.
        </strong>{" "}
        Same {ordinary.n} synthetic shapes, once in place and once moved. Reruns
        use this same test.
      </p>
      {runs.length > 1 && (
        <table className="rt-runs">
          <caption>
            Your runs on the same test · correct out of {ordinary.n}
          </caption>
          <thead>
            <tr>
              <th scope="col">Practice</th>
              <th scope="col">Moved</th>
              <th scope="col">In place</th>
            </tr>
          </thead>
          <tbody>
            {runs.map((run) => (
              <tr
                key={run.radius}
                aria-current={run.radius === radius ? "true" : undefined}
              >
                <th scope="row">
                  {run.radius} px{run.radius === radius ? " · now" : ""}
                </th>
                <td>{run.totals.moved.shifted}</td>
                <td>{run.totals.ordinary.shifted}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div className="rt-tabs" role="group" aria-label="Test position">
        {(["moved", "intact", "clipped", "ordinary"] as const).map((g) => (
          <button
            key={g}
            aria-pressed={group === g}
            onClick={() => {
              choose(g);
              activate(kind === "all" || test.totals[g][kind] ? kind : "all");
            }}
          >
            {names[g]}
          </button>
        ))}
      </div>
      <div className="rt-grid">
        <div>
          <h3>{names[group]} · correct guesses</h3>
          <Ledger c={c} />
          <p role="status">
            <strong>{conclusion(c)}</strong> Compared with usual practice, it
            fixed {c.fixes} and broke {c.regressions} of {c.n}. Both right on{" "}
            {c.bothRight}, both wrong on {c.bothWrong}.
          </p>
          {group !== "ordinary" && (
            <p>
              In place, shifted practice got{" "}
              <strong>
                {cost === 0
                  ? "just as many"
                  : Math.abs(cost) + (cost > 0 ? " more" : " fewer")}{" "}
                right
              </strong>{" "}
              ({ordinary.shifted} vs {ordinary.usual}).
            </p>
          )}
        </div>
        <div className="rt-inspect">
          <div className="rt-filters">
            <button
              aria-pressed={kind === "fixes"}
              disabled={!c.fixes}
              onClick={() => activate("fixes")}
            >
              {c.fixes ? "See a fix" : "0 fixes"}
            </button>
            <button
              aria-pressed={kind === "regressions"}
              disabled={!c.regressions}
              onClick={() => activate("regressions")}
            >
              {c.regressions ? "See a regression" : "0 regressions"}
            </button>
          </div>
          {current !== undefined && (
            <>
              <Card
                trial={test.rows[current]}
                pixels={evidence.pixels[current]}
              />
              <div className="rt-case-nav">
                <select
                  aria-label="Browse test cases"
                  value={kind}
                  onChange={(e) => activate(e.target.value as Kind | "all")}
                >
                  <option value="all">All cases</option>
                  {(
                    ["fixes", "regressions", "bothRight", "bothWrong"] as const
                  ).map((k) => (
                    <option key={k} value={k} disabled={!c[k]}>
                      {k === "fixes"
                        ? "Fixes"
                        : k === "regressions"
                          ? "Regressions"
                          : transitions[k]}
                    </option>
                  ))}
                </select>
                <span>
                  {index + 1} / {filtered.length}
                </span>
                <button
                  aria-label="Previous case"
                  disabled={!index}
                  onClick={() => seek(index - 1)}
                >
                  <ChevronLeft size={18} />
                </button>
                <button
                  aria-label="Next case"
                  disabled={index === filtered.length - 1}
                  onClick={() => seek(index + 1)}
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            </>
          )}
        </div>
      </div>
      <Breakdown evidence={evidence} group={group} />
      <button className="rt-download" onClick={() => exportResult(evidence)}>
        <Download size={16} />
        Export results JSON
      </button>
    </>
  );
}
