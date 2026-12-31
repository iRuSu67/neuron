import { useLayoutEffect, useRef } from "react";
import { incoming, type Comparison, type Outcome } from "./decision";
import { id } from "./readout";
export function follow(c: Comparison, i: number) {
  const unit = incoming(c, 2, i);
  const branches = c.terms[i].off
    ? []
    : unit.changes.slice(0, 3).map((t) => incoming(c, 1, t.i));
  return { unit, branches };
}
export type Trace = ReturnType<typeof follow>;
function number(v: number) {
  return Math.abs(v) < 0.000005 && v !== 0 ? v.toExponential(3) : v.toFixed(5);
}
const signed = (x: number) => (x > 0 ? "+" : "") + number(x);
function Gate({ c, node }: { c: Comparison; node: Trace["unit"] }) {
  const { layer, index, bias, before, after } = node;
  const off = c.a.disabled.includes(index + (layer === 2 ? 32 : 0));
  return (
    <tr>
      <th scope="row">
        L{layer} · {id(index)}
        {off ? " off" : ""}
      </th>
      <td>{number(bias)}</td>
      <td>
        {number(before)} → {number(after)}
      </td>
      <td>
        {number(c.a.layers[layer][index])} → {number(c.b.layers[layer][index])}
      </td>
    </tr>
  );
}

export function TraceDetails({
  c,
  trace,
  r,
}: {
  c: Comparison;
  trace: Trace;
  r: Outcome;
}) {
  const proof = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    proof.current?.parentElement?.scrollIntoView({ block: "start" });
  }, []);
  const { unit, branches } = trace;
  const { index } = unit;
  const term = c.terms[index];
  const { p, q, bias } = c;
  const w = c.net.matrices[2].weights;
  const a = c.a.layers[2][index],
    b = c.b.layers[2][index];
  return (
    <div className="xr-proof" ref={proof}>
      <section>
        <h3>Follow the changed squares</h3>
        <p>
          Moving ink puts it under different weights.{" "}
          {branches.length > 0 && (
            <>
              The bright threads sample the largest changes entering signal{" "}
              {id(index)}. Each starts at one outlined square, counted from the
              top left. Many paths contribute to a guess.
            </>
          )}
        </p>
        {branches.length > 0 ? (
          <ol>
            {branches.map((branch, k) => {
              const t = unit.changes[k],
                pixel = branch.changes[0];
              return (
                <li key={branch.index}>
                  {pixel && (
                    <>
                      Column {(pixel.i % 12) + 1}, row{" "}
                      {Math.floor(pixel.i / 12) + 1} → layer 1, unit {id(t.i)}
                      <code>
                        ({number(c.b.layers[0][pixel.i])} −{" "}
                        {number(c.a.layers[0][pixel.i])}) ×{" "}
                        {number(pixel.weight)} = {signed(pixel.change)}
                      </code>
                    </>
                  )}
                  Unit {id(t.i)} → layer 2, signal {id(index)}
                  <code>
                    ({number(c.b.layers[1][t.i])} − {number(c.a.layers[1][t.i])}
                    ) × {number(t.weight)} = {signed(t.change)}
                  </code>
                </li>
              );
            })}
          </ol>
        ) : (
          <p>
            {term.off
              ? "The switch blocks this path."
              : "No incoming product changed here."}
          </p>
        )}
        <p>
          Each sum includes <b>all</b> inputs times their weights, plus bias.
          ReLU cuts negative sums to zero. A switch can then force zero. A and B
          are measured before your edit.
        </p>
        <table>
          <thead>
            <tr>
              <th>Unit</th>
              <th>Bias</th>
              <th>Sum A → B</th>
              <th>Sent A → B</th>
            </tr>
          </thead>
          <tbody>
            {branches.map((node) => (
              <Gate key={node.index} c={c} node={node} />
            ))}
            <Gate c={c} node={unit} />
          </tbody>
        </table>
      </section>
      <section>
        <h3>
          Why {p} versus {q}?
        </h3>
        <p>
          {p} won B. {q}{" "}
          {p === c.a.winner ? "was the runner-up in B." : "won A."} We keep this
          pair fixed even if another digit wins. Positive values give {p} a lead
          over {q} before conversion to percentages.
        </p>
        <dl>
          <dt>
            Output weight for {p} minus weight for {q}
          </dt>
          <dd>
            {number(w[p * 16 + index])} − {number(w[q * 16 + index])} ={" "}
            {number(term.gap)}
          </dd>
          <dt>Signal {id(index)}’s contribution in B</dt>
          <dd>
            {number(b)} × {number(term.gap)} = {signed(term.value)}
          </dd>
          <dt>
            Change from A to B due to this signal
            {index === c.suggested && term.change > 0
              ? " · biggest push toward " + p
              : ""}
          </dt>
          <dd>
            ({number(b)} − {number(a)}) × {number(term.gap)} ={" "}
            {signed(term.change)}
          </dd>
          <dt>Overall lead = bias difference + all 16 contributions</dt>
          <dd>
            A · {number(bias)} + ({number(c.before - bias)}) ={" "}
            {signed(c.before)}
            <br />B · {number(bias)} + ({number(c.after - bias)}) ={" "}
            {signed(c.after)}
            <br />
            Change · {signed(c.after - c.before)}
          </dd>
          {r.edited && (
            <>
              <dt>B with only signal {id(index)} replaced</dt>
              <dd>
                {number(c.after)} + ({number(r.levels[index])} − {number(b)}) ×{" "}
                {number(term.gap)} = {signed(r.margin)}
              </dd>
            </>
          )}
        </dl>
        <p>
          Wasm measures A and B. An edit holds the other 15 signals fixed and
          recalculates all ten outputs in JavaScript. Softmax converts them to
          scores, so percentages don’t add up like raw contributions. Lowest
          digit wins an exact tie. Rounding can hide small differences.
        </p>
        <p>
          The first bank has 32 units, the next has 16. Ring area shows A, disc
          area B, on one scale per layer. The dial and slider share a scale.
          Fine threads sample strong connections. A dashed input is silent in
          the displayed reading. The dial shows strength. The diamond marks your
          edit. The thick exit follows the winning score. The brief sweep
          illustrates direction.
        </p>
      </section>
    </div>
  );
}
