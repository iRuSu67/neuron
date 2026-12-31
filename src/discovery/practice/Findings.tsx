import { memo, useMemo, useState } from "react";
import { Undo2 } from "lucide-react";
import { score } from "../../brain/network";
import {
  mask,
  same,
  type Finding,
  type Report,
  type Source,
  type Square,
} from "./cover";
import { Miniature } from "./Paper";
import { SpotMap } from "./Map";

export const dimension = (size: number) => size + " × " + size;

function Proof({
  report,
  source,
  reveal,
  selected,
  choose,
}: Omit<Props, "undo" | "matched">) {
  const [open, toggle] = useState(false);
  const { tested, sizes, minimum, chosen, control } = report;
  const n = sizes.at(-1)!;
  const locations = sizes.reduce((sum, item) => sum + (13 - item.size) ** 2, 0);
  return (
    <details
      className="es-proof"
      onToggle={(e) => toggle(e.currentTarget.open)}
    >
      <summary>
        How do we know? · {tested} valid {tested === 1 ? "test" : "tests"}
      </summary>
      <p>
        On this 12 × 12 grid, we tried every spot, smallest side first. Each
        test hides some ink and leaves 10 or more inked cells. Faint ink counts.
      </p>
      <table>
        <caption>
          {locations} positions checked · {locations - tested} skipped by that
          rule
        </caption>
        <thead>
          <tr>
            <th>Square</th>
            <th>Valid</th>
            <th>Guess changed</th>
          </tr>
        </thead>
        <tbody>
          {sizes.map((stat) => (
            <tr key={stat.size}>
              <th scope="row">{dimension(stat.size)}</th>
              <td>{stat.valid}</td>
              <td>{stat.flips}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {minimum && (
        <p>
          We stopped after all {n.valid} valid spots at {dimension(minimum)}.{" "}
          {n.flips === 1
            ? "Only one worked."
            : `All ${n.flips} that worked count equally.`}
        </p>
      )}
      {open && reveal && minimum && (
        <SpotMap
          source={source}
          spots={report.spots}
          current={selected}
          choose={choose}
        />
      )}
      {minimum && (
        <p>
          We pick the lowest unrounded score for {source.original.winner} among
          changed guesses. Ties go to the top row first, then leftmost column.
        </p>
      )}
      {reveal && chosen && (
        <p>
          The suggested cover starts at row {chosen.row + 1}, column{" "}
          {chosen.col + 1}, counting from 1 at the top left.{" "}
          {control &&
            "Its partner keeps the guess and hides the closest amount of ink, measured by adding up cell darkness."}
        </p>
      )}
      <p>
        Each cover sets just those cells to zero. The same AI reads the rest. A
        drop tells us what happened in this test. Other areas can matter too,
        and a big square may confuse a person as well.
      </p>
    </details>
  );
}

type Props = {
  report: Report;
  source: Source;
  reveal: boolean;
  matched: boolean;
  selected: Square | null;
  choose: (at: Finding) => void;
  undo: () => void;
};

const Spot = memo(function Spot({
  source,
  at,
  selected,
  choose,
}: {
  source: Source;
  at: Finding;
  selected: boolean;
  choose: Props["choose"];
}) {
  const pixels = useMemo(() => mask(source, at).pixels, [source, at]);
  const w = source.original.winner;
  return (
    <button
      className="es-spot"
      aria-pressed={selected}
      onClick={() => choose(at)}
    >
      <Miniature pixels={pixels} square={at} />
      <span>
        {at.winner === w ? "Stays" : "Becomes"} {at.winner}
        <span>
          {w} scores {score(at.score)}
        </span>
      </span>
    </button>
  );
});

export function Findings({
  report,
  source,
  reveal,
  selected,
  choose,
  undo,
  matched,
}: Props) {
  const { minimum, chosen, control, tested } = report;
  const w = source.original.winner;
  const changed = chosen?.score !== source.original.layers[3][w];
  return (
    <div className="es-findings">
      <div role="status">
        {minimum ? (
          <p>
            <strong>{dimension(minimum)} is the smallest.</strong>{" "}
            {!reveal
              ? matched
                ? "You found a spot by hand. See what the search picked."
                : "Try that size by hand, or reveal a spot."
              : control
                ? "Same size, different spots. Switch between them to compare."
                : "Every valid spot at this size changed the guess."}
          </p>
        ) : tested ? (
          <p>
            <strong>
              Still {w} in all {tested} tests.
            </strong>{" "}
            {!changed
              ? "Even its score held."
              : reveal
                ? "We picked the biggest score change."
                : "Reveal the biggest score change."}{" "}
            Try a different drawing.
          </p>
        ) : (
          <p>
            <strong>No cover qualifies.</strong> You have exactly 10 inked
            cells. Hiding even one leaves too few. Add a stroke or try the
            sample.
          </p>
        )}
      </div>
      {chosen &&
        (!reveal ? (
          <button className="es-action" onClick={() => choose(chosen)}>
            {matched ? "Compare placements" : "Reveal the spot"}
          </button>
        ) : (
          <>
            <div className="es-cover-pair">
              {[chosen, ...(control ? [control] : [])].map((at) => (
                <Spot
                  key={at.winner}
                  source={source}
                  at={at}
                  selected={!!selected && same(at, selected)}
                  choose={choose}
                />
              ))}
            </div>
            <button className="es-text" onClick={undo}>
              <Undo2 size={17} />
              Undo reveal
            </button>
          </>
        ))}
      <Proof
        report={report}
        source={source}
        reveal={reveal}
        selected={selected}
        choose={choose}
      />
    </div>
  );
}
