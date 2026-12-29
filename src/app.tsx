import licenses from "../THIRD_PARTY.txt?raw";
import { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Activity,
  ArrowRight,
  ArrowLeft,
  BookOpen,
  Box,
  Moon,
  Sun,
  ArrowUpRight,
  CircleHelp,
  Pause,
  Play,
  RotateCcw,
  Power,
  Shuffle,
  Trash2,
  X,
  ScanLine,
  PenLine,
  MoveHorizontal,
} from "lucide-react";
import { examples, loadModel, type Drawing } from "./model";
import { Network } from "./Network";
import { Training } from "./Training";
import { Circuit } from "./Circuit";
import { Microscope } from "./Microscope";
import "./style.css";
import "./lab.css";
import { Academy } from "./studio/Academy";
import "./studio/studio.css";
import "./workbench.css";
import { Arena } from "./arena/Arena";
import { Brain } from "./brain/Brain";

const root = createRoot(document.getElementById("root")!);
const model = await loadModel().catch(() => null);
if (!model)
  root.render(
    <p>
      Couldn’t start the local model. Try a browser with WebAssembly enabled.
    </p>,
  );
else root.render(<Lab />);

const routes = [
  { id: "training", title: "Training lab", short: "Train" },
  { id: "brain", title: "Neural atlas", short: "Atlas" },
  { id: "digits", title: "Digit lab", short: "Digits" },
  { id: "circuit", title: "Evolution", short: "Cars" },
  { id: "arena", title: "Arena", short: "Arena" },
  { id: "academy", title: "Academy", short: "Learn" },
];
function route() {
  if (location.hash.startsWith("#training/run/"))
    return routes.find((r) => r.id === "training")!;
  return routes.find((r) => location.hash === "#" + r.id) ?? routes[0];
}
function Lab() {
  const [night, setNight] = useState(() => {
    try {
      return localStorage.getItem("neuron.theme") === "night";
    } catch {
      return false;
    }
  });
  useEffect(() => {
    document.documentElement.dataset.theme = night ? "night" : "day";
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", night ? "#171819" : "#f6f6f3");
    try {
      localStorage.setItem("neuron.theme", night ? "night" : "day");
    } catch {}
  }, [night]);
  const [current, navigate] = useState(route);
  const view = current.id;
  const guide = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const change = () => {
      guide.current?.close();
      navigate(route());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  useEffect(() => {
    document.title = "NEURON · " + current.title;
  }, [current]);
  const guided = ["digits", "training", "circuit"].includes(view);
  return (
    <>
      <header className="lab-header">
        <div className="nav wrap">
          <a href="#training" className="brand" aria-label="Neuron home">
            <svg viewBox="0 0 44 38" aria-hidden="true">
              {Array.from({ length: 5 }, (_, i) => (
                <path
                  key={i}
                  d="M2 32 C6 32 6 6 11 6 S20 32 24 32 S29 6 32 6"
                  transform={`translate(${i * 2.5} 0)`}
                  stroke="currentColor"
                  fill="none"
                  strokeWidth="1.85"
                  strokeLinecap="round"
                />
              ))}
            </svg>
            Neuron
          </a>
          <nav aria-label="Experiments">
            {routes.map(({ id, title, short }) => (
              <a
                key={id}
                aria-label={title}
                href={"#" + id}
                aria-current={view === id ? "page" : undefined}
              >
                <span>{title}</span>
                <span>{short}</span>
              </a>
            ))}
          </nav>
          <div className="utilities">
            {guided && (
              <button
                className="guide"
                onClick={() => {
                  const d = guide.current!;
                  d.showModal();
                  d.scrollTop = 0;
                }}
              >
                <BookOpen size={17} /> Field guide
              </button>
            )}
            <a
              className="sourceLink"
              href="https://github.com/iRuSu67/neuron"
              rel="noopener"
              target="_blank"
              aria-label="View source on GitHub"
            >
              GitHub <ArrowUpRight size={15} />
            </a>
            <button
              className="themeToggle"
              title={night ? "Light theme" : "Dark theme"}
              aria-label={night ? "Use light theme" : "Use dark theme"}
              onClick={() => setNight(!night)}
            >
              {night ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
        </div>
      </header>
      {guided && view !== "digits" && (
        <dialog ref={guide} aria-labelledby="topic">
          <button
            aria-label="Close guide"
            onClick={() => guide.current?.close()}
          >
            <X size={19} />
          </button>
          <div className="eyebrow">FIELD GUIDE</div>
          {view === "training" ? (
            <>
              <h2 id="topic">How a network learns</h2>
              <p>
                The opening spiral has already trained for 80 epochs in this
                browser. Choose Watch training to see those steps again or Reset
                to start at zero.
              </p>
              <h3>Read the map</h3>
              <p>
                Blue circles and orange squares are examples. The background
                shows the model’s prediction across the plane. In 3D, taller
                regions favor B and lower ones favor A. Height scales the raw
                output (logit) so sharp transitions fit on screen. Drag or use
                the rotation buttons to orbit. Expand the map for a closer look.
                Press Escape to return. Tap a marker in 3D to see its class and
                prediction. Use the up and down arrows to inspect the samples.
                Switch to 2D and tap anywhere to test a new point. Select a
                hidden unit to see where it fires.
              </p>
              <h3>Try a straight line</h3>
              <p>
                Choose XOR and remove both hidden layers. Press Train. A single
                straight boundary struggles with opposite corners. Add four
                units in one hidden layer and train again. Compare validation
                accuracy.
              </p>
              <h3>One step at a time</h3>
              <p>
                Each epoch uses all 128 examples. Loss penalizes confident
                mistakes. Backpropagation finds how each weight affects loss,
                then Adam updates those weights. The learning rate controls the
                size of that change. Validation uses 256 separate points.
              </p>
              <h3>Rewind and branch</h3>
              <p>
                Save a checkpoint, drag the history to an early epoch, change
                the learning rate and train again. Restore returns to your saved
                branch. A checkpoint is temporary. Use Undo to recover the
                previous model after a reset or dataset change. Use Saved runs
                to keep the full history on this device or export a portable
                JSON file.
              </p>
              <h3>Inspect one update</h3>
              <p>
                Select a neuron and open Trace gradient. Every point contributes
                to a parameter’s gradient. Compare the sum with a numerical
                check, then apply one step to all weights.
              </p>
            </>
          ) : (
            <>
              <h2 id="topic">How drivers evolve</h2>
              <p>
                Press Evolve to run successive heats or Finish heat to compute
                the current result immediately. Try Harbor for five generations.
                Compare the cyan leader with the dashed first-generation trail.
              </p>
              <h3>Look through five sensors</h3>
              <p>
                The rays measure distance to the edge, from left to right. Five
                hidden units turn those readings into steering and throttle.
                Drivers do not see the course map or each other.
              </p>
              <h3>Selection and mutation</h3>
              <p>
                The two best controllers return unchanged. The other 22 inherit
                slightly altered weights from the top four. No one gives them a
                correct steering angle. The only feedback is their fitness after
                the heat.
              </p>
              <h3>What wins?</h3>
              <p>
                Fitness measures the furthest fraction of a lap reached.
                Finishers earn an extra fraction for ticks left out of 1,260.
                The graph shows the latest 36 heats. Changing track starts a new
                population.
              </p>
            </>
          )}
          <details>
            <summary>Software and font licenses</summary>
            <pre>{licenses}</pre>
          </details>
        </dialog>
      )}
      <Brain active={view === "brain"} />
      <Arena active={view === "arena"} />
      {view === "academy" && <Academy model={model!} />}
      <div hidden={view !== "training"}>
        <Training active={view === "training"} />
      </div>
      <div hidden={view !== "digits"}>
        <Digits active={view === "digits"} help={guide} />
      </div>
      <div hidden={view !== "circuit"}>
        <Circuit active={view === "circuit"} />
      </div>
    </>
  );
}
function Digits({
  active,
  help,
}: {
  active: boolean;
  help: React.RefObject<HTMLDialogElement | null>;
}) {
  const [ink, setInk] = useState<Drawing>(examples[7]);
  const [sample, setSample] = useState(7);
  const [muted, mute] = useState<number[]>([]);
  const [selected, select] = useState(32);
  const [yaw, rotate] = useState(0);
  const [playing, play] = useState(
    !matchMedia("(prefers-reduced-motion: reduce)").matches,
  );

  const activePointer = useRef<number | null>(null);
  const signal = useMemo(() => model!(ink, muted), [ink, muted]);
  const full = useMemo(() => model!(ink, []), [ink]);
  const { winner, layers, blank } = signal;
  const off = muted.includes(selected);
  const layer = selected < 32 ? 1 : 2,
    index = selected < 32 ? selected : selected - 32;
  const pct = (v: number) =>
    v >= 0.9995 ? ">99.9%" : (v * 100).toFixed(1) + "%";
  const point = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return [
      ((e.clientX - r.left) * 12) / r.width,
      ((e.clientY - r.top) * 12) / r.height,
    ].map((n) => Math.min(12, Math.max(0, n)));
  };
  const paired = muted.includes(32) && muted.includes(47);
  const togglePair = () => {
    const others = muted.filter((n) => n !== 32 && n !== 47);
    mute(paired ? others : [...others, 32, 47]);
    select(47);
  };
  const demo = () => {
    setSample(7);
    setInk(examples[7]);
    select(47);
    mute([32, 47]);
    help.current?.close();
  };
  const reset = () => {
    mute([]);
    select(32);
    rotate(0);
    setSample(7);
    setInk(examples[7]);
  };
  const next = () => {
    const digit = (sample + 3) % 10;
    setSample(digit);
    setInk(examples[digit]);
  };
  const toggle = () =>
    mute(off ? muted.filter((n) => n !== selected) : [...muted, selected]);
  useEffect(() => {
    if (!ink.length) activePointer.current = null;
  }, [ink]);
  return (
    <>
      <main className="wrap digitsLab">
        <div className="intro">
          <div>
            <h1>Digit recognition</h1>
            <p>
              {paired
                ? "Units 01 and 16 in Hidden 2 are silent."
                : "Draw a digit and follow its signal through the network."}
            </p>
          </div>
          <div className="commands">
            <button
              className="reset"
              aria-label="Reset experiment"
              onClick={reset}
            >
              <RotateCcw size={15} /> Reset experiment
            </button>

            <button
              className="primary"
              onClick={togglePair}
              disabled={blank && !paired}
              title="Toggle units 01 and 16 in Hidden 2"
            >
              <Power size={16} />
              {paired ? "Restore pair" : "Mute two neurons"}
            </button>
          </div>
        </div>
        <div className="workspace">
          <section className="visual">
            <div className="top">
              <h2>
                <Activity />
                Network activity
              </h2>
              <span className="live">
                <i />
                {blank ? "Idle" : "Live"}
              </span>
              <div className="actions">
                <button
                  aria-label="Rotate network left"
                  title="Rotate left"
                  disabled={yaw <= -0.55}
                  onClick={() => rotate(Math.max(-0.55, yaw - 0.2))}
                >
                  <ArrowLeft />
                </button>
                <button
                  aria-label="Rotate network right"
                  title="Rotate right"
                  disabled={yaw >= 0.45}
                  onClick={() => rotate(Math.min(0.45, yaw + 0.2))}
                >
                  <ArrowRight />
                </button>
                <button
                  title={
                    playing ? "Pause signal animation" : "Play signal animation"
                  }
                  aria-label={playing ? "Pause animation" : "Play animation"}
                  onClick={() => play(!playing)}
                >
                  {playing ? <Pause /> : <Play />}
                </button>
                <button
                  title="Reset rotation"
                  aria-label="Reset rotation"
                  onClick={() => rotate(0)}
                >
                  <Box />
                </button>
              </div>
            </div>
            <div className="display">
              <Network
                signal={signal}
                selected={selected}
                select={select}
                playing={playing && active}
                yaw={yaw}
                rotate={rotate}
              />
              <div className="labels">
                {["Input", "Hidden 1", "Hidden 2", "Output"].map((name, i) => (
                  <div key={name}>
                    <b>{name}</b>
                    <small>
                      {layers[i].length}{" "}
                      {i === 0 ? "pixels" : i === 3 ? "classes" : "units"}
                    </small>
                  </div>
                ))}
              </div>
              <div className="hint">
                <MoveHorizontal size={16} /> Drag to rotate <span>·</span>{" "}
                Select a hidden neuron
              </div>
            </div>
            <div className="inspector">
              <div className="arrows">
                <button
                  aria-label="Previous neuron"
                  onClick={() => select((selected + 47) % 48)}
                >
                  <ArrowLeft />
                </button>
                <button
                  aria-label="Next neuron"
                  onClick={() => select((selected + 1) % 48)}
                >
                  <ArrowRight />
                </button>
              </div>
              <div>
                <small>Hidden {layer}</small>
                <strong>Neuron {String(index + 1).padStart(2, "0")}</strong>
              </div>
              <div className="metric">
                <small>Activation</small>
                <strong>{layers[layer][index].toFixed(3)}</strong>
              </div>
              <button className={off ? "on switch" : "switch"} onClick={toggle}>
                <Power size={15} />
                {off ? "Enable" : "Disable"}
              </button>
            </div>
            <Microscope weight={model!.weight} signal={signal} id={selected} />
          </section>
          <aside>
            <section className="drawing">
              <div className="top">
                <h2>
                  <PenLine />
                  Draw a digit
                </h2>
                <button className="text" onClick={() => setInk([])}>
                  <Trash2 size={14} /> Clear
                </button>
              </div>
              <div className="pad">
                <svg
                  viewBox="0 0 12 12"
                  aria-label="Handwriting input"
                  role="img"
                  onPointerDown={(e) => {
                    if (activePointer.current !== null) return;
                    activePointer.current = e.pointerId;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    const p = point(e);
                    setInk((old) => [
                      ...(old === examples[sample] ? [] : old),
                      [p],
                    ]);
                  }}
                  onPointerMove={(e) => {
                    if (activePointer.current !== e.pointerId) return;
                    const p = point(e);
                    setInk((old) => [...old.slice(0, -1), [...old.at(-1)!, p]]);
                  }}
                  onLostPointerCapture={() => (activePointer.current = null)}
                >
                  {ink.map((path, i) => (
                    <polyline
                      key={i}
                      points={[path[0], ...path]
                        .map((p) => p.join(","))
                        .join(" ")}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.16"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  ))}
                </svg>
                {blank && <span>Draw 0–9</span>}
              </div>
              <button className="example" onClick={next}>
                <Shuffle size={15} /> Try another sample
              </button>
            </section>
            <section className="prediction" aria-live="polite">
              <div className="top">
                <h2>
                  <ScanLine />
                  Prediction
                </h2>
                <button
                  className="text"
                  aria-label="About model scores"
                  onClick={() => help.current!.showModal()}
                >
                  <CircleHelp size={16} />
                </button>
              </div>
              <div className="score">
                <b>{blank ? "–" : winner}</b>
                <div>
                  <strong>{blank ? "—" : pct(layers[3][winner])}</strong>
                  <small>Model score</small>
                </div>
              </div>
              <div className="bars">
                {layers[3].map((p, i) => (
                  <div
                    key={i}
                    title={i + " · " + pct(p)}
                    className={i === winner ? "best" : ""}
                  >
                    <div>
                      <i style={{ height: Math.max(4, 100 * p) + "%" }} />
                    </div>
                    {i}
                  </div>
                ))}
              </div>
              {muted.length > 0 && (
                <div className="comparison">
                  <span>
                    {muted.length} off
                    {!blank && " · Original digit " + full.winner}
                  </span>
                  <button className="text" onClick={() => mute([])}>
                    Restore all
                  </button>
                </div>
              )}
            </section>
          </aside>
        </div>
        <footer>
          <span>144 → 32 → 16 → 10</span>
          <span>5,338 parameters</span>
          <span>Runs on your device</span>
        </footer>
      </main>
      {active && (
        <dialog ref={help} aria-labelledby="title">
          <button
            aria-label="Close guide"
            onClick={() => help.current?.close()}
          >
            <X size={19} />
          </button>
          <div className="eyebrow">FIELD GUIDE</div>
          <h2 id="title">Inside the network</h2>
          <h3>Draw a large, centered digit</h3>
          <p>
            Your strokes become a 12 × 12 grid. The first stroke replaces the
            sample. Clear the pad to start a new digit.
          </p>
          <h3>Follow the light</h3>
          <p>
            Two hidden layers combine the pixels using learned weights and a
            ReLU function that sets negative values to zero. Brighter units have
            larger activations within their layer. The view shows a subset of
            connections. Moving dots illustrate signal direction, not
            computation speed.
          </p>
          <h3>Change the prediction</h3>
          <p>
            Choose a bright hidden neuron, disable it, then try another. Each
            change sets that activation to zero and reruns the model. Restore
            all brings back the original network.
          </p>
          <p className="challenge">
            Try the sample 7 with units 01 and 16 in Hidden 2 switched off.
            Watch which digit takes the lead, then restore both units.
          </p>
          <button className="example" onClick={demo}>
            Run the two-neuron experiment <ArrowRight size={16} />
          </button>
          <h3>Read the scores</h3>
          <p>
            The ten softmax scores add up to 100%. A high score can still be
            wrong. This tiny model learned from 12,000 variations of synthetic
            strokes. Unfamiliar handwriting can fool it. Drawings stay in this
            tab.
          </p>
          <details>
            <summary>Software and font licenses</summary>
            <pre>{licenses}</pre>
          </details>
        </dialog>
      )}
    </>
  );
}
