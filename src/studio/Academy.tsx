import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Check, Lightbulb, RotateCcw } from "lucide-react";
import { examples } from "../model";
import type { Model } from "../discovery/story";
import { Strokes } from "../discovery/Opening";
import {
  assess,
  makeSlope,
  puzzles,
  type Result,
} from "../discovery/activities";
import { progressKey, readProgress, generalization } from "./lessons";
import { forward, scratch } from "../learning";

const fire = "#ffa269",
  ice = "#7af1ff",
  white = "#f6f6ff";
const series = (n: number) => Array.from({ length: n }, (_, i) => i);
const fmt = (v: number) => v.toFixed(4);

function Dial({ output, weight }: { output: number; weight: number }) {
  const y = (v: number) => 181 - v * 130;
  return (
    <svg
      className="ac-dial"
      viewBox="0 0 435 224"
      role="img"
      aria-label={`Input 0.80. Weight ${weight}. Output ${output.toFixed(2)}. Goal 0.70`}
    >
      <g stroke={ice}>
        {series(12).map((i) => (
          <path
            key={i}
            d={`M15 ${59 + i * 8}C66 ${59 + i * 8} 85 104 114 104`}
            opacity={0.65}
          />
        ))}
      </g>
      {series(14).map((i) => (
        <path
          key={i}
          d={`M158 104C225 104 222 ${181 - output * i * 10} 294 ${181 - output * i * 10}`}
          fill="none"
          stroke={fire}
          opacity={output > 0.001 ? 0.7 : 0.07}
        />
      ))}
      {series(29).map((i) => (
        <path
          key={i}
          transform={`translate(142 104) rotate(${-124 + (i * 248) / 28})`}
          d="M0 -45v-9"
          stroke={i <= ((weight + 1) / 2.5) * 28 ? ice : "#3c4664"}
          strokeWidth="3"
        />
      ))}
      <circle cx="142" cy="104" r="36" fill="#151e32" stroke={ice} />
      <path
        transform={`rotate(${((weight + 1) / 2.5) * 248 - 124} 142 104)`}
        d="M142 79v-11"
        stroke={white}
        strokeWidth="4"
      />
      <text x="142" y="112" fill={white} textAnchor="middle" fontSize="21">
        {weight.toFixed(2)}
      </text>
      <rect x="294" y="29" height="152" width="38" fill="#343d59" />
      <rect
        x="294"
        y={y(output)}
        height={130 * output}
        width="38"
        fill={fire}
      />
      <path
        d={`M277 ${y(0.7)}H421`}
        stroke={white}
        strokeDasharray="4 4"
        strokeWidth="2"
      />
      <g fontSize="15" fill={white}>
        <text x="344" y={y(0.7) - 10}>
          Goal 0.70
        </text>
        <text x="14" y="39" fill={ice}>
          0.80
        </text>
        <text x="14" y="208">
          Input
        </text>
        <text x="142" y="208" textAnchor="middle">
          Weight
        </text>
        <text x="313" y="208" textAnchor="middle">
          Output
        </text>
      </g>
      <text x="345" y="170" fontSize="31" fill={fire}>
        {output.toFixed(2)}
      </text>
    </svg>
  );
}
function Plot({
  result,
  value,
}: {
  result: Extract<Result, { kind: "slope" | "checkpoints" }>;
  value: number;
}) {
  const slope = result.kind === "slope";
  const index = slope ? Math.round((value + 2) * 20) : value;
  const lines = slope
    ? [result.slope.values]
    : [result.runs.map((r) => r.train), result.runs.map((r) => r.validation)];
  const min = Math.min(...lines.flat()),
    max = Math.max(...lines.flat());
  const y = (v: number) => 159 - ((v - min) / (max - min)) * 128;
  const x = (i: number) => 18 + (i / (lines[0].length - 1)) * 396;
  return (
    <>
      <div className="ac-readout">
        {slope ? (
          <>
            <span>
              Start <b>{fmt(result.slope.before)}</b>
            </span>
            <span>
              Loss <b>{fmt(result.loss)}</b>
            </span>
          </>
        ) : (
          <>
            <span>
              Practice <b>{fmt(result.current.train)}</b>
            </span>
            <span>
              Test <b>{fmt(result.current.validation)}</b>
            </span>
          </>
        )}
      </div>
      <svg
        className="ac-chart"
        viewBox="0 0 432 192"
        role="img"
        aria-label={
          slope
            ? "Measured loss against change in a single weight."
            : "Practice and test loss at successive checkpoints."
        }
      >
        <path d={`M${x(index)} 17V170`} stroke="#a2adce" />
        {slope && (
          <path
            d={`M18 ${y(result.slope.before)}h396`}
            stroke={ice}
            strokeDasharray="6 4"
          />
        )}
        {lines.map((line, i) => (
          <g key={i} stroke={i || slope ? fire : ice} fill="none">
            <polyline
              strokeWidth="3"
              strokeDasharray={!i && !slope ? "6 4" : undefined}
              points={line.map((n, j) => x(j) + "," + y(n)).join(" ")}
            />
            {line.map((n, j) =>
              slope && j !== index ? null : (
                <circle
                  key={j}
                  cx={x(j)}
                  cy={y(n)}
                  r={index === j ? 7 : 3}
                  fill={index === j ? white : "#0c1524"}
                  strokeWidth="2"
                />
              ),
            )}
          </g>
        ))}
        <g fontSize="13" fill="#bac6dd">
          {(slope ? [-2, -1, 0, 1, 2] : result.runs.map((r) => r.epoch)).map(
            (n, i) => (
              <text
                x={x(slope ? i * 20 : i)}
                key={i}
                y="188"
                textAnchor="middle"
              >
                {n}
              </text>
            ),
          )}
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
    const { trial } = result,
      a = scratch(trial.net);
    return (
      <div className="ac-xor">
        <svg
          viewBox="0 0 24 24"
          aria-label="Trained decision regions. Matching points are in the correct region."
          role="img"
        >
          {series(576).map((i) => {
            const x = i % 24,
              y = Math.floor(i / 24);
            const z = forward(
              trial.net,
              trial.w,
              (x - 11.5) / 12,
              (11.5 - y) / 12,
              a,
            );
            return (
              <rect
                key={i}
                x={x}
                y={y}
                width="1.02"
                height="1.02"
                fill={z > 0 ? fire : ice}
                opacity={0.24 + 0.61 * Math.abs(Math.tanh(z / 3))}
              />
            );
          })}
          {[5, 19].flatMap((x) =>
            [5, 19].map((y) =>
              x === y ? (
                <circle
                  key={x + "-" + y}
                  cx={x}
                  cy={y}
                  r="1.42"
                  fill={ice}
                  stroke="#0b0e1c"
                  strokeWidth=".38"
                />
              ) : (
                <rect
                  key={x + "-" + y}
                  x={x - 1.4}
                  y={y - 1.4}
                  width="2.8"
                  height="2.8"
                  stroke="#0b0e1c"
                  strokeWidth=".38"
                  fill={fire}
                />
              ),
            ),
          )}
        </svg>
        <div>
          <span>New points correct</span>
          <strong>{(100 * trial.accuracy).toFixed(1)}%</strong>
          <span>Extra neurons</span>
          <div className="ac-choices">
            {[0, 1, 4, 8].map((n) => (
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
          <svg viewBox="-1 -1 14 14" aria-label="Handwritten seven" role="img">
            <Strokes ink={examples[7]} />
          </svg>
          <ArrowRight />
          <b>{signal.winner}</b>
          <span>
            Score for 3
            <strong>{(100 * signal.layers[3][3]).toFixed(2)}%</strong>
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
                onClick={() =>
                  mute(off ? muted.filter((k) => k !== n) : [...muted, n])
                }
              >
                {off ? (
                  <span>×</span>
                ) : (
                  <i style={{ height: 4 + (v / max) * 35 }} />
                )}
                {i + 1}
              </button>
            );
          })}
        </div>
        <div className="ac-repair">
          <span>{muted.length} of 16 silent</span>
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
  const text = epoch ? "Epoch " + result.current.epoch : value.toFixed(2);
  return (
    <>
      {dial ? (
        <Dial weight={value} output={result.y} />
      ) : (
        <Plot result={result} value={value} />
      )}
      <label className="ac-slider">
        {name}
        <b>{text}</b>
        <input
          type="range"
          min={dial ? -1 : epoch ? 0 : -2}
          max={dial ? 1.5 : epoch ? 6 : 2}
          step={epoch ? 1 : 0.05}
          aria-label={name}
          aria-valuetext={
            dial
              ? text + ", output " + result.y.toFixed(2)
              : epoch
                ? text + ", test loss " + fmt(result.current.validation)
                : text + ", loss " + fmt(result.loss)
          }
          value={value}
          onChange={(e) => set(+e.target.value)}
        />
      </label>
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
  const feedback = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (hint || checked) feedback.current?.scrollIntoView({ block: "nearest" });
  }, [checked, hint]);
  return (
    <div className="ac-page">
      <div className="ac-copy">
        <div className="ds-kicker">
          Lesson 0{id + 1}　 /　 {puzzle.name}
        </div>
        <h2 tabIndex={-1}>
          {puzzle.lead} <em>{puzzle.end}</em>
        </h2>
        <p>{puzzle.intro}</p>
        <div className="ac-goal">
          <ArrowRight size={22} />
          {puzzle.goal}
        </div>
      </div>
      <div className="ac-lab">
        <div className="ac-stage">
          <Activity
            result={result}
            value={value}
            set={(v) => {
              set(v);
              check(false);
            }}
            muted={muted}
            mute={(ids) => {
              mute(ids);
              check(false);
            }}
          />
        </div>
        <div ref={feedback}>
          <div className="ac-actions">
            {solved ? (
              <button className="primary" onClick={next}>
                {id === puzzles.length - 1 ? "Explore the lab" : "Next lesson"}
                <ArrowRight size={17} />
              </button>
            ) : (
              <>
                <button
                  className="primary"
                  onClick={() => {
                    check(true);
                    if (result.pass) complete();
                  }}
                >
                  Check answer
                  <Check size={17} />
                </button>
                <button
                  className="text"
                  aria-expanded={hint}
                  onClick={() => reveal(!hint)}
                >
                  <Lightbulb size={17} />
                  {hint ? "Hide hint" : "Show hint"}
                </button>
              </>
            )}
          </div>
          <div role="status" className="ac-feedback">
            {checked && (
              <p>
                <b>{solved ? "Solved." : "Try again."}</b>{" "}
                {solved ? puzzle.take : result.response}
              </p>
            )}
            {solved && <p>{puzzle.link}</p>}
            {hint && !solved && <p>{puzzle.hint}</p>}
          </div>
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
    ask(false);
  }
  return (
    <main className="wrap ac" ref={page}>
      <div className="ac-top">
        <h1>Academy</h1>
        <span aria-label="Lessons solved">
          {done.length} / {puzzles.length}
        </span>
      </div>
      <div className="ac-track" role="navigation" aria-label="Choose a lesson">
        {puzzles.map((p, i) => (
          <button
            key={i}
            aria-label={`Lesson ${i + 1} · ${p.name}${done.includes(i) ? " · solved" : ""}`}
            aria-current={id === i ? "step" : undefined}
            onClick={() => move(i)}
          >
            {done.includes(i) ? <Check size={17} /> : <span>0{i + 1}</span>}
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
            ? "Storage unavailable. Progress lasts until you leave Academy."
            : done.length === puzzles.length
              ? "All five complete. Try your own drawing in Digit Lab."
              : "Progress is saved on this device. Choose any lesson."}
        </span>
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
