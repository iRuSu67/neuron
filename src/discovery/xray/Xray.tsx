import {
  memo,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Undo2,
  X,
} from "lucide-react";
import type { Model } from "../story";
import type { Reading } from "../shift";
import { compare, intervene, observed, type Comparison } from "./decision";
import { Network, Scores } from "./Network";
import { follow, TraceDetails, type Trace } from "./Trace";
import { clue, color, id, level, score, verdict, type View } from "./readout";
import "./xray.css";

type Props = {
  model: Model;
  disabled: number[];
  first: Reading;
  second: Reading;
  centered: boolean;
  kept: number;
  target: number;
  training: ReactNode;
};

export function Xray(props: Props) {
  const [open, show] = useState(false);
  const launch = useRef<HTMLButtonElement>(null);
  const { first, second } = props;
  const changed =
    first.winner !== second.winner && second.winner >= 0 && first.winner >= 0;
  return (
    <>
      <button
        ref={launch}
        className="xr-launch"
        aria-haspopup="dialog"
        onClick={() => show(true)}
      >
        {changed ? "Why did it change?" : "Compare signals"}{" "}
        <ArrowUpRight size={16} aria-hidden="true" />
      </button>
      {open &&
        createPortal(
          <Exhibit
            {...props}
            leave={() => {
              show(false);
              launch.current?.focus({ preventScroll: true });
            }}
          />,
          // Reuse React's existing delegated events without nesting the
          // modal inside the position bench's live status region.
          document.getElementById("root")!,
        )}
    </>
  );
}

function Exhibit({
  model,
  first,
  second,
  disabled,
  leave,
  ...props
}: Props & { leave: () => void }) {
  const [visible, markVisible] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const c = useMemo(
    () => compare(model, first.pixels, second.pixels, disabled),
    [model, first, second, disabled],
  );
  useLayoutEffect(() => {
    const el = dialog.current!;
    el.showModal();
    markVisible(true);
    title.current?.focus({ preventScroll: true });
    return () => el.close();
  }, []);
  function close() {
    dialog.current?.close();
    leave();
  }
  return (
    <dialog
      className="xr"
      ref={dialog}
      aria-labelledby="xr-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
    >
      <div className="xr-sheet">
        <header>
          <h2 id="xr-title" tabIndex={-1} ref={title}>
            {!c
              ? "No ink to compare"
              : c.a.winner === c.p
                ? "Why did " + c.p + " stay ahead?"
                : "Why did " + c.a.winner + " become " + c.p + "?"}
          </h2>
          <button onClick={close} aria-label="Close signal view">
            <X size={20} aria-hidden="true" /> Close
          </button>
        </header>
        {visible &&
          (c ? (
            <Experiment key={disabled.join(",")} c={c} {...props} />
          ) : (
            <div className="xr-blank">
              <p>
                The whole mark is outside the grid. Move it back a few squares
                to compare two guesses.
              </p>
              <button className="primary" onClick={close}>
                Back to position test
              </button>
            </div>
          ))}
      </div>
    </dialog>
  );
}

// Group identical intensities into a single SVG path. No quantization or
// extra pass through the classifier, and resizing preserves the same pixels.
function pixels(input: readonly number[]) {
  const paths = new Map<number, string>();
  input.forEach((v, i) => {
    paths.set(
      v,
      (paths.get(v) ?? "") +
        `M${(i % 12) * 10 + 0.5} ${Math.floor(i / 12) * 10 + 0.5}h9v9h-9Z`,
    );
  });
  return Array.from(paths, ([v, d]) => (
    <path
      key={v}
      d={d}
      fill={v ? "currentColor" : "#293d54"}
      opacity={v ? 0.13 + 0.87 * v : 0.65}
    />
  ));
}

const ReadingButton = memo(function ReadingButton({
  c,
  name,
  first,
  shown,
  select,
  target,
  trace,
}: {
  c: Comparison;
  name: string;
  first: boolean;
  shown: boolean;
  select: (v: View) => void;
  target: number;
  trace: Trace;
}) {
  const ref = first ? c.a : c.b;
  const letter = first ? "A" : "B";
  const value = score(ref.layers[3][ref.winner]);
  const marks = trace.branches.map((t) => t.changes[0]?.i);
  return (
    <button
      className="xr-input"
      aria-label={`View ${letter}, ${name}, guess ${ref.winner}, ${value}`}
      aria-pressed={shown}
      onClick={() => select(letter)}
      style={{ "--tone": color(ref.winner, target) } as CSSProperties}
    >
      <span>
        {letter} · {name}
      </span>
      <svg viewBox="0 0 120 120" aria-hidden="true">
        {pixels(ref.layers[0])}
        {marks.map(
          (i, k) =>
            i != null && (
              <rect
                key={k}
                x={(i % 12) * 10}
                y={Math.floor(i / 12) * 10}
                width={10}
                height={10}
                fill="none"
                stroke="#fff"
                strokeWidth={k === 0 ? 2 : 1.3}
              />
            ),
        )}
      </svg>
      <span className="xr-measured">
        <b>{ref.winner}</b> {value}
      </span>
    </button>
  );
});

function Experiment({
  c,
  centered,
  kept,
  target,
  training,
}: {
  training: ReactNode;
  c: Comparison;
  centered: boolean;
  kept: number;
  target: number;
}) {
  const [i, choose] = useState(c.suggested ?? 0);
  const [override, set] = useState<number | null>(null);
  const [details, expand] = useState(false);
  const [view, see] = useState<View>("B");
  const trace = useMemo(() => follow(c, i), [c, i]);
  const a = c.a.layers[2][i],
    b = c.b.layers[2][i],
    off = c.terms[i].off;
  const r = useMemo(
    () => (override === null ? observed(c) : intervene(c, i, override)),
    [c, override, i],
  );
  const shown = view === "edit" ? r : observed(c, view === "A");
  const value = r.levels[i],
    max = c.scale[2];
  const label = centered ? "Centered" : "Moved";
  const tied =
    shown.scores.filter((x) => x === shown.scores[shown.winner]).length > 1;
  const pick = useCallback(
    (j: number) => {
      if (i === j) return;
      choose(j);
      set(null);
      see("B");
    },
    [i],
  );
  function edit(v: number) {
    if (off) return;
    set(v === b ? null : v);
    see(v === b ? "B" : "edit");
  }
  const result = verdict(c, i, r);
  const muted = c.b.disabled.length;
  return (
    <>
      <div className="xr-dark">
        <p className="xr-clue">{clue(c, i)}</p>
        <div className="xr-field">
          <div
            className="xr-pair"
            role="group"
            aria-label="Compare the two measured readings"
          >
            <ReadingButton
              c={c}
              name={centered ? "Moved" : "Original"}
              first
              shown={view === "A"}
              select={see}
              target={target}
              trace={trace}
            />
            <ReadingButton
              c={c}
              name={label}
              first={false}
              shown={view === "B"}
              select={see}
              target={target}
              trace={trace}
            />
          </div>
          <Network
            c={c}
            trace={trace}
            view={view}
            shown={shown}
            pick={pick}
            edit={edit}
            value={value}
            target={target}
          />
          <Scores c={c} view={view} shown={shown} target={target} />
        </div>
        <div className="xr-key" aria-live="polite">
          <span>
            {r.edited && kept === 1 && !muted
              ? "A & B measured"
              : kept < 1
                ? score(1 - kept) + " clipped"
                : "All ink kept"}
            {muted > 0 ? " · " + muted + " off" : ""}
          </span>
          <div className="xr-legend">
            <span className="xr-stages">32 → 16 signals</span>
            <span>
              <i /> A ring <i /> B disc
            </span>
            <span className="xr-drag">
              {off ? "Switched off" : "Signal " + id(i)}
            </span>
          </div>
          <b>
            {tied
              ? "Tie · lowest wins"
              : (view === "edit" ? "Edit" : view) + " scores"}
          </b>
        </div>
      </div>
      <div className="xr-dock">
        <div
          className="xr-test"
          role="group"
          aria-label="Test one signal on B. Choosing a different one resets your edit."
        >
          <div className="xr-line">
            <div className="xr-picker">
              <button
                aria-label="Previous signal"
                onClick={() => pick((i + 15) % 16)}
              >
                <ChevronLeft size={18} />
              </button>
              <select
                aria-label="Signal to test"
                value={i}
                onChange={(e) => pick(+e.target.value)}
              >
                {c.terms.map((t) => (
                  <option
                    key={t.i}
                    value={t.i}
                    aria-label={
                      "Signal " +
                      id(t.i) +
                      (t.off
                        ? ", off"
                        : t.i === c.suggested
                          ? ", suggested"
                          : "")
                    }
                  >
                    Signal {id(t.i)}
                  </option>
                ))}
              </select>
              <button
                aria-label="Next signal"
                onClick={() => pick((i + 1) % 16)}
              >
                <ChevronRight size={18} />
              </button>
            </div>
            <div className="xr-levels">
              A <b>{level(a)}</b> → B <b>{level(b)}</b>
            </div>
          </div>
          <div className="xr-range">
            <div className="xr-slider">
              <div>
                <i style={{ left: (100 * a) / max + "%" }} />
                <i style={{ left: (100 * b) / max + "%" }} />
              </div>
              <input
                type="range"
                min="0"
                max={max}
                step="any"
                value={value}
                disabled={off}
                aria-label={"Signal " + id(i) + " strength on B"}
                aria-valuetext={level(value) + " on B"}
                style={{ "--fill": (100 * value) / max + "%" } as CSSProperties}
                onChange={(e) => edit(Number(e.currentTarget.value))}
                onKeyDown={(e) => {
                  const steps: Record<string, number> = {
                    ArrowLeft: -0.1,
                    ArrowRight: 0.1,
                    ArrowUp: 0.1,
                    ArrowDown: -0.1,
                    PageUp: 1,
                    PageDown: -1,
                  };
                  if (e.key in steps || e.key === "Home" || e.key === "End") {
                    e.preventDefault();
                    edit(
                      e.key === "Home"
                        ? 0
                        : e.key === "End"
                          ? max
                          : Math.max(0, Math.min(max, value + steps[e.key])),
                    );
                  }
                }}
              />
            </div>
            <b>{off ? "Off" : level(value)}</b>
          </div>
          <div className="xr-actions">
            <button
              className="primary"
              disabled={off || value === a}
              onClick={() => edit(a)}
            >
              Restore this signal
            </button>
            <button disabled={off || value === 0} onClick={() => edit(0)}>
              Mute
            </button>
            <button disabled={!r.edited} onClick={() => edit(b)}>
              <Undo2 size={16} aria-hidden="true" /> Undo
            </button>
          </div>
          <p className="xr-hint">
            {r.edited ? (
              training ? (
                <>This edit is temporary. {training}</>
              ) : (
                "Undo or a new signal returns to measured B."
              )
            ) : off ? (
              "Use the arrows to inspect the other signals."
            ) : (
              "Pick a middle dot. Turn the rim or drag the slider."
            )}
          </p>
        </div>
        <div className="xr-live" aria-live="polite" aria-atomic="true">
          <div className="xr-result">
            <b key={r.winner}>{r.winner}</b>
            <div>
              <strong>{score(r.scores[r.winner])}</strong>
              <span>
                {r.edited
                  ? "B · Output recalculated"
                  : "B · " + label + " guess"}
              </span>
            </div>
            {r.edited && view !== "edit" && (
              <button onClick={() => see("edit")}>View edit</button>
            )}
          </div>
          <p>
            {off
              ? c.suggested === null
                ? "All 16 signals are off. Only the output biases decide."
                : "Choose an enabled signal. Your switches stay off."
              : view === "A"
                ? "You’re viewing A. The controls always change B, with its ink held still."
                : view === "B" && r.edited
                  ? "You’re viewing the measured B. View edit to follow your result."
                  : result}
          </p>
        </div>
      </div>
      <details
        className="xr-details"
        onToggle={(e) => expand(e.currentTarget.open)}
      >
        <summary>Trace the signal &amp; see the math</summary>
        {details && <TraceDetails c={c} trace={trace} r={r} />}
      </details>
    </>
  );
}
