import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Check, Lightbulb, RotateCcw } from "lucide-react";
import { examples } from "../model";
import type { Model } from "../discovery/story";
import { Strokes } from "../discovery/Opening";
import {
  assess,
  makeSlope,
  counts,
  puzzles,
  type Result,
} from "../discovery/activities";
import {
  progressKey,
  readProgress,
  generalization,
  type xorTrial,
} from "./lessons";
import { forward, scratch } from "../learning";

import { percent } from "../discovery/understand/compare";

const series = (n: number) => Array.from({ length: n }, (_, i) => i);
const fmt = (v: number) => v.toFixed(4);

function Dial({
  output,
  weight,
  set,
}: {
  output: number;
  weight: number;
  set: (n: number) => void;
}) {
  const angle = (w: number) => (w + 1) * 100 - 125;
  const y = (v: number) => 146 - v * 108;
  function point(e: React.PointerEvent<SVGCircleElement>) {
    const m = e.currentTarget.ownerSVGElement?.getScreenCTM();
    if (!m) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    const degrees = (Math.atan2(p.x - 88, 82 - p.y) * 180) / Math.PI;
    if (Math.hypot(p.x - 88, 82 - p.y) < 12 || Math.abs(degrees) > 152) return;
    set(Math.max(-1, Math.min(1.5, Math.round((degrees + 25) / 5) / 20)));
  }
  return (
    <svg
      className="ac-dial"
      viewBox="0 0 360 180"
      role="img"
      aria-label={`Input 0.80. Weight ${weight}. Output ${output.toFixed(2)}. Goal 0.70.`}
    >
      <g stroke="var(--edge)" fill="none">
        <path d="M149 82H222" stroke="var(--secondary)" strokeWidth="2" />
        <path d="M204 76l8 6-8 6" stroke="var(--ink)" strokeWidth="2" />
        {series(51).map((i) => (
          <path
            key={i}
            d={i % 5 === 0 ? "M0 -51V-65" : "M0 -54V-60"}
            strokeWidth={i % 5 === 0 ? 2.6 : 1.6}
            transform={`translate(88 82) rotate(${angle(i / 20 - 1)})`}
            stroke={i <= (weight + 1) * 20 ? "var(--positive)" : "var(--edge)"}
          />
        ))}
        <circle cx="88" cy="82" r="46" fill="var(--tile)" />
        <path
          transform={`rotate(${angle(weight)} 88 82)`}
          d="M88 39v11"
          stroke="var(--positive)"
          strokeWidth="4"
          strokeLinecap="round"
        />
      </g>
      <g textAnchor="middle">
        <text x="88" y="90" fontSize="26">
          {weight.toFixed(2)}
        </text>
        <text x="24" y="135">
          −1
        </text>
        <text x="151" y="135">
          1.5
        </text>
        <text x="88" y="169">
          Weight
        </text>
        <text x="243" y="169">
          Output
        </text>
      </g>
      <rect
        x="224"
        y={y(1.1)}
        width="38"
        height={1.1 * 108}
        fill="var(--hover)"
      />
      <rect
        x="224"
        y={y(output)}
        width="38"
        height={output * 108}
        fill="var(--positive)"
      />
      <path
        d={`M216 ${y(0.7)}H351`}
        stroke="var(--ink)"
        strokeDasharray="4 3"
        strokeWidth="2"
      />
      <text x="271" y={y(0.7) - 8}>
        Goal 0.70
      </text>
      <text x="271" y="126" fontSize="27" fill="var(--positive)">
        {output.toFixed(2)}
      </text>
      <circle
        cx="88"
        cy="82"
        r="76"
        fill="transparent"
        style={{ touchAction: "none", cursor: "grab" }}
        onPointerDown={(e) => {
          if (e.isPrimary && e.button === 0) {
            e.currentTarget.setPointerCapture(e.pointerId);
            point(e);
          }
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) point(e);
        }}
      />
    </svg>
  );
}

// The test samples, background and hit count all use evaluate()'s z >= 0 rule.
function Regions({ trial }: { trial: ReturnType<typeof xorTrial> }) {
  const a = scratch(trial.net);
  const predictsSquare = (x: number, y: number) =>
    forward(trial.net, trial.w, x, y, a) >= 0;
  const strips: string[] = [];
  const boundary: string[] = [];
  const above: boolean[] = [];

  for (let j = 0; j < 80; j++) {
    let start = -1;
    for (let i = 0; i <= 80; i++) {
      const square = i < 80 && predictsSquare((i - 39.5) / 40, (39.5 - j) / 40);
      if (i < 80) {
        if (j > 0 && square !== above[i]) boundary.push(`M${i} ${j}h1`);
        if (i > 0 && square !== (start !== -1)) boundary.push(`M${i} ${j}v1`);
        above[i] = square;
      }
      if (square && start === -1) start = i;
      if (!square && start !== -1) {
        strips.push(`M${start} ${j}H${i}v1H${start}Z`);
        start = -1;
      }
    }
  }
  return (
    <svg
      className="ac-region"
      viewBox="0 0 80 80"
      role="img"
      aria-label={`Sampled decision regions. ${trial.validation.length * trial.accuracy} of ${trial.validation.length} unseen examples sorted correctly. Crosses mark errors.`}
    >
      <rect width="80" height="80" fill="var(--selection)" />
      <path d={strips.join("")} fill="var(--tint)" />
      <path
        d={boundary.join("")}
        stroke="var(--ink)"
        strokeWidth=".45"
        fill="none"
      />
      {trial.validation.map(({ x, y, label }, i) => {
        const hit = predictsSquare(x, y) === Boolean(label);
        return (
          <g key={i} transform={`translate(${40 + x * 40},${40 - y * 40})`}>
            {label ? (
              <rect
                x="-.85"
                y="-.85"
                width="1.7"
                height="1.7"
                fill="var(--negative)"
              />
            ) : (
              <circle r=".94" fill="var(--positive)" />
            )}
            {!hit && (
              <path
                d="M-1.16 -1.16L1.16 1.16 M-1.16 1.16L1.16 -1.16"
                stroke="var(--ink)"
                strokeWidth=".46"
              />
            )}
          </g>
        );
      })}
    </svg>
  );
}

function Plot({
  result,
  value,
  set,
}: {
  result: Extract<Result, { kind: "slope" | "checkpoints" }>;
  value: number;
  set: (v: number) => void;
}) {
  const slope = result.kind === "slope";
  const index = slope ? Math.round((value + 2) * 20) : value;
  const lines = slope
    ? [result.slope.values]
    : [result.runs.map((r) => r.train), result.runs.map((r) => r.validation)];
  const min = Math.floor(Math.min(...lines.flat()) * 20) / 20,
    max = Math.ceil(Math.max(...lines.flat()) * 20) / 20;
  const y = (v: number) => 133 - ((v - min) / (max - min)) * 106;
  // The saved passes are irregularly spaced. Keep the chart in units of
  // training passes and the stepper in units of available checkpoints.
  const x = (i: number) =>
    55 +
    288 *
      (slope
        ? i / (lines[0].length - 1)
        : result.runs[i].epoch / result.runs[result.runs.length - 1].epoch);
  const drag = (e: React.PointerEvent<SVGSVGElement>) => {
    const m = e.currentTarget.getScreenCTM();
    if (!m) return;
    const hit = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    if (e.type === "pointerdown") {
      if (
        !e.isPrimary ||
        e.button !== 0 ||
        hit.x < x(0) - 14 ||
        hit.y < 8 ||
        hit.y > 164
      )
        return;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    const i = slope
      ? Math.max(
          0,
          Math.min(
            lines[0].length - 1,
            Math.round((hit.x - x(0)) / (x(1) - x(0))),
          ),
        )
      : result.runs.reduce(
          (best, _, j) =>
            Math.abs(hit.x - x(j)) < Math.abs(hit.x - x(best)) ? j : best,
          0,
        );
    if (i !== index) set(slope ? (i - 40) / 20 : i);
  };
  return (
    <>
      <div className="ac-readout">
        <span>
          {slope ? "Start" : "Practice"}{" "}
          <b>{fmt(slope ? result.slope.before : result.current.train)}</b>
        </span>
        <span>
          {slope ? "Loss now" : "Validation"}{" "}
          <b>{fmt(slope ? result.loss : result.current.validation)}</b>
        </span>
      </div>
      <svg
        className="ac-chart"
        onPointerDown={drag}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) drag(e);
        }}
        viewBox="0 0 364 180"
        role="img"
        aria-label={
          slope
            ? "Loss by change in one weight. Dotted line marks the starting loss."
            : "Loss at each saved checkpoint. Dotted practice line and solid validation line."
        }
      >
        <text x="4" y="15">
          Loss ↓
        </text>
        {[min, max].map((v) => (
          <g key={v}>
            <path d={`M55 ${y(v)}H343`} stroke="var(--edge)" />
            <text x="4" y={y(v) + 5}>
              {v.toFixed(2)}
            </text>
          </g>
        ))}
        <path d={`M${x(index)} 18V137`} stroke="var(--soft)" />
        {slope && (
          <path
            d={`M55 ${y(result.slope.before)}H343`}
            stroke="var(--ink)"
            strokeDasharray="4 4"
            strokeWidth="1.75"
          />
        )}
        {lines.map((line, i) => (
          <g
            key={i}
            stroke={slope || i ? "var(--positive)" : "var(--ink)"}
            fill="none"
          >
            <polyline
              strokeWidth="2.7"
              strokeDasharray={!slope && !i ? "6 4" : undefined}
              points={line.map((n, j) => x(j) + "," + y(n)).join(" ")}
            />
            {line.map((n, j) =>
              slope && j !== index ? null : (
                <circle
                  key={j}
                  cx={x(j)}
                  cy={y(n)}
                  r={index === j ? 6 : 3}
                  strokeWidth="2"
                  fill="var(--panel)"
                />
              ),
            )}
          </g>
        ))}
        <g textAnchor="middle">
          {(slope ? [-2, -1, 0, 1, 2] : [0, 100, 200, 300, 400, 500, 600]).map(
            (n, i) => (
              <text
                x={
                  slope
                    ? x(i * 20)
                    : 55 + (288 * n) / result.runs[result.runs.length - 1].epoch
                }
                key={i}
                y="153"
              >
                {n}
              </text>
            ),
          )}
          <text x="195" y="177">
            {slope ? "Change in weight" : "Training passes at each checkpoint"}
          </text>
        </g>
      </svg>
    </>
  );
}

function Activity({
  result,
  value,
  set,
  muted,
  mute,
}: {
  result: Result;
  value: number;
  set: (n: number) => void;
  muted: number[];
  mute: (ids: number[]) => void;
}) {
  if (result.kind === "xor") {
    const { trial } = result;
    return (
      <div className="ac-xor">
        <Regions trial={trial} />
        <div>
          <span>Correct</span>
          <strong>{(100 * trial.accuracy).toFixed(1)}%</strong>
          <span>
            {trial.accuracy * trial.validation.length} of{" "}
            {trial.validation.length} new points
          </span>
          <p>
            {value === 0
              ? "One straight cut"
              : "With " +
                value +
                " extra " +
                (value === 1 ? "neuron" : "neurons")}
          </p>
          <div className="ac-choices" role="group" aria-label="Extra neurons">
            {counts.map((n) => (
              <button key={n} aria-pressed={value === n} onClick={() => set(n)}>
                {n}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }
  if (result.kind === "digits") {
    const { signal, reference } = result;
    const max = Math.max(...reference.layers[2]);
    return (
      <>
        <div className="ac-digit">
          <svg viewBox="-1 -1 14 14" aria-label="Fixed sample seven" role="img">
            <Strokes ink={examples[7]} />
          </svg>
          <span>
            Original<b>{reference.winner}</b>
          </span>
          <ArrowRight />
          <span>
            Now<b>{signal.winner}</b>
          </span>
          <span>
            Score for 3<strong>{percent(signal.layers[3][3])}</strong>
          </span>
        </div>
        <div className="ac-bars">
          {reference.layers[2].map((v, i) => {
            const n = 32 + i,
              off = muted.includes(n);
            return (
              <button
                key={i}
                aria-pressed={off}
                aria-label={`${off ? "Restore" : "Silence"} neuron ${i + 1}`}
                aria-description={
                  v === 0
                    ? "Zero signal. This switch has no effect."
                    : undefined
                }
                onClick={() =>
                  mute(off ? muted.filter((k) => k !== n) : [...muted, n])
                }
              >
                <span>
                  {off ? (
                    "×"
                  ) : !v ? (
                    <small>0</small>
                  ) : (
                    <i style={{ height: (v / max) * 100 + "%" }} />
                  )}
                </span>
                {i + 1}
              </button>
            );
          })}
        </div>
        <div className="ac-repair">
          <span>{muted.length} off · 0 means no signal</span>
          <button onClick={() => mute([])} disabled={!muted.length}>
            Restore all
          </button>
        </div>
      </>
    );
  }
  const dial = result.kind === "dial",
    epoch = result.kind === "checkpoints";
  const name = dial
    ? "Signal weight"
    : epoch
      ? "Evaluation checkpoint"
      : "Weight change";
  const text = epoch ? result.current.epoch + " passes" : value.toFixed(2);
  const min = dial ? -1 : epoch ? 0 : -2,
    max = dial ? 1.5 : epoch ? 6 : 2,
    step = epoch ? 1 : 0.05;
  return (
    <>
      {dial ? (
        <>
          <div className="ac-equation">
            Input 0.80 × {text} − 0.10 {value * 0.8 < 0.1 ? "→" : "="}{" "}
            <b>{result.y.toFixed(2)}</b>
          </div>
          <Dial weight={value} output={result.y} set={set} />
        </>
      ) : (
        <Plot result={result} value={value} set={set} />
      )}
      <div className="ac-slider">
        <div>
          <span>{name}</span>
          <b>{text}</b>
        </div>
        <button
          aria-label={epoch ? "Earlier checkpoint" : "Decrease by 0.05"}
          disabled={value <= min}
          onClick={() => set(+(value - step).toFixed(2))}
        >
          −
        </button>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          aria-label={name}
          aria-valuetext={
            dial
              ? text + ", output " + result.y.toFixed(2)
              : epoch
                ? text + ", validation loss " + fmt(result.current.validation)
                : text + ", loss " + fmt(result.loss)
          }
          value={value}
          onChange={(e) => set(+e.target.value)}
        />
        <button
          aria-label={epoch ? "Later checkpoint" : "Increase by 0.05"}
          disabled={value >= max}
          onClick={() => set(+(value + step).toFixed(2))}
        >
          +
        </button>
      </div>
    </>
  );
}

// Try both switches separately on this very same 7. Players can find
// different working pairs and a single switch can change other scores too.
function PairResult({
  model,
  muted,
  result,
}: {
  model: Model;
  muted: number[];
  result: Extract<Result, { kind: "digits" }>;
}) {
  const singles = muted.map((id) => model(examples[7], [id]));
  const cases = [result.reference, ...singles, result.signal];
  const labels = ["Neither", ...muted.map((id) => String(id - 31)), "Both"];
  const winner = result.signal.winner;
  return (
    <>
      <table className="ac-pair">
        <thead>
          <tr>
            <th scope="col">Off</th>
            <th scope="col">Guess</th>
            <th scope="col">Score for {winner}</th>
          </tr>
        </thead>
        <tbody>
          {cases.map((c, i) => (
            <tr key={labels[i]}>
              <th scope="row">{labels[i]}</th>
              <td>{c.winner}</td>
              <td>{percent(c.layers[3][winner])}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        {singles.every((s) => s.winner !== winner)
          ? "Neither switch alone puts " +
            winner +
            " ahead. Together they change the winner."
          : "One switch already puts " +
            winner +
            " ahead. Compare its score with both off."}
      </p>
    </>
  );
}

function Puzzle({
  id,
  model,
  complete,
  next,
}: {
  id: number;
  model: Model;
  complete: () => void;
  next: () => void;
}) {
  const [value, set] = useState(id === 0 ? 0.35 : 0);
  const [muted, mute] = useState<number[]>([]);
  const [checked, check] = useState(false),
    [hint, reveal] = useState(false);
  const slope = useMemo(() => (id === 2 ? makeSlope() : null), [id]);
  const runs = useMemo(() => (id === 4 ? generalization() : null), [id]);
  const result = useMemo(
    () =>
      assess(id, value, muted, (mask) => model(examples[7], mask), slope, runs),
    [id, value, muted, model, slope, runs],
  );
  const puzzle = puzzles[id],
    solved = checked && result.pass;
  const prompt =
    result.kind === "dial"
      ? "Watch the blue bar. The dotted mark is the goal."
      : result.kind === "xor"
        ? "Change the number of extra neurons. The points stay fixed."
        : result.kind === "slope"
          ? "Drag the dot left or right. Can you get it below the dotted line?"
          : result.kind === "digits"
            ? "Try removing one strong signal. What changes?"
            : "Follow the solid validation line. Does it keep falling?";
  const [tried, tryIt] = useState(false);
  function observation() {
    switch (result.kind) {
      case "dial":
        return result.y === 0
          ? "The output stops at zero. Turn the weight up to lift it."
          : result.pass
            ? "The blue bar touches the dotted line. What did the −0.10 do?"
            : `The bar is ${Math.abs(result.y - 0.7).toFixed(2)} ${result.y > 0.7 ? "above" : "below"} the target.`;
      case "xor":
        return result.trial.accuracy >= 0.95
          ? value === counts.at(-1)
            ? "The largest choice clears 95%. Can you stay above 95% with fewer neurons?"
            : "Look at the two orange corners. Does the next smaller model separate them too?"
          : "Look at the crosses in the corners. Try adding more neurons to separate the shapes.";
      case "slope":
        return value === 0
          ? prompt
          : `Your step ${result.loss < result.slope.before ? "lowered" : "raised"} the penalty by about ${fmt(Math.abs(result.loss - result.slope.before))}.`;
      case "digits":
        return muted.length > 2
          ? "Leave only two signals off."
          : muted.some((i) => !result.reference.layers[2][i - 32])
            ? "A zero sends no signal. Switch it back on and try a blue bar."
            : muted.length === 2
              ? result.pass
                ? "The guess changed. Check your pair to see why."
                : "It still reads " +
                  result.signal.winner +
                  ". Restore one signal and try a different partner."
              : muted.length
                ? "Try a second bar and watch the score for 3."
                : prompt;
      case "checkpoints":
        return (
          "Validation loss is " +
          fmt(result.current.validation) +
          ". See whether a nearby checkpoint does better."
        );
    }
  }
  function restart() {
    set(id === 0 ? 0.35 : 0);
    mute([]);
    check(false);
    tryIt(false);
    reveal(false);
  }
  const feedback = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (hint || checked) feedback.current?.scrollIntoView({ block: "nearest" });
  }, [checked, hint]);
  return (
    <div className="ac-page">
      <div className="ac-copy">
        <h2 tabIndex={-1}>{puzzle.goal}</h2>
        <p>{puzzle.intro}</p>
      </div>
      <div className="ac-stage">
        <Activity
          result={result}
          value={value}
          set={(v) => {
            set(v);
            check(false);
            tryIt(true);
          }}
          muted={muted}
          mute={(ids) => {
            mute(ids);
            check(false);
            tryIt(true);
          }}
        />
      </div>
      <div className="ac-reply" ref={feedback}>
        <div role="status" className="ac-feedback">
          <p>
            {checked && <b>{solved ? "Solved." : "Try again."}</b>}{" "}
            {solved
              ? puzzle.take
              : checked
                ? result.response
                : tried
                  ? observation()
                  : prompt}
          </p>
          {solved && result.kind === "digits" ? (
            <PairResult muted={muted} model={model} result={result} />
          ) : (
            solved && <p>{puzzle.link}</p>
          )}
          {hint && !solved && <p>{puzzle.hint}</p>}
        </div>
        <div className="ac-actions">
          <button
            className="primary"
            onClick={() => {
              if (solved) next();
              else {
                check(true);
                if (result.pass) {
                  reveal(false);
                  complete();
                }
              }
            }}
          >
            {solved ? (
              <>
                {id === puzzles.length - 1 ? "Train a model" : "Next lesson"}{" "}
                <ArrowRight size={17} />
              </>
            ) : (
              <>
                Check answer <Check size={17} />
              </>
            )}
          </button>
          {!solved && (
            <button
              className="text"
              aria-expanded={hint}
              onClick={() => reveal(!hint)}
            >
              <Lightbulb size={17} />
              {hint ? "Hide hint" : "Show hint"}
            </button>
          )}
          <button
            aria-label="Reset puzzle"
            title="Reset puzzle"
            onClick={restart}
          >
            <RotateCcw size={17} />
          </button>
        </div>
      </div>
      <details className="ac-math">
        <summary>How it works</summary>
        <p>{result.detail}</p>
      </details>
    </div>
  );
}

export function Academy({ model }: { model: Model }) {
  const [done, setDone] = useState(readProgress);
  const [id, go] = useState(() =>
    Math.max(
      0,
      puzzles.findIndex((_, i) => !done.includes(i)),
    ),
  );
  const [saved, persist] = useState(true),
    [clearing, ask] = useState(false),
    [resetId, reset] = useState(0);
  const page = useRef<HTMLElement>(null);
  const last = useRef(id);
  useEffect(() => {
    if (last.current !== id) {
      last.current = id;
      const heading = page.current?.querySelector("h2");
      heading?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  }, [id]);
  function write(ids: number[]) {
    setDone(ids);
    try {
      localStorage.setItem(progressKey, JSON.stringify(ids));
      persist(true);
    } catch {
      persist(false);
    }
  }
  function move(i: number) {
    go(i);
    window.scrollTo(0, 0);
    ask(false);
  }
  return (
    <main className="wrap ac" ref={page}>
      <div className="ac-top">
        <h1>
          Puzzles <span>· {puzzles[id].name}</span>
        </h1>
        <div>
          {" "}
          Solved{" "}
          <span aria-label="Lessons solved">
            {done.length} / {puzzles.length}
          </span>
        </div>
      </div>
      <div className="ac-track" role="navigation" aria-label="Choose a lesson">
        {puzzles.map((p, i) => (
          <button
            key={i}
            aria-label={`Lesson ${i + 1} · ${p.name}${done.includes(i) ? " · solved" : ""}`}
            aria-current={id === i ? "step" : undefined}
            onClick={() => move(i)}
          >
            <span>{i + 1}</span>
            {done.includes(i) && <Check size={15} />}
            <strong>{p.name}</strong>
          </button>
        ))}
      </div>
      <Puzzle
        key={id + "-" + resetId}
        id={id}
        model={model}
        complete={() => {
          if (!done.includes(id)) write([...done, id]);
        }}
        next={() => {
          if (id === puzzles.length - 1) location.hash = "training";
          else move(id + 1);
        }}
      />
      <div className="ac-bottom">
        <span>
          {!saved
            ? "Storage unavailable. Progress lasts until you leave Puzzles."
            : done.length === puzzles.length
              ? "All five complete. Try your own drawing in Digit Lab."
              : "Progress is saved on this device. Choose any lesson."}
        </span>
        {done.length === puzzles.length && (
          <a href="#digits/draw">
            Try your own digit <ArrowRight size={16} />
          </a>
        )}
        {clearing ? (
          <>
            <button onClick={() => ask(false)}>Cancel</button>
            <button
              onClick={() => {
                write([]);
                move(0);
                reset((n) => n + 1);
              }}
            >
              Clear results
            </button>
          </>
        ) : (
          <button className="text" onClick={() => ask(true)}>
            <RotateCcw size={14} /> Reset progress
          </button>
        )}
      </div>
    </main>
  );
}
