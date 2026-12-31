import { useMemo, useRef, type KeyboardEvent } from "react";
import { score } from "../../brain/network";
import { mask, same, type Finding, type Source, type Square } from "./cover";
import { Miniature } from "./Paper";

// Each cell is a possible top-left corner. Use one tab stop for the whole
// figure and keep a second, registered view next to the local score on phones.
export function SpotMap({
  source,
  spots,
  current,
  choose,
}: {
  source: Source;
  spots: Finding[];
  current: Square | null;
  choose: (at: Finding) => void;
}) {
  const side = spots[0].size;
  const n = 13 - side;
  const w = source.original.winner;
  const map = useRef<HTMLDivElement>(null);
  const at = spots.find((s) => current && same(s, current));
  const pixels = useMemo(() => at && mask(source, at).pixels, [source, at]);
  const index = (s: Square) => s.row * n + s.col;
  const origin = at ?? spots[0];
  function arrow(e: KeyboardEvent, from: Finding) {
    const delta: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -n,
      ArrowDown: n,
    };
    const step = delta[e.key];
    if (!step) return;
    e.preventDefault();
    for (let i = index(from) + step; i >= 0 && i < n * n; i += step) {
      const next = spots.find((s) => index(s) === i);
      if (next) {
        choose(next);
        const tile = map.current?.querySelector<HTMLButtonElement>(
          `[data-spot="${i}"]`,
        );
        tile?.focus({ preventScroll: true });
        tile?.scrollIntoView({ block: "nearest", behavior: "instant" });
        break;
      }
    }
  }
  return (
    <div className="es-atlas">
      <p>
        <strong>
          Try every {side} × {side} spot.
        </strong>{" "}
        Each mark is a top-left corner. A dot keeps {w}. A number shows the new
        guess. Blank spots don’t qualify.
      </p>
      <div
        className="es-chart"
        ref={map}
        role="group"
        aria-label="Test a position. Use arrow keys to move."
        style={{
          gridTemplateColumns: `repeat(${n},1fr)`,
          gridTemplateRows: `repeat(${n},1fr)`,
          maxWidth: n * 38,
        }}
      >
        {spots.map((s) => (
          <button
            key={index(s)}
            data-spot={index(s)}
            data-flip={s.winner !== w}
            style={{ gridRow: s.row + 1, gridColumn: s.col + 1 }}
            aria-pressed={s === at}
            aria-label={`Row ${s.row + 1}, column ${s.col + 1}, AI reads ${s.winner}`}
            tabIndex={s === origin ? 0 : -1}
            onClick={() => choose(s)}
            onKeyDown={(e) => arrow(e, s)}
          >
            {s.winner === w ? "·" : s.winner}
          </button>
        ))}
      </div>
      <div className="es-mapread" role="status">
        {at && pixels ? (
          <>
            <Miniature pixels={pixels} square={at} />
            <span>
              Row {at.row + 1}, column {at.col + 1}
              <br />
              AI reads {at.winner} at {score(at.top)}
            </span>
          </>
        ) : (
          "Choose a spot to place the square."
        )}
      </div>
    </div>
  );
}
