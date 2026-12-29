import { useState, useMemo, useRef, useEffect } from "react";
import {
  ArrowRight,
  Check,
  Lightbulb,
  RotateCcw,
  GraduationCap,
} from "lucide-react";
import { examples, type loadModel } from "../model";
import { forward, scratch } from "../learning";
import {
  lessons,
  readProgress,
  progressKey,
  xorTrial,
  activation,
  slopeTrial,
  generalization,
} from "./lessons";
type Model = Awaited<ReturnType<typeof loadModel>>;
type Grade = (pass: boolean, why: string) => void;
const fmt = (v: number) => v.toFixed(4);
function Test({
  pass,
  why,
  grade,
}: {
  pass: boolean;
  why: string;
  grade: Grade;
}) {
  return (
    <button className="primary" onClick={() => grade(pass, why)}>
      Check answer <Check size={16} />
    </button>
  );
}
function SignalTask({ grade }: { grade: Grade }) {
  const [w, set] = useState(0.35);
  const y = activation(w);
  return (
    <>
      <div className="neuronDial">
        <svg viewBox="0 0 460 155" aria-label={"ReLU output " + y.toFixed(2)}>
          <path d="M64 76H398" stroke="#334c65" strokeWidth="2" />
          <path
            d="M64 76H218"
            stroke="#95caff"
            strokeWidth={Math.abs(w) * 5 + 1}
          />
          <path d="M222 76H398" stroke="#7af5e2" strokeWidth={y * 5 + 1} />
          {["0.80", "ReLU", y.toFixed(2)].map((v, i) => (
            <g key={i}>
              <circle
                cx={62 + i * 168}
                cy="76"
                r="43"
                fill={i === 2 ? "#0c343a" : "#142239"}
                stroke={i === 2 ? "#75ecda" : "#7099d7"}
                strokeWidth="2"
              />
              <text
                x={62 + i * 168}
                y="82"
                fill="#efffff"
                textAnchor="middle"
                fontSize="18"
              >
                {v}
              </text>
              <text
                x={62 + i * 168}
                y="144"
                textAnchor="middle"
                fontSize="13"
                fill="#98b0cb"
              >
                {["Input", "Bias −0.1", "Output"][i]}
              </text>
            </g>
          ))}
        </svg>
        <label>
          Weight <b>{w.toFixed(2)}</b>
          <input
            aria-label="Signal weight"
            type="range"
            min="-1"
            max="1.5"
            step=".05"
            value={w}
            onChange={(e) => set(+e.target.value)}
          />
        </label>
      </div>
      <Test
        pass={Math.abs(y - 0.7) < 0.001}
        why={
          y < 0.7
            ? "The output is too low. Increase the weight."
            : "The output is too high. Reduce the weight."
        }
        grade={grade}
      />
    </>
  );
}
function CapacityTask({ grade }: { grade: Grade }) {
  const [width, set] = useState(0);
  const trial = useMemo(() => xorTrial(width), [width]);
  const a = scratch(trial.net);
  return (
    <>
      <div className="xorTrial">
        <svg viewBox="0 0 24 24" aria-label="Trained decision boundary">
          {Array.from({ length: 576 }, (_, i) => {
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
                fill={z > 0 ? "#ffad67" : "#65e9ff"}
                opacity={0.22 + 0.67 * Math.abs(Math.tanh(z / 3))}
              />
            );
          })}
          {[4, 20].flatMap((x) =>
            [4, 20].map((y) => (
              <circle
                key={x + "-" + y}
                cx={x}
                cy={y}
                r="1.1"
                stroke="#020817"
                fill={x === y ? "#65e9ff" : "#ffad67"}
                strokeWidth=".23"
              />
            )),
          )}
        </svg>
        <div>
          <small>Validation accuracy</small>
          <strong>{(trial.accuracy * 100).toFixed(1)}%</strong>
          <small>Hidden units</small>
          <div className="toolrow">
            {[0, 1, 4, 8].map((n) => (
              <button aria-pressed={n === width} onClick={() => set(n)} key={n}>
                {n}
              </button>
            ))}
          </div>
        </div>
      </div>
      <Test
        pass={trial.accuracy >= 0.95}
        why="The boundary still misses a corner. Increase the model's capacity."
        grade={grade}
      />
    </>
  );
}
function SlopeTask({ grade }: { grade: Grade }) {
  const [delta, set] = useState(0);
  const trial = useMemo(slopeTrial, []);
  const after = trial.loss(delta);
  return (
    <>
      <div className="derivatives">
        {["Slope", "Loss before", "Loss after"].map((s, i) => (
          <div key={s}>
            <small>{s}</small>
            <b>{fmt([trial.slope, trial.before, after][i])}</b>
          </div>
        ))}
      </div>
      <label>
        Weight change <b>{delta.toFixed(2)}</b>
        <input
          aria-label="Weight change"
          type="range"
          min="-2"
          max="2"
          step=".05"
          value={delta}
          onChange={(e) => set(+e.target.value)}
        />
      </label>
      <Test
        grade={grade}
        pass={after < trial.before - 1e-7}
        why="Loss has not dropped yet. Try a shorter step in the downhill direction."
      />
    </>
  );
}
function DigitTask({ grade, model }: { grade: Grade; model: Model }) {
  const [muted, mute] = useState<number[]>([]);
  const reference = useMemo(() => model(examples[7], []), [model]);
  const f = model(examples[7], muted);
  const max = Math.max(...reference.layers[2]);
  return (
    <>
      <div className="digitChallenge">
        <small>
          Input 7 · Prediction <strong>{f.winner}</strong> · Score{" "}
          {(100 * f.layers[3][f.winner]).toFixed(1)}%
        </small>
        <div>
          {reference.layers[2].map((v, i) => {
            const id = 32 + i,
              off = muted.includes(id);
            return (
              <button
                key={i}
                aria-label={"Silence neuron " + (i + 1)}
                aria-pressed={off}
                disabled={!off && muted.length >= 2}
                onClick={() =>
                  mute(off ? muted.filter((n) => n !== id) : [...muted, id])
                }
              >
                <i style={{ height: 5 + (v / max) * 44 + "px" }} />
                {i + 1}
              </button>
            );
          })}
        </div>
      </div>
      <Test
        grade={grade}
        pass={muted.length === 2 && f.winner === 3}
        why="That combination still favors another digit. Turn one unit back on and try a different pair."
      />
    </>
  );
}
function OverfitTask({ grade }: { grade: Grade }) {
  const [index, set] = useState(0);
  const runs = useMemo(generalization, []);
  const least = Math.min(...runs.map((r) => r.validation));
  const current = runs[index];
  const x = (i: number) => 12 + i * 76;
  return (
    <>
      <div className="lossLesson">
        <div className="legend">
          <span>Train {fmt(current.train)}</span>
          <span>Validation {fmt(current.validation)}</span>
        </div>
        <svg viewBox="0 0 480 118">
          {(["train", "validation"] as const).map((key, j) => (
            <g key={key}>
              <polyline
                points={runs
                  .map((p, i) => x(i) + "," + (140 - 180 * p[key]))
                  .join(" ")}
                fill="none"
                stroke={j ? "#ffb05f" : "#67eff9"}
                strokeWidth="3"
              />
              {runs.map((p, i) => (
                <circle
                  key={i}
                  cx={x(i)}
                  cy={140 - 180 * p[key]}
                  r={index === i ? 6 : 3}
                  fill={j ? "#ffb05f" : "#67eff9"}
                />
              ))}
            </g>
          ))}
        </svg>
        <label>
          Epoch {current.epoch}
          <input
            type="range"
            min="0"
            max="6"
            value={index}
            aria-label="Evaluation checkpoint"
            onChange={(e) => set(+e.target.value)}
          />
        </label>
      </div>
      <Test
        grade={grade}
        pass={current.validation === least}
        why="Another checkpoint has a lower orange value. Compare neighboring checkpoints."
      />
    </>
  );
}
function Lesson({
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
  const [result, setResult] = useState<{ pass: boolean; why: string } | null>(
    null,
  );
  const [hint, reveal] = useState(false);
  const details = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (result || hint) details.current?.scrollIntoView({ block: "nearest" });
  }, [result, hint]);
  const item = lessons[id];
  const grade: Grade = (pass, why) => {
    setResult({ pass, why });
    if (pass) complete();
  };
  return (
    <section className="lesson">
      <div className="eyebrow">
        0{id + 1} / {item.tag}
      </div>
      <h2 tabIndex={-1}>{item.name}</h2>
      <p>{item.explain}</p>
      <h3>{item.goal}</h3>
      <div
        className="activity"
        onChange={() => setResult(null)}
        onClickCapture={() => setResult(null)}
      >
        {id === 0 ? (
          <SignalTask grade={grade} />
        ) : id === 1 ? (
          <CapacityTask grade={grade} />
        ) : id === 2 ? (
          <SlopeTask grade={grade} />
        ) : id === 3 ? (
          <DigitTask grade={grade} model={model} />
        ) : (
          <OverfitTask grade={grade} />
        )}
      </div>
      <div className="lessonResult" ref={details}>
        {result && (
          <div className="feedback" role="status">
            <strong>{result.pass ? "Solved. " : "Try again. "}</strong>
            {result.pass ? item.insight : result.why}
            {result.pass && (
              <button onClick={next}>
                {id === lessons.length - 1 ? "Explore the lab" : "Next lesson"}
                <ArrowRight size={15} />
              </button>
            )}
          </div>
        )}
        {!result?.pass && (
          <button
            className="hintButton"
            aria-expanded={hint}
            onClick={() => reveal(!hint)}
          >
            <Lightbulb size={16} />
            {hint ? "Hide hint" : "Show hint"}
          </button>
        )}
        {hint && !result?.pass && <p>{item.hint}</p>}
      </div>
    </section>
  );
}
export function Academy({ model }: { model: Model }) {
  const [done, set] = useState(readProgress);
  const [id, go] = useState(() =>
    Math.max(
      0,
      lessons.findIndex((_, i) => !done.includes(i)),
    ),
  );
  const [saved, persist] = useState(true);
  const [clearing, ask] = useState(false);
  const strip = useRef<HTMLDivElement>(null);
  const lastId = useRef(id);
  const [resetId, reset] = useState(0);
  useEffect(() => {
    if (lastId.current !== id) {
      lastId.current = id;
      const header = strip.current
        ?.closest(".academyGrid")
        ?.querySelector<HTMLElement>(".lesson h2");
      header?.focus({ preventScroll: true });
      header?.scrollIntoView({ block: "nearest" });
    }
    const row = strip.current!,
      active = row.children[id] as HTMLElement;
    if (row.scrollWidth > row.clientWidth) {
      row.scrollLeft =
        active.offsetLeft -
        row.offsetLeft -
        (row.clientWidth - active.offsetWidth) / 2;
    }
  }, [id]);
  function write(ids: number[]) {
    if (!ids.length) reset((n) => n + 1);
    set(ids);
    ask(false);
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
    <main className="wrap experiment academy">
      <div className="intro">
        <div>
          <h1>Academy</h1>
          <p>
            Five experiments to understand what happens between input and
            prediction.
          </p>
        </div>
      </div>
      <div className="academyGrid">
        <section className="curriculum">
          <h2>
            <GraduationCap />
            Your progress{" "}
            <small>
              {done.length} / {lessons.length}
            </small>
          </h2>
          <div className="progressLine">
            <i style={{ width: (done.length / lessons.length) * 100 + "%" }} />
          </div>
          <div className="lessons" ref={strip}>
            {lessons.map((l, i) => (
              <button
                className="lessonLink"
                aria-label={
                  "Lesson " +
                  (i + 1) +
                  ", " +
                  l.name +
                  (done.includes(i) ? ", complete" : "")
                }
                title={l.name}
                key={i}
                aria-current={id === i ? "step" : undefined}
                onClick={() => move(i)}
              >
                <span>
                  {done.includes(i) ? (
                    <Check size={17} aria-label="Complete" />
                  ) : (
                    "0" + (i + 1)
                  )}
                </span>
                <div>
                  <small>{l.tag}</small>
                  {l.name}
                </div>
              </button>
            ))}
          </div>
          <small>
            {saved
              ? "Progress stays on this device."
              : "Storage unavailable. Progress stays in this tab."}
          </small>
          {done.length > 0 &&
            (clearing ? (
              <div className="toolrow">
                <button onClick={() => ask(false)}>Cancel</button>
                <button
                  onClick={() => {
                    write([]);
                    go(0);
                  }}
                >
                  Clear results
                </button>
              </div>
            ) : (
              <button className="hintButton" onClick={() => ask(true)}>
                <RotateCcw size={14} />
                Reset progress
              </button>
            ))}
        </section>
        <Lesson
          key={id + "-" + resetId}
          id={id}
          model={model}
          complete={() => {
            if (!done.includes(id)) write([...done, id]);
          }}
          next={() => {
            if (id === lessons.length - 1) location.hash = "training";
            else move(id + 1);
          }}
        />
      </div>
    </main>
  );
}
