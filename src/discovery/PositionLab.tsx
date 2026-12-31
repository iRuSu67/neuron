import {
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Download,
  Move,
  Link2,
  RotateCcw,
  Scan,
  Undo2,
} from "lucide-react";
import { examples, raster } from "../model";
import type { Model } from "./story";
import type { AtlasInput } from "../brain/Brain";
import { percent } from "./understand/compare";
import {
  caseLink,
  groups,
  totals,
  type PositionStart,
  firstChange,
  offset,
  origin,
  radius,
  report,
  side,
  survey,
  toCSV,
  type Placement,
  type Reading,
  type Report,
} from "./shift";
import "./position.css";
import { Xray } from "./xray/Xray";

function position({ x, y }: Placement) {
  return (
    [
      x && Math.abs(x) + (x > 0 ? " right" : " left"),
      y && Math.abs(y) + (y > 0 ? " down" : " up"),
    ]
      .filter(Boolean)
      .join(", ") || "No move"
  );
}
const clamp = (n: number) => Math.max(-radius, Math.min(radius, n));

function Raster({ reading }: { reading: Reading }) {
  return (
    <svg viewBox="0 0 240 240" aria-hidden="true">
      {reading.pixels.map((value, i) => (
        <rect
          key={i}
          x={(i % 12) * 20 + 1}
          y={Math.floor(i / 12) * 20 + 1}
          rx="1.6"
          width="18"
          height="18"
          fill={value ? "currentColor" : "#233349"}
          opacity={value ? 0.13 + 0.87 * value : 0.64}
        />
      ))}
    </svg>
  );
}

function Guess({ reading }: { reading: Reading }) {
  if (reading.winner < 0) return <div className="pos-score">No ink</div>;
  return (
    <div className="pos-score">
      <b>{reading.winner}</b>
      <span>
        AI guess<small>{percent(reading.score)} score</small>
      </span>
    </div>
  );
}

function CaseLink({ hash }: { hash: string }) {
  const [state, setState] = useState<"idle" | "copied" | "manual">("idle");
  const address = new URL(
    location.protocol === "file:"
      ? "https://irusu67.github.io/neuron/"
      : location.origin + location.pathname,
  );
  address.hash = hash;
  return state === "manual" ? (
    <input
      className="pos-copy"
      value={address.href}
      aria-label="Link to this position"
      readOnly
      autoFocus
      onFocus={(e) => e.target.select()}
    />
  ) : (
    <button
      className="pos-link"
      aria-live="polite"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(address.href);
          setState("copied");
        } catch {
          setState("manual");
        }
      }}
    >
      <Link2 size={16} />
      {state === "copied" ? "Copied" : "Copy link"}
    </button>
  );
}

// Only built-in examples can leave this page. Replace the existing history
// entry just before navigation so Back returns to the actual pose, even
// after several drags. A modified click must leave the current tab alone.
function TrainLink({
  hash,
  fromSignal = false,
}: {
  hash: string;
  fromSignal?: boolean;
}) {
  return (
    <a
      className={fromSignal ? "xr-train" : "rt-link"}
      aria-label={fromSignal ? undefined : "Train a copy"}
      title="Compare two copies on the raw move before centering"
      href={hash.replace("#digits/shift/", "#digits/retrain/")}
      onClick={(e) => {
        if (
          e.defaultPrevented ||
          e.metaKey ||
          e.ctrlKey ||
          e.altKey ||
          e.shiftKey ||
          e.button !== 0
        )
          return;
        try {
          history.replaceState(history.state, "", hash);
        } catch {
          // Some file viewers block replaceState. The anchor still works.
        }
      }}
    >
      {fromSignal
        ? hash.endsWith("/centered")
          ? "Train on the raw move →"
          : "Train two copies →"
        : "Train a copy"}
    </a>
  );
}

function Bench({
  model,
  disabled,
  grid,
  target,
  known,
  initial,
  digit,
  centeredAtStart,
}: {
  model: Model;
  disabled: number[];
  grid: Placement[];
  target: number;
  known: boolean;
  initial: number;
  digit: number;
  centeredAtStart: boolean;
}) {
  const [index, choose] = useState(initial);
  const [on, center] = useState(centeredAtStart);
  const change = useMemo(() => firstChange(grid), [grid]);
  const mode = on ? "centered" : "raw";
  const current = grid[index],
    original = grid[origin].raw,
    read = current[mode];
  const { raw, centered, kept } = current;
  const count = grid.filter((c) => c[mode].winner === target).length;
  const measure = useRef<HTMLDivElement>(null);
  const anchor = useRef({ x: 0, y: 0 });
  const move = (x: number, y: number) => choose(offset(clamp(x), clamp(y)));
  const keys = (e: KeyboardEvent, focus = false) => {
    const { x, y } = current;
    const newIndex = new Map([
      ["ArrowRight", offset(clamp(x + 1), y)],
      ["ArrowLeft", offset(clamp(x - 1), y)],
      ["ArrowUp", offset(x, clamp(y - 1))],
      ["ArrowDown", offset(x, clamp(y + 1))],
      ["Home", origin],
    ]).get(e.key);
    if (newIndex === undefined) return;
    e.preventDefault();
    choose(newIndex);
    if (focus)
      measure.current
        ?.querySelectorAll("button")
        [newIndex].focus({ preventScroll: true });
  };
  function pick(e: PointerEvent<HTMLDivElement>) {
    const { left, top, width, height } =
      e.currentTarget.getBoundingClientRect();
    move(
      Math.floor(((e.clientX - left) * side) / width) - radius,
      Math.floor(((e.clientY - top) * side) / height) - radius,
    );
  }
  const status = !kept
    ? "The entire mark moved out of the frame. Try a smaller move."
    : on
      ? raw.winner === centered.winner
        ? kept === 1
          ? "Centering kept the same guess. Try another move."
          : "Same guess. Centering can’t recover missing ink."
        : "Centering changed " +
          raw.winner +
          " to " +
          centered.winner +
          (known
            ? centered.winner === target
              ? ". That fixed this mistake."
              : raw.winner === target
                ? ". That made it worse."
                : ". Both guesses missed the label."
            : ". You decide which looks right.")
      : index === origin
        ? "Starting position. Use arrow keys or the map to move."
        : original.winner === raw.winner
          ? "The guess held at " + original.winner + ". Try another move."
          : "The guess changed from " +
            original.winner +
            " to " +
            raw.winner +
            ". " +
            (kept === 1
              ? "Every pixel of ink is still here."
              : "Some ink was lost.");
  const caption =
    kept === 1
      ? "All ink kept"
      : kept === 0
        ? "No ink left"
        : percent(1 - kept) + " clipped";
  const reset = index !== origin;
  const hash = caseLink(digit, current, on);
  return (
    <div className="pos-bench">
      <div className="pos-stage">
        <div className="pos-pair">
          {[on ? raw : original, read].map((reading, column) => {
            const moved = column === (on ? 0 : 1);
            return (
              <div
                key={column}
                className={reading.winner === target ? "" : "pos-miss"}
              >
                <h2>
                  {moved ? (
                    <>
                      Moved <Move size={16} aria-hidden="true" />
                    </>
                  ) : on ? (
                    "Centered"
                  ) : (
                    "Original"
                  )}
                </h2>

                <div
                  className={
                    "pos-board" + (moved ? " pos-grab" : on ? " pos-proxy" : "")
                  }
                  tabIndex={moved ? 0 : undefined}
                  role={moved ? "group" : undefined}
                  aria-label={
                    moved
                      ? "Move the digit with the arrow keys. Home returns it to the start."
                      : undefined
                  }
                  onKeyDown={(e) => keys(e)}
                  onPointerDown={(e) => {
                    if ((!on && !moved) || !e.isPrimary || e.button !== 0)
                      return;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    const per = e.currentTarget.clientWidth / 12;
                    anchor.current = {
                      x: e.clientX - current.x * per,
                      y: e.clientY - current.y * per,
                    };
                  }}
                  onPointerMove={(e) => {
                    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
                    const per = e.currentTarget.clientWidth / 12;
                    move(
                      Math.round((e.clientX - anchor.current.x) / per),
                      Math.round((e.clientY - anchor.current.y) / per),
                    );
                  }}
                >
                  <Raster reading={reading} />
                </div>
                <Guess reading={reading} />
              </div>
            );
          })}
          <ArrowRight className="pos-arrow" aria-hidden="true" />
        </div>
        <div className="pos-feedback" role="status" aria-atomic="true">
          <div>
            <strong>{position(current)}</strong>
            <span>{caption}</span>
            <Xray
              key={index + mode}
              model={model}
              disabled={disabled}
              first={on ? raw : original}
              second={read}
              centered={on}
              kept={kept}
              target={target}
              training={hash && <TrainLink hash={hash} fromSignal />}
            />
          </div>
          <p>{status}</p>
        </div>
        <div className="pos-actions">
          <button
            className="primary"
            disabled={!kept && !on}
            onClick={() => center(!on)}
          >
            {on ? <Undo2 size={18} /> : <Scan size={18} />}
            {on ? "Undo centering" : "Try auto-centering"}
          </button>
          {(reset || change !== origin) && (
            <button
              onClick={() => {
                choose(reset ? origin : change);
                center(false);
              }}
            >
              {reset ? <RotateCcw size={16} /> : <Move size={16} />}
              {reset ? "Reset position" : "Find a change"}
            </button>
          )}
          {hash && <CaseLink key={hash} hash={hash} />}
        </div>
      </div>
      <div className="pos-chart">
        <h2>
          Position map <span>{on ? "Centered" : "As moved"}</span>
        </h2>
        <p>
          Tap a square to see that guess. The underline marks the starting
          point.
        </p>
        <div
          className="pos-grid"
          ref={measure}
          role="group"
          aria-label="Position map. Use arrow keys to move one square."
          onKeyDown={(e) => keys(e, true)}
          onPointerDown={(e) => {
            if (!e.isPrimary || e.button !== 0 || e.pointerType === "touch")
              return;
            e.currentTarget.setPointerCapture(e.pointerId);
            pick(e);
          }}
          onPointerMove={(e) => {
            if (
              e.pointerType !== "touch" &&
              e.currentTarget.hasPointerCapture(e.pointerId)
            )
              pick(e);
          }}
        >
          {grid.map((c, i) => {
            const guess = c[mode].winner;
            return (
              <button
                key={i}
                className={
                  (guess === target ? "hit" : guess === -1 ? "empty" : "miss") +
                  (i === origin ? " start" : "")
                }
                tabIndex={index === i ? 0 : -1}
                aria-pressed={index === i}
                onClick={() => choose(i)}
                aria-label={
                  position(c) +
                  ", " +
                  (guess === -1 ? "no ink" : "guess " + guess)
                }
              >
                {guess < 0 ? "–" : guess}
              </button>
            );
          })}
        </div>
        <div className="pos-picked">
          <Raster reading={read} />
          <p>
            {position(current)} · {caption}
            <strong>
              {on ? "Centered" : "As moved"} ·{" "}
              {read.winner < 0 ? "No guess" : "Reads " + read.winner}
            </strong>
          </p>
        </div>
        <div className="pos-legend">
          <span>Reads {target}</span>
          <span>Other guess</span>
        </div>
        <div className="pos-summary">
          <div className="pos-total">
            <b>{count}</b> / {grid.length}{" "}
            {known ? "correct" : "match the first guess"}
          </div>
          {hash && <TrainLink hash={hash} />}
        </div>
      </div>
    </div>
  );
}

function download(rows: Report) {
  const url = URL.createObjectURL(
    new Blob([toCSV(rows)], { type: "text/csv" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "neuron-positions.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function Results({
  rows,
  inspect,
}: {
  rows: Report;
  inspect: (digit: number, index: number) => void;
}) {
  const [group, filter] = useState<keyof typeof groups>(() => {
    const saved = history.state?.positionGroup;
    return typeof saved === "string" && Object.hasOwn(groups, saved)
      ? (saved as keyof typeof groups)
      : "All positions";
  });
  const stats = totals(rows, groups[group]);
  const failures = useMemo(
    () =>
      rows
        .flatMap(({ digit, grid }) =>
          grid.flatMap(({ raw, centered, kept }, index) =>
            raw.winner === digit && centered.winner !== digit
              ? [{ digit, index, kept }]
              : [],
          ),
        )
        .sort((a, b) => b.kept - a.kept),
    [rows],
  );
  const [next, cycle] = useState(0);
  const all = rows.reduce((count, row) => count + row.grid.length, 0);
  return (
    <div className="pos-report">
      <div className="pos-story">
        <h2>Does centering help?</h2>
        <p>
          Ten sample digits at {side * side} positions each, with all neurons
          on. Choose <b>Moved intact</b> to test position without losing a
          stroke.
        </p>
        <div
          className="pos-groups"
          role="group"
          aria-label="Positions to evaluate"
        >
          {(Object.keys(groups) as (keyof typeof groups)[]).map((name) => (
            <button
              key={name}
              aria-pressed={group === name}
              onClick={() => {
                filter(name);
                try {
                  history.replaceState(
                    { ...history.state, positionGroup: name },
                    "",
                  );
                } catch {
                  // Filtering doesn't require write access to history.
                }
              }}
            >
              {name}
            </button>
          ))}
        </div>
        <div aria-live="polite" aria-atomic="true">
          <div
            className="pos-bars"
            aria-label="Correct guesses before and after centering"
          >
            {[
              ["As moved", stats.raw],
              ["Centered", stats.centered],
            ].map(([name, value]) => (
              <div key={name}>
                <span>{name}</span>
                <i>
                  <b
                    style={{ width: (Number(value) * 100) / stats.cases + "%" }}
                  />
                </i>
                <strong>
                  {value} / {stats.cases} right
                </strong>
              </div>
            ))}
          </div>
          <p>
            Centering fixed <b>{stats.fixed}</b>{" "}
            {stats.fixed === 1 ? "mistake" : "mistakes"} and broke{" "}
            <b>{stats.broken}</b> correct{" "}
            {stats.broken === 1 ? "guess" : "guesses"}.
          </p>
        </div>
        {stats.broken > 0 && (
          <button
            onClick={() => {
              const { digit, index } = failures[next];
              inspect(digit, index);
              cycle((next + 1) % failures.length);
            }}
          >
            See where it fails <ArrowRight size={17} />
          </button>
        )}
      </div>
      <div className="pos-method">
        <h2>What changed?</h2>
        <p>
          The model reads a 12 × 12 grid. Moving the ink sends it through
          different weights. Auto-centering moves the remaining ink to the
          middle before the same model runs again.
        </p>
        <p>
          In {totals(rows, groups.Clipped).cases} of {all} positions, part of
          the ink falls outside the grid. These counts describe synthetic digits
          under deliberate shifts. A high score can still be wrong.
        </p>
        <div>
          <button onClick={() => download(rows)}>
            <Download size={16} />
            Download all {all} trials
          </button>
          <a
            href="https://github.com/iRuSu67/neuron/blob/main/docs/POSITION.md"
            target="_blank"
            rel="noopener"
          >
            Method &amp; code <ArrowUpRight size={16} />
          </a>
        </div>
      </div>
    </div>
  );
}

export function PositionLab({
  model,
  trial,
  start,
}: {
  model: Model;
  trial?: AtlasInput;
  start: PositionStart;
}) {
  const rows = useMemo(() => report(model, examples), [model]);
  const active = useMemo(
    () =>
      trial?.ink.length
        ? survey(model, raster(trial.ink), trial.disabled)
        : null,
    [model, trial],
  );
  const sample = trial ? examples.indexOf(trial.ink) : -1;
  const missing = start.digit < 0 && !active;
  const [selection, select] = useState<PositionStart>(
    missing ? { digit: 9, centered: false } : start,
  );
  const { digit, index } = selection;
  const grid = digit < 0 && active ? active : rows[digit].grid;
  const label = digit < 0 ? sample : digit;
  const title = useRef<HTMLHeadingElement>(null);
  const [version, refresh] = useState(0);
  function inspect(digit: number, index?: number) {
    select({ digit, index, centered: true });
    refresh((n) => n + 1);
    title.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
  return (
    <main className="wrap pos-lab">
      <div className="pos-heading">
        <div>
          <a href="#digits">
            <ArrowLeft size={16} /> Digit lab
          </a>
          <h1 ref={title} tabIndex={-1}>
            Can a small move fool the AI?
          </h1>
          <p>
            Drag “Moved” one pixel at a time. When the guess flips, try “Why did
            it change?”
          </p>
        </div>
        <label>
          Test input
          <select
            value={digit}
            onChange={(e) =>
              select({ digit: Number(e.target.value), centered: false })
            }
          >
            {active && (
              <option value={-1}>
                {sample < 0 ? "Your drawing" : "Current " + sample} · Digit lab
              </option>
            )}
            {rows.map((row) => (
              <option key={row.digit} value={row.digit}>
                Sample {row.digit}
              </option>
            ))}
          </select>
        </label>
      </div>
      {missing && digit === 9 && (
        <p className="pos-message">
          Your drawing stays in the original tab. Showing a built-in example
          here.
        </p>
      )}
      {digit < 0 && (
        <p className="pos-message">
          {trial?.disabled.length
            ? trial.disabled.length + " switched off in Digit lab. "
            : "All neurons on. "}
          {grid[origin].raw.pixels.filter(Boolean).length < 10
            ? "This is a partial mark. "
            : ""}
          {label < 0
            ? "Your drawing has no label, so the map compares each guess with the original guess. "
            : ""}
          <a href="#digits">Edit in Digits</a>
        </p>
      )}
      <Bench
        model={model}
        disabled={digit < 0 && trial ? trial.disabled : []}
        digit={digit}
        centeredAtStart={selection.centered}
        key={digit + "-" + version}
        initial={index ?? firstChange(grid)}
        grid={grid}
        target={label >= 0 ? label : grid[origin].raw.winner}
        known={label >= 0}
      />
      <Results rows={rows} inspect={inspect} />
    </main>
  );
}
