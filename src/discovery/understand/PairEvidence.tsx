import type { Drawing } from "../../model";
import type { Model } from "../story";
import { order, pair, percent } from "./compare";
import { useMemo } from "react";
import { readNetwork, weightAt } from "../../brain/network";

// Keep every other intervention fixed. Only evaluate the four alternatives
// while the comparison is open, and use the same trained model as the pad.
export function PairEvidence({
  ink,
  model,
  muted,
}: {
  ink: Drawing;
  model: Model;
  muted: number[];
}) {
  const net = useMemo(() => readNetwork(model.weight), [model]);
  const { rows, first, other, alone } = useMemo(() => {
    const keep = muted.filter((n) => !pair.some((id) => id === n));
    const labels = ["Both on", "01 off", "16 off", "Both off"];
    const rows = labels.map((label, i) => {
      const mask = pair.filter((_, index) => i & (1 << index));
      const signal = model(ink, [...keep, ...mask]);
      return {
        label,
        signal,
        chosen: pair.every((n) => muted.includes(n) === mask.includes(n)),
      };
    });
    const first = rows[0].signal.winner,
      last = rows[3].signal;
    const other =
      last.winner === first ? order(last.layers[3])[1] : last.winner;
    const alone =
      first !== last.winner &&
      rows.slice(1, 3).every((r) => r.signal.winner === first);
    return { rows, first, other, alone };
  }, [ink, model, muted]);
  const bothSupport = pair.every((id) => {
    const neuron = { layer: 2, index: id - 32 };
    return (
      rows[0].signal.layers[2][neuron.index] > 0 &&
      weightAt(net, neuron, { layer: 3, index: first }) > 0 &&
      weightAt(net, neuron, { layer: 3, index: other }) < 0
    );
  });
  return (
    <div className="dg-comparison" id="dg-comparison">
      <div>
        <h2>What do these two signals change?</h2>
        <p>
          {alone
            ? `Either signal alone keeps ${first} ahead. Only when both are off does ${other} win.`
            : "Each signal can help one digit and hold another back. Compare the winners with one or both signals off."}{" "}
          The ink and all other switches stay fixed.
        </p>
        <p>
          {bothSupport
            ? `When on, each signal adds to the total for ${first} and subtracts from the total for ${other}.`
            : "The arrow marks your current switch settings. Try changing one above."}
        </p>
      </div>
      <table>
        <thead>
          <tr>
            <th scope="col">Signals</th>
            <th scope="col">{first} score</th>
            <th scope="col">{other} score</th>
            <th scope="col">Guess</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ label, signal, chosen }) => (
            <tr key={label} aria-current={chosen || undefined}>
              <th scope="row">
                {chosen ? "→ " : ""}
                {label}
              </th>
              <td>{percent(signal.layers[3][first])}</td>
              <td>{percent(signal.layers[3][other])}</td>
              <td>{signal.winner}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
