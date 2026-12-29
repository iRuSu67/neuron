import { Archive, Trace, Compare, tools } from "./studio/Tools";
import { rates, parseShared, openRun, sharedPrefix } from "./studio/archive";
import { surface } from "./surface";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bookmark,
  ChartSpline,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  FastForward,
  Layers,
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
const tone = (v: number) => (v >= 0 ? "#6be7f2" : "#ba99ff");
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
  run,
  f,
  unit,
  probe,
  setProbe,
  inspect,
}: {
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
  const drag = useRef<{ x: number; a: number } | null>(null);
  useEffect(() => {
    if (three) surface(canvas.current!.getContext("2d")!, run, f, unit, angle);
    else drawField(canvas.current!, run, f, unit, probe);
  }, [run, f, unit, probe, angle, three]);
  const score = scratch(run.net);
  forward(run.net, f.w, probe.x, probe.y, score);
  const value = score.at(-1)![0];
  const pick = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setProbe({
      x: ((e.clientX - r.left) / r.width) * 2 - 1,
      y: 1 - ((e.clientY - r.top) / r.height) * 2,
    });
  };
  return (
    <section className="field">
      <div className="panelHead">
        <h2>
          <Crosshair />
          {unit ? "Feature map" : "Decision map"}
        </h2>
        <div className="trackchoices">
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
        {unit ? (
          <button className="small" onClick={() => inspect(null)}>
            Back to output <X size={14} />
          </button>
        ) : (
          <div className="legend">
            <span>Class A</span>
            <span>Class B</span>
          </div>
        )}
      </div>
      <canvas
        ref={canvas}
        className={three ? "surface" : ""}
        aria-label={
          three
            ? "3D field. Drag or use left and right to orbit."
            : "Decision field. Tap a point or use arrow keys to move the probe."
        }
        tabIndex={0}
        width="1000"
        height="620"
        onPointerDown={(e) => {
          if (!three) {
            pick(e);
            return;
          }
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, a: angle };
        }}
        onLostPointerCapture={() => (drag.current = null)}
        onPointerMove={(e) => {
          if (!three && e.buttons === 1) pick(e);
          if (three && drag.current)
            turn(drag.current.a + (e.clientX - drag.current.x) * 0.008);
        }}
        onKeyDown={(e) => {
          const x =
              Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft"),
            y = Number(e.key === "ArrowUp") - Number(e.key === "ArrowDown");
          if (x || y) {
            e.preventDefault();
            if (three) {
              turn((v) => v + (x || y) * 0.14);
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
      {three ? (
        <div className="probe">
          <span>Drag to orbit ·</span>
          {unit ? "Scaled activation" : "Scaled logit"}{" "}
          <b>
            Epoch {f.epoch} · {pct(f.accuracy)} train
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
            <line
              key={n.l + "-" + n.i + "-" + j}
              x1={x(n.l - 1)}
              y1={y(n.l - 1, j)}
              x2={n.x}
              y2={n.y}
              stroke={tone(v)}
              strokeWidth={Math.min(3.4, 0.45 + Math.abs(v) * 1.2)}
              opacity={
                selected
                  ? 0.96
                  : unit
                    ? 0.075
                    : Math.min(0.68, 0.17 + Math.abs(v) * 0.28)
              }
            />
          );
        }),
  );
  return (
    <div className="graph">
      <svg
        viewBox="0 0 420 200"
        aria-label="Current network weights and activations"
      >
        {edges}
        {nodes.map((n) => {
          const hidden = n.l > 0 && n.l < a.length - 1,
            selected = active(n.l, n.i);
          const activate = () =>
            inspect(selected ? null : { layer: n.l, index: n.i });
          const stroke =
            n.l === 0 ? "#dce6f8" : !hidden ? color(n.v) : tone(n.v);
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
                fill="#0b111f"
                stroke={selected ? "white" : stroke}
                strokeWidth={selected ? 3 : 1.5}
              />
              <circle
                r={hidden ? 6 : 10}
                fill={stroke}
                opacity={Math.min(1, Math.abs(n.v))}
              />
              {n.l === 0 && (
                <text x="-25" y="4" fill="#acbbcc">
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
const preview = () => {
  const r = makeRun(settings);
  train(r, 80);
  return r;
};
export function Training({ active }: { active: boolean }) {
  const [run, change] = useState(preview);
  const [panel, setPanel] = useState<"archive" | "gradient" | "compare" | null>(
    null,
  );
  const [welcome, greet] = useState(true);
  const [, refresh] = useState(0);
  const [mode, setMode] = useState<"idle" | "train" | "play">("idle");
  const [speed, setSpeed] = useState(1);
  const [rate, setRate] = useState(settings.rate);
  const [unit, inspect] = useState<Unit | null>(null);
  const [probe, setProbe] = useState({ x: 0.62, y: 0.47 });
  const [bookmark, save] = useState<{ frames: Frame[]; rate: number } | null>(
    null,
  );
  const [notice, notify] = useState("");
  function replaceRun(r: Run, lr: number) {
    setPanel(null);
    setMode("idle");
    greet(false);
    save(null);
    inspect(null);
    change(r);
    setRate(lr);
    notify("");
  }
  useEffect(() => {
    const read = () => {
      if (!location.hash.startsWith(sharedPrefix)) return;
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
    notify("");
    greet(false);
    setMode("idle");
    save(null);
    inspect(null);
    change(makeRun({ ...config, rate, ...patch }));
  }
  function jump(n: number) {
    greet(false);
    setMode("idle");
    seek(run, n);
    setRate(run.history[run.cursor].rate);
    update();
  }
  function step() {
    greet(false);
    setMode("idle");
    train(run, 1, rate);
    update();
  }
  useEffect(() => {
    if (!active) {
      setPanel(null);
      setMode("idle");
      return;
    }
    if (mode === "idle") return;
    const t = setInterval(() => {
      if (mode === "train") train(run, speed, rate);
      else {
        seek(run, run.cursor + speed);
        setRate(run.history[run.cursor].rate);
      }
      if (run.cursor === (mode === "play" ? run.history.length - 1 : maxEpoch))
        setMode("idle");
      update();
    }, 65);
    return () => clearInterval(t);
  }, [mode, active, run, speed, mode === "train" ? rate : null]);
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
  const playing = mode !== "idle";
  const loc = (100 * cursor) / (last || 1);
  const replay = () => {
    if (cursor === last) jump(0);
    setMode("play");
  };
  return (
    <main className="wrap experiment">
      <div className="intro">
        <div>
          <div className="eyebrow">
            <i />
            SUPERVISED LEARNING
          </div>
          <h1>Training lab</h1>
          <p>
            Teach a network to separate two classes. Rewind to see how it
            learned.
          </p>
        </div>
        <div className="training-buttons">
          <div className="toolrow">
            {tools.map(({ id, Icon, title }) => (
              <button
                key={id}
                onClick={() => {
                  setMode("idle");
                  setPanel(id);
                }}
              >
                <Icon />
                {title}
              </button>
            ))}
          </div>
          <div className="commands">
            <button
              aria-label="Reset training"
              title="Reset training"
              onClick={() => restart()}
            >
              <RotateCcw />
              Reset
            </button>
            <button disabled={cursor === maxEpoch} onClick={step}>
              <StepForward />
              Step
            </button>
            <button
              className="primary"
              disabled={!playing && cursor === maxEpoch}
              onClick={() =>
                welcome ? replay() : setMode(playing ? "idle" : "train")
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
                  {welcome
                    ? "Watch training"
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
        <div className="mapBox">
          <div className="patterns" role="group" aria-label="Training dataset">
            {presets.map((shape) => (
              <button
                key={shape}
                aria-pressed={config.shape === shape}
                onClick={() => {
                  if (config.shape !== shape) restart({ shape });
                }}
              >
                <svg width="24" height="22" viewBox="-1.1 -1.1 2.2 2.2">
                  {dataset(shape, 42, 32).map((p, i) => (
                    <circle
                      key={i}
                      cx={p.x}
                      cy={-p.y}
                      r=".086"
                      fill={color(p.label)}
                    />
                  ))}
                </svg>
                {shape}
              </button>
            ))}
          </div>
          <Field
            run={run}
            f={f}
            unit={unit}
            probe={probe}
            setProbe={setProbe}
            inspect={inspect}
          />
        </div>
        <section className="builder">
          <div className="panelHead">
            <h2>
              <Layers />
              Network builder
            </h2>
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
              <span>+ weight</span>
              <span>− weight</span>
              <span>
                {unit
                  ? unitName(unit)
                  : widths.length
                    ? "Select a neuron"
                    : "Linear model"}
              </span>
            </div>
          </div>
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
                    greet(false);
                    setRate(+e.target.value);
                  }}
                >
                  {rates.map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
              </label>
            </div>
            <small>Changing data or architecture restarts training.</small>
          </div>
        </section>
      </div>
      <section className="timeline">
        <div className="timehead">
          <h2>
            <ChartSpline />
            Training history
          </h2>
          <div className="numbers">
            <div>
              <small>Epoch</small>
              <b>
                {cursor} <small>/ {last}</small>
              </b>
            </div>
            <div>
              <small>Loss</small>
              <b>{f.loss.toFixed(4)}</b>
            </div>
            <div>
              <small>Train</small>
              <b>{pct(f.accuracy)}</b>
            </div>
            <div>
              <small>Validation</small>
              <b>{pct(validation)}</b>
            </div>
          </div>
        </div>
        <div className="scrub">
          <svg
            viewBox="0 0 1000 60"
            preserveAspectRatio="none"
            aria-label="Training loss by epoch"
          >
            <defs>
              <linearGradient id="loss" x2="0" y2="1">
                <stop stopColor="#67e6fa" stopOpacity=".28" />
                <stop offset="1" stopColor="#67e6fa" stopOpacity=".01" />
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
                  stroke="var(--cyan)"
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
              fill="#0b0e16aa"
            />
          </svg>
          <div style={{ left: loc + "%" }} />
          <input
            aria-label="Training epoch"
            type="range"
            min={0}
            max={last}
            value={cursor}
            onChange={(e) => jump(Number(e.target.value))}
          />
        </div>
        <div className="playback">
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
        <small>
          {cursor < last
            ? "Training here replaces later epochs. Save a checkpoint to keep a branch."
            : cursor === maxEpoch
              ? "Reached 600 epochs. Rewind or reset to train again."
              : "Drag the loss curve to rewind. A checkpoint stays in this tab until you reset."}
        </small>
      </section>
      <footer>
        <span>128 training points · 256 validation points</span>
        <span>Adam · Seed {config.seed}</span>
      </footer>
    </main>
  );
}
