import { Teach } from "./playground/Teach";
import { Archive, Trace, Compare } from "./studio/Tools";
import { rates, parseShared, openRun, sharedPrefix } from "./studio/archive";
import { surface, type Pin } from "./surface";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bookmark,
  Maximize2,
  Minimize2,
  FolderOpen,
  Microscope,
  Columns2,
  Undo2,
  RotateCw,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  FastForward,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipBack,
  StepForward,
  X,
} from "lucide-react";
import {
  dataset,
  evaluate,
  forward,
  makeRun,
  maxEpoch,
  scratch,
  seek,
  settings,
  train,
  type Config,
  type Frame,
  type Run,
  type Net,
  type Shape,
} from "./learning";
type Unit = { layer: number; index: number };
type Probe = { x: number; y: number };
const presets: Shape[] = ["Spirals", "XOR", "Rings", "Moons"];
const unitName = ({ layer, index }: Unit) => "L" + layer + " · N" + (index + 1);
const pct = (v: number) => (v * 100).toFixed(1) + "%";
const color = (v: number) => (v >= 0.5 ? "#ffb565" : "#55edff");
const tone = (v: number) => (v >= 0 ? "var(--positive)" : "var(--negative)");
const instructions: Record<Shape, string> = {
  Spirals: "Teach a network to separate two interlocking spirals.",
  Moons: "Train a network to tell two crescent shapes apart.",
  XOR: "Find a boundary that groups opposite corners together.",
  Rings: "Train a network to distinguish the inner ring from the outer one.",
};
function drawField(
  c: HTMLCanvasElement,
  run: Run,
  f: Frame,
  unit: Unit | null,
  probe: Probe,
) {
  const { net, data } = run;
  const ctx = c.getContext("2d")!,
    w = c.width,
    h = c.height;
  const a = scratch(net);
  const W = 205,
    H = 126;
  const tile = document.createElement("canvas");
  tile.width = W;
  tile.height = H;
  const g = tile.getContext("2d")!,
    img = g.createImageData(W, H);
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const z = forward(
        net,
        f.w,
        (2 * (i + 0.5)) / W - 1,
        1 - (2 * (j + 0.5)) / H,
        a,
      );
      const field = unit ? a[unit.layer][unit.index] : z;
      const mag = Math.abs(Math.tanh(field * (unit ? 1 : 1 / 6)));
      const band = (0.5 + 0.5 * Math.cos(mag * 9 * Math.PI)) ** 7;
      const light = 0.09 + mag * 0.79 + band * 0.16;
      const hue =
        unit && field === 0
          ? [30, 40, 54]
          : field > 0
            ? [138, 62, 23]
            : [2, 97, 128];
      const k = (j * W + i) * 4;
      img.data[k] = 10 + hue[0] * light;
      img.data[k + 1] = 18 + hue[1] * light;
      img.data[k + 2] = 33 + hue[2] * light;
      img.data[k + 3] = 255;
    }
  g.putImageData(img, 0, 0);
  ctx.drawImage(tile, 0, 0, w, h);
  ctx.lineWidth = 1;
  for (let i = 1; i < 20; i++) {
    ctx.strokeStyle = i === 10 ? "#e1faff52" : "#e1faff12";
    ctx.beginPath();
    ctx.moveTo((i * w) / 20, 0);
    ctx.lineTo((i * w) / 20, h);
    ctx.moveTo(0, (i * h) / 20);
    ctx.lineTo(w, (i * h) / 20);
    ctx.stroke();
  }
  for (const p of data) {
    const x = (1 + p.x) * w * 0.5,
      y = (1 - p.y) * h * 0.5,
      r = 7;
    ctx.beginPath();
    if (p.label) ctx.roundRect(x - r, y - r, 2 * r, 2 * r, 3);
    else ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.strokeStyle = "#051120";
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = color(p.label);
    ctx.fill();
    ctx.strokeStyle = "#ffffffba";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  const x = ((1 + probe.x) * w) / 2,
    y = ((1 - probe.y) * h) / 2;
  ctx.beginPath();
  ctx.arc(x, y, 16, 0, Math.PI * 2);
  ctx.moveTo(x - 26, y);
  ctx.lineTo(x + 26, y);
  ctx.moveTo(x, y - 26);
  ctx.lineTo(x, y + 26);
  ctx.strokeStyle = "white";
  ctx.lineWidth = 2;
  ctx.stroke();
}
function Field({
  expanded,
  onExpand,
  run,
  f,
  unit,
  probe,
  setProbe,
  inspect,
}: {
  expanded: boolean;
  onExpand: () => void;
  run: Run;
  f: Frame;
  unit: Unit | null;
  probe: Probe;
  setProbe: (p: Probe) => void;
  inspect: (u: Unit | null) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [three, dim] = useState(true);
  const [angle, turn] = useState(-2.42);
  const drag = useRef<{ x: number; y: number; a: number } | null>(null);
  const projected = useRef<Pin[]>([]);
  const [pinned, lock] = useState<number | null>(null);
  const [hovered, hover] = useState<number | null>(null);
  const [compact, small] = useState(false);
  const [target, track] = useState<Pin | undefined>();
  const point = pinned ?? hovered;
  useEffect(() => {
    const el = canvas.current!;
    const ro = new ResizeObserver(() => small(el.clientWidth < 550));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    lock(null);
    hover(null);
  }, [run, three]);
  const flatProbe = three ? null : probe;
  useEffect(() => {
    if (three)
      projected.current = surface(
        canvas.current!.getContext("2d")!,
        run,
        f,
        unit,
        angle,
        compact,
      );
    else drawField(canvas.current!, run, f, unit, probe);
  }, [run, f, unit, flatProbe, angle, three, compact]);
  useEffect(() => {
    track(
      point === null
        ? undefined
        : projected.current.find((p) => p.index === point),
    );
  }, [point, run, f, unit, angle, three, compact]);
  function nearest(e: React.PointerEvent<HTMLCanvasElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    let near: number | null = null,
      best = e.pointerType === "touch" ? 26 : 18;
    for (const p of projected.current) {
      const dist = Math.hypot(
        (p.x * r.width) / 1000 - e.clientX + r.left,
        (p.y * r.height) / 620 - e.clientY + r.top,
      );
      if (dist <= best) {
        best = dist;
        near = p.index;
      }
    }
    return near;
  }
  function selectPoint(i: number | null) {
    lock(i);
    hover(null);
    if (i !== null) {
      const { x, y } = run.data[i];
      setProbe({ x, y });
    }
  }
  const score = scratch(run.net);
  forward(run.net, f.w, probe.x, probe.y, score);
  const value = score.at(-1)![0];
  const sample = point === null ? null : run.data[point];
  const response = sample ? scratch(run.net) : null;
  if (response && sample) forward(run.net, f.w, sample.x, sample.y, response);
  const prob = response?.at(-1)?.[0] ?? 0;
  const pick = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setProbe({
      x: ((e.clientX - r.left) / r.width) * 2 - 1,
      y: 1 - ((e.clientY - r.top) / r.height) * 2,
    });
  };
  return (
    <section className={three ? "field" : "field flat"}>
      <div className="plotHeader">
        <div className="mapTitle">
          <h2>{unit ? "Feature map" : "Decision map"}</h2>
          {unit ? (
            <button className="backMap" onClick={() => inspect(null)}>
              Back to output <X size={14} />
            </button>
          ) : (
            <div className="legend">
              <span>Class A</span>
              <span>Class B</span>
            </div>
          )}
        </div>
        <div className="viewTools">
          <div className="trackchoices" role="group" aria-label="Projection">
            {[false, true].map((v) => (
              <button
                key={String(v)}
                aria-pressed={v === three}
                onClick={() => dim(v)}
              >
                {v ? "3D" : "2D"}
              </button>
            ))}
          </div>
          <button
            title={expanded ? "Exit focus (Esc)" : "Expand map"}
            aria-label={expanded ? "Exit focus" : "Expand map"}
            aria-pressed={expanded}
            onClick={onExpand}
          >
            {expanded ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
          </button>
        </div>
      </div>
      <canvas
        ref={canvas}
        className={three ? "surface" : ""}
        style={{ cursor: three && hovered !== null ? "pointer" : undefined }}
        aria-label={
          three
            ? "3D field. Drag or use left and right to orbit. Tap a sample or press up and down to inspect. Escape clears selection."
            : "Decision field. Tap a point or use arrow keys to move the probe."
        }
        tabIndex={0}
        width={three ? 1400 : 1000}
        height={three ? 868 : 620}
        onPointerDown={(e) => {
          if (!three) {
            pick(e);
            return;
          }
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, y: e.clientY, a: angle };
        }}
        onPointerUp={(e) => {
          if (
            three &&
            drag.current &&
            Math.hypot(e.clientX - drag.current.x, e.clientY - drag.current.y) <
              5
          ) {
            const i = nearest(e);
            selectPoint(pinned === i ? null : i);
          }
        }}
        onPointerLeave={() => hover(null)}
        onPointerCancel={() => {
          drag.current = null;
          hover(null);
        }}
        onLostPointerCapture={() => (drag.current = null)}
        onPointerMove={(e) => {
          if (!three && e.buttons === 1) pick(e);
          if (three && drag.current) {
            if (Math.abs(e.clientX - drag.current.x) > 3) {
              hover(null);
              turn(drag.current.a + (e.clientX - drag.current.x) * 0.008);
            }
          } else if (three && e.pointerType === "mouse" && pinned === null)
            hover(nearest(e));
        }}
        onKeyDown={(e) => {
          if (three && e.key === "Escape" && point !== null) {
            e.stopPropagation();
            selectPoint(null);
            return;
          }
          const x =
              Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft"),
            y = Number(e.key === "ArrowUp") - Number(e.key === "ArrowDown");
          if (x || y) {
            e.preventDefault();
            if (three) {
              if (y)
                selectPoint(
                  ((point ?? (y > 0 ? -1 : 0)) + y + run.data.length) %
                    run.data.length,
                );
              else turn((v) => v + x * 0.14);
              return;
            }
            const clamp = (v: number) => Math.max(-1, Math.min(1, v));
            setProbe({
              x: clamp(probe.x + x * 0.05),
              y: clamp(probe.y + y * 0.05),
            });
          }
        }}
      />
      {three && target && point !== null && response && sample && (
        <div className="pointInfo" role="status">
          <i style={{ left: target.x / 10 + "%", top: target.y / 6.2 + "%" }} />
          <div
            style={{
              left: "clamp(98px," + target.x / 10 + "%,100% - 98px)",
              top: target.y / 6.2 + "%",
            }}
            className={target.y < 245 ? "below" : ""}
          >
            <b>
              Point {point + 1} · Class {sample.label ? "B" : "A"}
            </b>
            <span>
              {unit
                ? unitName(unit) +
                  " = " +
                  response[unit.layer][unit.index].toFixed(3)
                : "Predicts " +
                  (prob >= 0.5 ? "B" : "A") +
                  " · " +
                  pct(Math.max(prob, 1 - prob))}
            </span>
            {unit && (
              <small>
                This is the signal this neuron sends for this point.
              </small>
            )}
            {pinned !== null && (
              <button
                aria-label="Close point"
                onClick={() => selectPoint(null)}
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>
      )}
      {three ? (
        <div className="probe">
          <div className="orbitTools">
            <button
              aria-label="Rotate map left"
              title="Rotate left"
              onClick={() => turn((v) => v - 0.25)}
            >
              <RotateCcw size={16} />
            </button>
            <button
              aria-label="Rotate map right"
              title="Rotate right"
              onClick={() => turn((v) => v + 0.25)}
            >
              <RotateCw size={16} />
            </button>
          </div>
          <span>
            Drag to orbit
            <span className="longHint"> · Tap a point to inspect</span>
          </span>
          <button
            className="resetAngle"
            onClick={() => turn(-2.42)}
            disabled={angle === -2.42}
          >
            Reset view
          </button>
          <b>
            {unit ? (
              unitName(unit) + " · activation"
            ) : (
              <>
                <span title="Height shows the model’s scaled score before it is turned into a probability.">
                  Model score
                </span>
              </>
            )}
          </b>
        </div>
      ) : (
        <div className="probe">
          <Crosshair size={14} />
          <span>Probe</span> {probe.x.toFixed(2)}, {probe.y.toFixed(2)}
          {unit ? (
            <b>
              {unitName(unit)} = {score[unit.layer][unit.index].toFixed(3)}
            </b>
          ) : (
            <b style={{ color: color(value) }}>
              Class {value >= 0.5 ? "B" : "A"} ·{" "}
              {pct(Math.max(value, 1 - value))}
            </b>
          )}
        </div>
      )}
    </section>
  );
}
function Diagram({
  net,
  f,
  unit,
  inspect,
  probe,
}: {
  net: Net;
  f: Frame;
  unit: Unit | null;
  inspect: (u: Unit | null) => void;
  probe: Probe;
}) {
  const a = scratch(net);
  forward(net, f.w, probe.x, probe.y, a);
  const x = (l: number) => 28 + (l * 364) / (a.length - 1);
  const y = (l: number, i: number) =>
    100 +
    (i - (a[l].length - 1) / 2) *
      Math.min(68, 177 / Math.max(1, a[l].length - 1));
  const nodes = a.flatMap((arr, l) =>
    Array.from(arr, (v, i) => ({ x: x(l), y: y(l, i), l, i, v })),
  );
  const active = (l: number, i: number) =>
    unit?.layer === l && unit.index === i;
  const edges = nodes.flatMap((n) =>
    n.l === 0
      ? []
      : Array.from(a[n.l - 1], (_, j) => {
          const v =
            f.w[net.offsets[n.l - 1] + n.i * (a[n.l - 1].length + 1) + j];
          const selected = active(n.l, n.i) || active(n.l - 1, j);
          return (
            <path
              fill="none"
              key={n.l + "-" + n.i + "-" + j}
              d={`M${x(n.l - 1)} ${y(n.l - 1, j)} C${x(n.l - 1) * 0.56 + n.x * 0.44} ${y(n.l - 1, j)} ${x(n.l - 1) * 0.44 + n.x * 0.56} ${n.y} ${n.x} ${n.y}`}
              stroke={tone(v)}
              strokeWidth={Math.min(2.8, 0.6 + Math.abs(v) * 0.8)}
              opacity={
                selected
                  ? 0.96
                  : unit
                    ? 0.075
                    : Math.min(0.65, 0.135 + Math.abs(v) * 0.23)
              }
            />
          );
        }),
  );
  return (
    <div className="graph">
      <svg
        viewBox="0 0 420 204"
        aria-label="Current network weights and activations"
      >
        {edges}
        {nodes.map((n) => {
          const hidden = n.l > 0 && n.l < a.length - 1,
            selected = active(n.l, n.i);
          const activate = () =>
            inspect(selected ? null : { layer: n.l, index: n.i });
          const stroke =
            n.l === 0
              ? "var(--ink)"
              : !hidden
                ? n.v >= 0.5
                  ? "var(--negative)"
                  : "var(--positive)"
                : tone(n.v);
          return (
            <g
              key={n.l + "-" + n.i}
              transform={"translate(" + n.x + "," + n.y + ")"}
              role={hidden ? "button" : undefined}
              aria-label={
                hidden ? "Layer " + n.l + " neuron " + (n.i + 1) : undefined
              }
              aria-pressed={hidden ? selected : undefined}
              tabIndex={hidden ? 0 : undefined}
              onClick={hidden ? activate : undefined}
              onKeyDown={(e) => {
                if (hidden && (e.key === "Enter" || e.key === " ")) {
                  e.preventDefault();
                  activate();
                }
              }}
            >
              <title>
                {(hidden
                  ? unitName({ layer: n.l, index: n.i })
                  : n.l === 0
                    ? "Input"
                    : "Output") +
                  " · " +
                  n.v.toFixed(4)}
              </title>
              <circle
                r={hidden ? 9 : 14}
                fill="var(--panel)"
                stroke={selected ? "var(--ink)" : stroke}
                strokeWidth={selected ? 3 : 1.5}
              />
              <circle
                r={hidden ? 6 : 10}
                fill={stroke}
                opacity={Math.min(1, Math.abs(n.v))}
              />
              {n.l === 0 && (
                <text x="-25" y="4" fill="var(--secondary)">
                  {n.i ? "y" : "x"}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
export function Training({ active }: { active: boolean }) {
  const [advanced, showAdvanced] = useState(
    location.hash.startsWith(sharedPrefix),
  );
  const [run, change] = useState(() => makeRun(settings));
  const [panel, setPanel] = useState<"archive" | "gradient" | "compare" | null>(
    null,
  );
  const [, refresh] = useState(0);
  const [mode, setMode] = useState<"idle" | "train" | "play" | "pausedReplay">(
    "idle",
  );
  const [speed, setSpeed] = useState(1);
  const [rate, setRate] = useState(settings.rate);
  const [unit, inspect] = useState<Unit | null>(null);
  const [probe, setProbe] = useState({ x: 0.62, y: 0.47 });
  const [bookmark, save] = useState<{ frames: Frame[]; rate: number } | null>(
    null,
  );
  const [notice, notify] = useState("");
  const [expanded, expand] = useState(false);
  const [undo, remember] = useState<null | {
    run: Run;
    rate: number;
    unit: Unit | null;
    bookmark: typeof bookmark;
  }>(null);
  useEffect(() => {
    if (!expanded || !active) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector("dialog[open]"))
        expand(false);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [expanded, active]);
  function undoReset() {
    if (!undo) return;
    replaceRun(undo.run, undo.rate);
    save(undo.bookmark);
    inspect(undo.unit);
    remember(null);
  }
  const [rollover, at] = useState<number | null>(null);

  function replaceRun(r: Run, lr: number) {
    remember(null);
    at(null);
    setPanel(null);
    setMode("idle");
    save(null);
    inspect(null);
    change(r);
    setRate(lr);
    notify("");
  }
  useEffect(() => {
    const read = () => {
      if (!location.hash.startsWith(sharedPrefix)) return;
      showAdvanced(true);
      try {
        const entry = parseShared(location.hash);
        replaceRun(openRun(entry), entry.next);
        notify("Shared run loaded. Save a copy to keep it on this device.");
      } catch {
        notify("This run link is invalid. Your current timeline is unchanged.");
      }
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  const { config, history, cursor, net } = run;
  const f = history[cursor],
    last = history.length - 1;
  const validation = useMemo(
    () => evaluate(net, f.w, run.validation).accuracy,
    [run, f, net],
  );
  const update = () => refresh((n) => n + 1);
  function restart(patch: Partial<Config> = {}) {
    at(null);
    remember({ run, rate, unit, bookmark });
    notify("");
    setMode("idle");
    save(null);
    inspect(null);
    change(makeRun({ ...config, rate, ...patch }));
  }
  function jump(n: number) {
    setMode("idle");
    seek(run, n);
    setRate(run.history[run.cursor].rate);
    update();
  }
  function step() {
    setMode("idle");
    train(run, 1, rate);
    update();
  }
  useEffect(() => {
    if (!active || !advanced) {
      setPanel(null);
      expand(false);
      setMode("idle");
      return;
    }
    if (mode === "idle" || mode === "pausedReplay") return;
    const pause = () => {
      if (document.hidden) setMode("idle");
    };
    document.addEventListener("visibilitychange", pause);
    const t = setInterval(() => {
      if (document.hidden) return;
      if (mode === "train") train(run, speed, rate);
      else {
        seek(run, run.cursor + speed);
        setRate(run.history[run.cursor].rate);
      }
      if (run.cursor === (mode === "play" ? run.history.length - 1 : maxEpoch))
        setMode("idle");
      update();
    }, 65);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", pause);
    };
  }, [mode, active, advanced, run, speed, mode === "train" ? rate : null]);
  const scale = Math.max(0.1, ...history.map((p) => p.loss));
  const points = history
    .map((p, i) =>
      [(1000 * i) / (last || 1), 55 - (48 * p.loss) / scale].join(","),
    )
    .join(" ");
  const widths = config.widths;
  const edit = (i: number, by: number) =>
    restart({ widths: widths.map((n, j) => (j === i ? n + by : n)) });
  function restore() {
    if (!bookmark) return;
    run.history = bookmark.frames.slice();
    jump(run.history.length - 1);
    setRate(bookmark.rate);
  }
  const playing = mode === "play" || mode === "train";
  const loc = (100 * cursor) / (last || 1);
  const replay = () => {
    if (cursor === last) jump(0);
    setMode("play");
  };
  const workbench = active && advanced && (
    <main
      className={"wrap experiment trainingLab" + (expanded ? " wideMap" : "")}
    >
      <div className="intro">
        <div>
          <h1>Free lab · {config.shape}</h1>
          <button
            className="pgBack"
            onClick={() => {
              setMode("idle");
              showAdvanced(false);
              window.scrollTo(0, 0);
              expand(false);
            }}
          >
            Challenges
          </button>
          <p>
            {instructions[config.shape]} Step runs one pass. Train runs
            continuously.
          </p>
        </div>
        <div className="commands">
          <button
            className="shelfButton"
            aria-label="Saved runs"
            title="Saved runs"
            onClick={() => {
              setMode("idle");
              setPanel("archive");
            }}
          >
            <FolderOpen />
            <span>Saved runs</span>
          </button>
          {undo ? (
            <button
              onClick={undoReset}
              title="Undo last model change"
              aria-label="Undo model change"
            >
              <Undo2 />
              <span className="undoWord">Undo</span>
            </button>
          ) : null}
          <button
            aria-label="Reset training"
            title="Reset training"
            onClick={() => restart()}
          >
            <RotateCcw />
            <span className="resetWord">Reset</span>
          </button>
          <button disabled={cursor === maxEpoch} onClick={step}>
            <StepForward />
            Step
          </button>
          <button
            className="primary"
            disabled={!playing && cursor === maxEpoch}
            onClick={() =>
              mode === "pausedReplay"
                ? replay()
                : setMode(
                    mode === "play"
                      ? "pausedReplay"
                      : playing
                        ? "idle"
                        : "train",
                  )
            }
          >
            {playing ? (
              <>
                <Pause />
                Pause
              </>
            ) : (
              <>
                <Play />
                {mode === "pausedReplay"
                  ? "Resume replay"
                  : cursor === 0
                    ? "Train"
                    : cursor === maxEpoch
                      ? "Trained"
                      : "Continue training"}
              </>
            )}
          </button>
        </div>
      </div>
      {notice && (
        <div role="status" className="runNotice">
          {notice}
          <button aria-label="Dismiss message" onClick={() => notify("")}>
            <X size={16} />
          </button>
        </div>
      )}
      {panel === "archive" && (
        <Archive
          run={run}
          rate={rate}
          close={() => setPanel(null)}
          load={replaceRun}
        />
      )}
      {panel === "compare" && (
        <Compare run={run} close={() => setPanel(null)} />
      )}
      {panel === "gradient" && (
        <Trace
          run={run}
          rate={rate}
          close={() => setPanel(null)}
          step={step}
          unit={unit}
        />
      )}
      <div className="labgrid">
        <section className="dataChoices">
          <h2>Dataset</h2>
          <div className="patterns" role="group" aria-label="Training dataset">
            {presets.map((shape) => (
              <button
                key={shape}
                aria-pressed={config.shape === shape}
                onClick={() => {
                  if (config.shape !== shape) restart({ shape });
                }}
              >
                <svg
                  width="46"
                  height="38"
                  aria-hidden="true"
                  viewBox="-1.05 -1.05 2.1 2.1"
                >
                  {dataset(shape, config.seed, 44).map((p, i) => (
                    <circle
                      key={i}
                      cx={p.x}
                      cy={-p.y}
                      r=".071"
                      fill={tone(p.label ? -1 : 1)}
                    />
                  ))}
                </svg>
                {shape}
              </button>
            ))}
          </div>
        </section>
        <Field
          expanded={expanded}
          onExpand={() => expand(!expanded)}
          run={run}
          f={f}
          unit={unit}
          probe={probe}
          setProbe={setProbe}
          inspect={inspect}
        />
        <section className="builder">
          <div className="panelHead">
            <h2>Network builder</h2>
            <small>{f.w.length} parameters</small>
          </div>
          <div className="diagram">
            <Diagram
              f={f}
              net={net}
              unit={unit}
              inspect={inspect}
              probe={probe}
            />
            <div className="weights">
              <span>Positive</span>
              <span>Negative</span>
              <span>
                {widths.length ? (
                  <select
                    aria-label="Inspect neuron"
                    value={unit ? unit.layer + "-" + unit.index : ""}
                    onChange={(e) => {
                      const [layer, index] = e.target.value
                        .split("-")
                        .map(Number);
                      inspect(layer ? { layer, index } : null);
                    }}
                  >
                    <option value="">Select a neuron</option>
                    {widths.map((n, l) => (
                      <optgroup key={l} label={"Layer " + (l + 1)}>
                        {Array.from({ length: n }, (_, j) => (
                          <option key={j} value={l + 1 + "-" + j}>
                            {unitName({ layer: l + 1, index: j })}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                ) : (
                  "Linear model"
                )}
              </span>
            </div>
            {unit && (
              <button
                className="toMap"
                onClick={() => {
                  const map = document.querySelector<HTMLCanvasElement>(
                    ".trainingLab .field canvas",
                  );
                  map?.focus({ preventScroll: true });
                  map?.scrollIntoView({ block: "center" });
                }}
              >
                Show feature map ↑
              </button>
            )}
          </div>
          <details className="networkOptions">
            <summary>Edit network &amp; learning rate</summary>
            <div className="controls">
              <div className="adjust">
                <strong>Hidden layers</strong>
                <div className="stepper">
                  <button
                    aria-label="Remove layer"
                    onClick={() => restart({ widths: widths.slice(0, -1) })}
                    disabled={!widths.length}
                  >
                    <Minus />
                  </button>
                  {widths.length}
                  <button
                    aria-label="Add layer"
                    onClick={() => restart({ widths: [...widths, 4] })}
                    disabled={widths.length >= 3}
                  >
                    <Plus />
                  </button>
                </div>
              </div>
              {widths.map((n, i) => (
                <div key={i} className="adjust">
                  <label>
                    Layer {i + 1} <small>· units</small>
                  </label>
                  <div className="stepper">
                    <button
                      aria-label={"Decrease layer " + (i + 1)}
                      disabled={n === 1}
                      onClick={() => edit(i, -1)}
                    >
                      <Minus />
                    </button>
                    {n}
                    <button
                      aria-label={"Increase layer " + (i + 1)}
                      disabled={n === 10}
                      onClick={() => edit(i, 1)}
                    >
                      <Plus />
                    </button>
                  </div>
                </div>
              ))}
              <div className="selects">
                <label>
                  Activation
                  <select
                    aria-label="Activation"
                    value={config.activation}
                    disabled={!widths.length}
                    onChange={(e) =>
                      restart({
                        activation: e.target.value as Config["activation"],
                      })
                    }
                  >
                    <option>Tanh</option>
                    <option>ReLU</option>
                  </select>
                </label>
                <label>
                  Learning rate
                  <select
                    aria-label="Learning rate"
                    value={rate}
                    onChange={(e) => {
                      setMode("idle");
                      setRate(+e.target.value);
                    }}
                  >
                    {rates.map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="insightRow">
                <small>Changing the model restarts training.</small>
                <button
                  onClick={() => {
                    setMode("idle");
                    setPanel("gradient");
                  }}
                >
                  <Microscope size={16} />
                  Trace gradient
                </button>
              </div>
            </div>
          </details>
        </section>
        <section className="timeline" aria-label="Training history">
          <div className="lab-reading">
            Watch the fresh score. It measures guesses on unseen points. Lower
            loss means less costly mistakes.
          </div>
          <div className="timehead">
            <div className="numbers">
              <div>
                <small>Pass</small>
                <b>
                  {cursor} <small>/ {last}</small>
                </b>
              </div>
              <div>
                <small>Loss</small>
                <b>{f.loss.toFixed(4)}</b>
              </div>
              <div>
                <small>Practice</small>
                <b>{pct(f.accuracy)}</b>
              </div>
              <div>
                <small>Fresh</small>
                <b>{pct(validation)}</b>
              </div>
            </div>
            <button
              className="compareButton"
              onClick={() => {
                setMode("idle");
                setPanel("compare");
              }}
            >
              <Columns2 size={15} />
              Compare
            </button>
          </div>
          <div
            className="scrub"
            onPointerMove={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              at(
                Math.min(
                  last,
                  Math.max(
                    0,
                    Math.round(((e.clientX - r.left) * last) / r.width),
                  ),
                ),
              );
            }}
            onPointerLeave={() => at(null)}
            onPointerUp={(e) => {
              if (e.pointerType !== "mouse") at(null);
            }}
          >
            <svg
              viewBox="0 0 1000 60"
              preserveAspectRatio="none"
              aria-label="Training loss by epoch"
            >
              <defs>
                <linearGradient id="loss" x2="0" y2="1">
                  <stop stopColor="var(--positive)" stopOpacity=".28" />
                  <stop
                    offset="1"
                    stopColor="var(--positive)"
                    stopOpacity=".01"
                  />
                </linearGradient>
              </defs>
              {last > 0 && (
                <>
                  <polygon
                    points={"0,60 " + points + " 1000,60"}
                    fill="url(#loss)"
                  />
                  <polyline
                    points={points}
                    stroke="var(--positive)"
                    fill="none"
                    strokeWidth="2"
                    vectorEffect="non-scaling-stroke"
                  />
                </>
              )}
              <rect
                x={loc * 10}
                width={1000 - loc * 10}
                height="60"
                fill="var(--fade)"
              />
            </svg>
            <div style={{ left: loc + "%" }} />
            {rollover !== null && history[rollover] && (
              <output
                className="lossTip"
                style={{
                  left:
                    "clamp(91px," +
                    (100 * rollover) / (last || 1) +
                    "%,100% - 91px)",
                }}
              >
                Epoch {rollover} · Loss {history[rollover].loss.toFixed(4)}
              </output>
            )}
            <input
              aria-valuetext={"Epoch " + cursor + ", loss " + f.loss.toFixed(4)}
              aria-label="Training epoch"
              type="range"
              min={0}
              max={last}
              value={cursor}
              onChange={(e) => jump(Number(e.target.value))}
            />
          </div>
          <div className="playback">
            <div className="transport">
              <button disabled={!last} onClick={replay}>
                <SkipBack /> {cursor === last ? "Replay" : "Play history"}
              </button>
              <button
                disabled={!cursor}
                aria-label="Previous epoch"
                onClick={() => jump(cursor - 1)}
              >
                <ChevronLeft />
              </button>
              <button
                disabled={cursor === last}
                aria-label="Next epoch"
                onClick={() => jump(cursor + 1)}
              >
                <ChevronRight />
              </button>
              <button
                aria-label="Cycle speed"
                onClick={() => setSpeed(speed === 1 ? 4 : speed === 4 ? 10 : 1)}
              >
                <FastForward />
                {speed}×
              </button>
            </div>
            <div className="checkpoints">
              <button
                onClick={() => {
                  setMode("idle");
                  save({ frames: history.slice(0, cursor + 1), rate });
                }}
              >
                <Bookmark />
                Checkpoint
              </button>
              <button disabled={!bookmark} onClick={restore}>
                <RotateCcw /> Restore
                {bookmark ? " " + (bookmark.frames.length - 1) : ""}
              </button>
            </div>
          </div>
          <small>
            {cursor < last
              ? "Training here replaces later epochs. Save a checkpoint to keep a branch."
              : cursor === maxEpoch
                ? "Reached 600 epochs. Rewind or reset to train again."
                : !last
                  ? "Start training to record the loss curve."
                  : "Drag the loss curve to rewind. A checkpoint saves a place to return to."}
          </small>
        </section>
      </div>
      <footer>
        <span>128 training points · 256 validation points</span>
        <span>Adam · Seed {config.seed}</span>
      </footer>
    </main>
  );
  return (
    <>
      <div hidden={advanced}>
        <Teach
          active={active && !advanced}
          open={(lesson) => {
            // Frames are immutable. Keep subsequent edits local to the workbench.
            if (lesson)
              replaceRun(
                { ...lesson, history: lesson.history.slice() },
                lesson.history[lesson.cursor].rate,
              );
            if (lesson && (run.cursor || run.history.length > 1 || bookmark))
              remember({ run, rate, bookmark, unit });
            if (lesson)
              notify(
                "Challenge copied at pass " +
                  lesson.cursor +
                  ". Changes stay here." +
                  (run.cursor || run.history.length > 1 || bookmark
                    ? " Undo brings back the previous run."
                    : ""),
              );
            showAdvanced(true);
            window.scrollTo(0, 0);
          }}
        />
      </div>
      {workbench}
    </>
  );
}
