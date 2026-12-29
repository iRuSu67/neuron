import { surface } from "../surface";
import { ChevronsLeftRight, Columns2, Link2 } from "lucide-react";
import { compareFrames } from "./trace";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ArrowRight,
  Download,
  FolderOpen,
  Microscope,
  Save,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { maxEpoch, type Run } from "../learning";
import { coordinates, trace } from "./trace";
import {
  runFragment,
  pack,
  unpack,
  openRun,
  serialize,
  readVault,
  vaultKey,
  maxBytes,
  limit,
  type Entry,
} from "./archive";

function Sheet({
  close,
  title,
  children,
}: {
  close: () => void;
  title: string;
  children: ReactNode;
}) {
  const el = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = el.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog className="sheet" ref={el} aria-label={title} onCancel={close}>
      <div className="sheetTitle">
        <h2>{title}</h2>
        <button aria-label="Close panel" onClick={close}>
          <X size={17} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
type ToolProps = { run: Run; rate: number; close: () => void };
function download(entry: Entry) {
  const a = document.createElement("a");
  const url = URL.createObjectURL(
    new Blob([serialize(entry)], { type: "application/json" }),
  );
  a.href = url;
  a.download =
    "neuron-" + entry.config.shape.toLowerCase() + "-" + entry.cursor + ".json";
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}
export function Archive({
  run,
  rate,
  close,
  load,
}: ToolProps & { load: (run: Run, rate: number) => void }) {
  const [name, rename] = useState("");
  const [entries, store] = useState<Entry[]>(() => {
    try {
      return readVault(localStorage.getItem(vaultKey));
    } catch {
      return [];
    }
  });
  const [note, tell] = useState("");
  const [remove, ask] = useState(-1);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const entry = pack(run, rate, name);
  const [url, setUrl] = useState("");
  async function share() {
    const href =
      (location.protocol === "file:"
        ? "https://irusu67.github.io/neuron/"
        : location.origin + location.pathname) + runFragment(entry);
    setUrl(href);
    try {
      await navigator.clipboard.writeText(href);
      tell("Link copied.");
    } catch {
      tell("Select the link above to copy it.");
    }
  }
  const pending = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(pending.current), []);

  function write(next: Entry[]) {
    if (next.length > limit) {
      tell("Your shelf is full. Export a run before deleting it.");
      return;
    }
    try {
      localStorage.setItem(vaultKey, JSON.stringify(next));
      tell(
        next.length > entries.length
          ? "Saved on this device."
          : "Removed from this device.",
      );
      rename("");
      store(next);
      ask(-1);
    } catch {
      tell("Storage unavailable. Download this run as a file instead.");
    }
  }
  const open = (e: Entry) => {
    setBusy(true);
    pending.current = window.setTimeout(() => {
      try {
        load(openRun(e), e.next);
        close();
      } catch {
        tell("Could not rebuild this run.");
        setBusy(false);
      }
    }, 10);
  };
  async function read(file: File) {
    try {
      if (file.size > maxBytes) throw Error();
      const parsed = unpack(await file.text());
      open(parsed);
    } catch {
      tell(
        "Import failed. Select a NEURON v1 JSON file under 16 KB. Your current run is unchanged.",
      );
    }
  }
  return (
    <Sheet title="Saved runs" close={close}>
      <p>
        Save the entire timeline, including the current position and changes in
        learning rate. Opening a run replaces the current session.
      </p>
      <div className="currentRun">
        <label>
          Run name
          <input
            maxLength={48}
            value={name}
            placeholder={entry.name}
            onChange={(e) => rename(e.target.value)}
          />
        </label>
        <div className="toolrow">
          <button
            disabled={busy}
            className="primary"
            onClick={() => write([entry, ...entries])}
          >
            <Save />
            Save run
          </button>
          <button onClick={() => download(entry)}>
            <Download />
            Export JSON
          </button>
          <button disabled={busy} onClick={() => input.current?.click()}>
            <Upload />
            Import
          </button>
          <button onClick={share}>
            <Link2 />
            Share link
          </button>
          <input
            ref={input}
            aria-label="Import training file"
            hidden
            type="file"
            accept=".json,application/json"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) read(file);
            }}
          />
        </div>
        {url && (
          <label className="sharedLink">
            This link includes the training settings and timeline. Your run name
            stays private.
            <input
              type="text"
              readOnly
              aria-label="Shared run URL"
              value={url}
              onFocus={(e) => e.target.select()}
            />
          </label>
        )}
      </div>
      <div className="spread">
        <small>
          On this device · {entries.length}/{limit}
        </small>
        <span role="status">{busy ? "Reconstructing history…" : note}</span>
      </div>
      {entries.length === 0 ? (
        <p className="emptyRun">
          Save a run here or import one from another device.
        </p>
      ) : (
        entries.map((e, i) => (
          <div className="entry" key={i}>
            <div>
              <strong>{e.name}</strong>
              <small>
                {e.config.shape} · {e.cursor}/{e.schedule.length} epochs ·{" "}
                {[2, ...e.config.widths, 1].join(" → ")}
              </small>
            </div>
            {remove === i ? (
              <>
                <button onClick={() => ask(-1)}>Cancel</button>
                <button
                  onClick={() => write(entries.filter((_, j) => i !== j))}
                >
                  Delete
                </button>
              </>
            ) : (
              <>
                <button
                  disabled={busy}
                  aria-label={"Open " + e.name}
                  onClick={() => open(e)}
                >
                  Open
                </button>
                <button
                  aria-label={"Export " + e.name}
                  onClick={() => download(e)}
                >
                  <Download />
                </button>
                <button aria-label={"Remove " + e.name} onClick={() => ask(i)}>
                  <Trash2 />
                </button>
              </>
            )}
          </div>
        ))
      )}
    </Sheet>
  );
}
const number = (n: number) =>
  n === 0 ? "0" : Math.abs(n) < 0.0001 ? n.toExponential(3) : n.toFixed(6);
export function Trace({
  run,
  rate,
  close,
  step,
  unit,
}: ToolProps & {
  step: () => void;
  unit: { layer: number; index: number } | null;
}) {
  const coords = useMemo(() => coordinates(run.net), [run.net]);
  const frame = run.history[run.cursor];
  const [idx, setIdx] = useState(() => {
    const options = unit
      ? coords.filter((c) => c.layer === unit.layer && c.unit === unit.index)
      : coords;
    return options.reduce((a, b) =>
      Math.abs(frame.gradient[a.index]) >= Math.abs(frame.gradient[b.index])
        ? a
        : b,
    ).index;
  });
  const t = useMemo(
    () => trace(run, frame, idx, rate),
    [frame, run, idx, rate],
  );
  const [point, choose] = useState<number | null>(null);
  const selected =
    point ??
    t.parts.reduce(
      (k, v, i) => (Math.abs(v) > Math.abs(t.parts[k]) ? i : k),
      0,
    );
  const max = Math.max(1e-15, ...t.parts.map(Math.abs));
  const p = run.data[selected];
  return (
    <Sheet title="Gradient microscope" close={close}>
      <div className="traceTop">
        <label>
          Connection
          <select
            aria-label="Connection"
            value={idx}
            onChange={(e) => {
              setIdx(+e.target.value);
              choose(null);
            }}
          >
            {coords.map((c) => (
              <option key={c.index} value={c.index}>
                {c.from} → {c.to}
              </option>
            ))}
          </select>
        </label>
        <span>
          Epoch {run.cursor} · Adam · {rate}
        </span>
      </div>
      <p>
        Each training point pushes this parameter in a direction. Tap a point to
        see its share of the batch gradient. Size shows magnitude.
      </p>
      <div className="contributions">
        <svg
          viewBox="0 0 300 220"
          role="img"
          aria-label="Contribution of each training point to the gradient"
        >
          <path
            d="M150 0V220M0 110H300"
            stroke="#31435b"
            strokeDasharray="3 4"
          />
          {run.data.map(({ x, y }, i) => (
            <circle
              key={i}
              cx={150 + x * 143}
              cy={110 - y * 103}
              r={2.4 + 4.7 * Math.sqrt(Math.abs(t.parts[i]) / max)}
              stroke={i === selected ? "white" : "#0b1523"}
              strokeWidth={i === selected ? 2 : 1}
              fill={
                t.parts[i] === 0
                  ? "#455470"
                  : t.parts[i] > 0
                    ? "#5ee5f5"
                    : "#ffac65"
              }
              onClick={() => choose(i)}
            >
              <title>
                Point {i + 1} · {number(t.parts[i])}
              </title>
            </circle>
          ))}
        </svg>
        <div>
          <div className="legend">
            <span>Positive</span>
            <span>Negative</span>
          </div>
          <label>
            Point {selected + 1} · Class {p.label ? "B" : "A"}
            <input
              type="range"
              min="1"
              max={run.data.length}
              value={selected + 1}
              onChange={(e) => choose(+e.target.value - 1)}
            />
          </label>
          <small>Contribution</small>
          <b>{number(t.parts[selected])}</b>
          <small>Sum of {t.parts.length} contributions</small>
          <b>{number(frame.gradient[idx])}</b>
        </div>
      </div>
      <div className="derivatives">
        <div>
          <small>Weight now</small>
          <b>{number(frame.w[idx])}</b>
        </div>
        <div>
          <small>Adam update</small>
          <b>{number(t.after - frame.w[idx])}</b>
        </div>
        <div>
          <small>Next weight</small>
          <b>{number(t.after)}</b>
        </div>
      </div>
      <details>
        <summary>Numerical check · error {number(t.error)}</summary>
        <p>
          Moving the weight by ±{t.epsilon} gives a numerical slope of{" "}
          {number(t.numeric)}. Backpropagation gives{" "}
          {number(frame.gradient[idx])}. Near a ReLU corner these may disagree.
        </p>
        <p>
          Adam uses moving averages of the gradient and its square. Their next
          values are {number(t.m)} and {number(t.v)} before bias correction.
        </p>
      </details>
      <button
        className="primary"
        disabled={run.cursor >= maxEpoch}
        onClick={step}
      >
        {run.cursor < maxEpoch ? "Apply one step" : "Epoch limit reached"}
        <ArrowRight />
      </button>
      {run.cursor < run.history.length - 1 && (
        <p>Applying a step replaces the remaining timeline.</p>
      )}
    </Sheet>
  );
}
export const tools = [
  { id: "archive", title: "Saved runs", Icon: FolderOpen },
  { id: "gradient", title: "Trace gradient", Icon: Microscope },
  { id: "compare", title: "Compare", Icon: Columns2 },
] as const;

function Layer({ run, index, cut }: { run: Run; index: number; cut?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    surface(
      canvas.current!.getContext("2d")!,
      run,
      run.history[index],
      null,
      -2.42,
    );
  }, [run, index]);
  return (
    <canvas
      ref={canvas}
      width={1000}
      height={620}
      style={
        cut === undefined
          ? undefined
          : { clipPath: "inset(0 " + (100 - cut) + "% 0 0)" }
      }
    />
  );
}
export function Compare({ run, close }: { run: Run; close: () => void }) {
  const last = run.history.length - 1;
  const [left, a] = useState(0);
  const [right, b] = useState(run.cursor || last);
  const [cut, slide] = useState(50);
  const c = useMemo(
    () => compareFrames(run, run.history[left], run.history[right]),
    [run, left, right],
  );
  const bar = (
    side: string,
    idx: number,
    accuracy: number,
    choose: (index: number) => void,
  ) => (
    <label>
      {side} · Epoch {idx}
      <strong>{(accuracy * 100).toFixed(1)}%</strong>
      <input
        aria-label={side + " epoch"}
        type="range"
        value={idx}
        min="0"
        max={last}
        onChange={(e) => choose(+e.target.value)}
      />
    </label>
  );
  return (
    <Sheet title="Compare epochs" close={close}>
      <p>
        Slide the divider to reveal each decision surface. Change either epoch
        to compare accuracy on the same {c.n} validation points.
      </p>
      <div className="splitScene" role="group" aria-label="Decision surfaces">
        <Layer run={run} index={right} />
        <Layer run={run} index={left} cut={cut} />
        <div style={{ left: cut + "%" }}>
          <ChevronsLeftRight />
        </div>
        <b>Epoch {left}</b>
        <b>Epoch {right}</b>
        <input
          type="range"
          min="0"
          max="100"
          value={cut}
          aria-label="Reveal left surface"
          onChange={(e) => slide(+e.target.value)}
        />
      </div>
      <div className="compareSliders">
        {bar("Left", left, c.left, a)}
        {bar("Right", right, c.right, b)}
      </div>
      <div className="derivatives">
        <div>
          <small>Now correct</small>
          <b>+{c.fixed}</b>
        </div>
        <div>
          <small>Now wrong</small>
          <b>−{c.lost}</b>
        </div>
        <div>
          <small>Net change</small>
          <b>
            {c.fixed > c.lost ? "+" : ""}
            {c.fixed - c.lost} / {c.n}
          </b>
        </div>
      </div>
      {!last && <p>Train at least one step to compare two different epochs.</p>}
    </Sheet>
  );
}
