import { useEffect, useState } from "react";
import {
  ArrowRight,
  Check,
  ChartNoAxesCombined,
  Crosshair,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  StepForward,
} from "lucide-react";
import { dataset, evaluate, type Run } from "../learning.ts";
import { Boundary, guess } from "./Boundary";
import {
  bestStop,
  experiment,
  practice,
  stops,
  tasks,
  type Lesson,
  type Task,
} from "./lessons.ts";
import "./play.css";

const titles = {
  Rings: "Separate the two rings",
  XOR: "Can one line do it?",
  Spirals: "Untangle the spirals",
  Overfitting: "When should you stop?",
};
const prompts = {
  Rings:
    "Train the machine until every blue circle sits on blue and every orange square sits on orange.",
  XOR: "Opposite corners belong together. Try a model that can only draw one straight line.",
  Spirals:
    "Can you get 95% right on fresh points? Train on the two arms, then check the tips.",
  Overfitting:
    "Some examples have the wrong label. Watch what happens to errors on fresh points as training continues.",
};
const pct = (n: number) => (n * 100).toFixed(1) + "%";
const labels = ["blue circle", "orange square"];
const miniatures = tasks.map((t) =>
  dataset(t === "Overfitting" ? "Spirals" : t, 42, 36),
);

function LossPlot({ lesson, epoch }: { lesson: Lesson; epoch: number }) {
  const { run, checks } = lesson,
    last = run.history.length - 1;
  const max = Math.max(
    0.1,
    ...run.history.map((f) => f.loss),
    ...checks.map((f) => f.loss),
  );
  const pts = (frames: { loss: number }[]) =>
    frames
      .map(({ loss }, i) =>
        [(300 * i) / (last || 1), 60 - (57 * loss) / max].join(","),
      )
      .join(" ");
  return (
    <svg
      viewBox="-2 0 304 64"
      preserveAspectRatio="none"
      role="img"
      aria-label="Loss across passes. Blue shows practice and orange shows fresh points. Lower is better."
    >
      {[run.history, checks].map((frames, i) => (
        <polyline
          key={i}
          fill="none"
          stroke={i ? "var(--negative)" : "var(--positive)"}
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
          points={pts(frames)}
        />
      ))}
      {[run.history, checks].map((frames, i) => (
        <circle
          key={i}
          cx={(300 * epoch) / (last || 1)}
          cy={60 - (57 * frames[epoch].loss) / max}
          r={2.7}
          fill={i ? "var(--negative)" : "var(--positive)"}
        />
      ))}
      <path
        stroke="var(--soft)"
        strokeDasharray="3 3"
        d={`M${(epoch * 300) / (last || 1)} 0v64`}
      />
    </svg>
  );
}

export function Teach({
  active,
  open,
}: {
  active: boolean;
  open: (r?: Run) => void;
}) {
  const [book] = useState(() => tasks.map((t) => experiment(t)));
  const [index, choose] = useState(0);
  const [playing, play] = useState(false);
  const [fresh, test] = useState(false);
  const [selected, select] = useState(-1);
  const [before, compare] = useState(false);
  const [rate, speed] = useState(0.03);
  const [, redraw] = useState(0);
  const lesson = book[index],
    { run, task, checks, linear, choice } = lesson;
  const noisy = task === "Overfitting",
    straight = task === "XOR" && !linear;
  const limit = noisy ? 600 : task === "Rings" ? 30 : 100;
  const complete = run.cursor >= limit;
  function resetView() {
    play(false);
    compare(false);
    test(false);
    select(-1);
  }
  function go(i: number) {
    resetView();
    choose(i);
    speed(book[i].run.config.rate);
  }
  function restart(hidden = false) {
    resetView();
    book[index] = experiment(task, hidden, rate);
    if (hidden) book[index].linear = run;
    redraw((x) => x + 1);
  }
  function advance(n: number) {
    practice(lesson, Math.min(n, limit - run.cursor), rate);
    if (run.cursor === limit) play(false);
    redraw((x) => x + 1);
  }
  useEffect(() => {
    if (!active) {
      play(false);
      return;
    }
    if (!playing) return;
    const pauseWhenHidden = () => {
      if (document.hidden) play(false);
    };
    document.addEventListener("visibilitychange", pauseWhenHidden);
    const id = window.setInterval(
      () => advance(noisy ? 8 : limit === 30 ? 1 : 2),
      noisy ? 65 : limit === 30 ? 105 : 75,
    );
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", pauseWhenHidden);
    };
  }, [active, playing, lesson, rate]);
  const shown = before && linear ? linear : run;
  const epoch = before ? (linear ? run.cursor : 0) : choice || shown.cursor;
  const frame = shown.history[epoch];
  const data = fresh ? shown.validation : shown.data;
  const val =
    shown === run
      ? checks[epoch]
      : evaluate(shown.net, frame.w, shown.validation);
  const accuracy = fresh ? val.accuracy : frame.accuracy,
    hits = Math.round(data.length * accuracy);
  const solved =
    complete &&
    !straight &&
    (noisy
      ? choice === bestStop(lesson)
      : task === "Rings"
        ? run.history[limit].accuracy === 1
        : checks[limit].accuracy >= 0.95);
  const point = data[selected],
    prediction = point ? guess(shown, epoch, point) : -1;
  const err = data.length - hits;
  const base = linear ?? run;
  const start = base.history[linear ? run.cursor : 0];
  const better = run.history[run.cursor].accuracy - start.accuracy;
  const displayName =
    before && linear ? "One line" : linear ? "Hidden layer" : task;
  const scrollToMap = () =>
    document
      .querySelector(".pgTeach .pgBoard")
      ?.scrollIntoView({ block: "nearest" });
  const delta = () => {
    if (before || choice || fresh)
      return `${displayName} · ${hits} of ${data.length} ${fresh ? "fresh" : "practice"} points right at pass ${epoch}.`;
    if (!run.cursor)
      return "The background shows the model’s guess at each location.";
    if (!better)
      return linear
        ? "Both models got the same number right."
        : "Same number right as at the start. Look at how the loss changed.";
    return `${Math.abs(Math.round(better * run.data.length))} ${better < 0 ? "fewer" : "more"} right at pass ${run.cursor} than ${linear ? "with one line" : "at the start"}.`;
  };
  function miss() {
    for (let i = 1; i <= data.length; i++) {
      const j = (selected + i) % data.length;
      if (guess(shown, epoch, data[j]) !== data[j].label) {
        select(j);
        break;
      }
    }
  }
  function message() {
    if (before)
      return linear
        ? "This is the straight-line model at the same number of passes. Switch back to see what four hidden units can do."
        : "These were the untouched guesses. Switch back to see how the boundary moved.";
    if (noisy && complete) {
      if (!choice)
        return "Which pass has the lowest orange loss on fresh points? Choose a checkpoint below to inspect it.";
      if (solved)
        return "Good stopping point. Later, practice loss falls but fresh loss rises. The model starts fitting the wrong labels. That’s overfitting.";
      return "Look for a smaller fresh loss. A lower loss means fewer confident mistakes on points the model never practiced.";
    }
    if (straight && complete)
      return "A line can’t put both blue corners on one side and both orange ones on the other. Add a hidden layer. Its four units can combine several cuts.";
    if (complete && solved && fresh)
      return `It sorted ${hits} of ${data.length} new points correctly. It never practiced on these points. That tests whether the rule works beyond practice.`;
    if (complete && solved)
      return task === "Rings"
        ? "The boundary wrapped around the inner ring. Test it on new points to see whether it learned the pattern."
        : task === "XOR"
          ? "The hidden units combined several cuts to separate opposite corners. Compare the two models at 100 passes."
          : "The boundary curls between the arms. Inspect fresh points near the centre to find the hardest cases.";
    if (complete)
      return "The model still misses the target. Try a different learning rate or keep training in the free lab.";
    if (!run.cursor && fresh)
      return "These are new points. Training will only use the practice points. Watch whether the pattern carries over.";
    if (!run.cursor)
      return linear
        ? "The hidden layer starts from scratch. Give it the same 100 passes and compare the two results."
        : prompts[task];
    if (noisy)
      return "Blue shows errors on practice points. Watch for orange to climb while blue still falls.";
    return straight
      ? "The model can tilt and slide its line. Can it get both diagonal pairs right?"
      : "Each pass checks every example and adjusts the boundary to reduce errors. A single pass is called an epoch.";
  }
  function primary() {
    if (playing) {
      play(false);
      return;
    }
    if (before) {
      compare(false);
      return;
    }
    if (!complete) {
      play(true);
      return;
    }
    if (straight) {
      restart(true);
      return;
    }
    if (!noisy && !fresh) {
      test(true);
      select(-1);
      return;
    }
    if (noisy) {
      go(0);
      return;
    }
    if (!solved) {
      resetView();
      speed(0.03);
      book[index] = experiment(task);
      redraw((x) => x + 1);
      return;
    }
    go(index + 1);
  }
  function actionLabel() {
    if (playing) return "Pause";
    if (before) return "Back to result";
    if (!complete) {
      if (run.cursor) return "Continue training";
      return straight ? "Try a straight line" : "Start training";
    }
    if (straight) return "Add hidden layer";
    if (noisy) return "Back to rings";
    if (!fresh) return "Test on fresh points";
    return solved ? "Try " + tasks[index + 1] : "Try medium steps";
  }
  function headline() {
    if (before) return "Compare predictions";
    if (solved)
      return {
        Rings: "Rings separated",
        XOR: "XOR solved",
        Spirals: "Spirals separated",
        Overfitting: "Overfitting spotted",
      }[task];
    if (straight && complete) return "One line falls short";
    if (noisy && complete) return "Find the turning point";
    if (complete) return "Check your result";
    if (playing || run.cursor) return "Learning from mistakes";
    return linear ? "A more flexible model" : "Your challenge";
  }
  function showFresh(value: boolean) {
    test(value);
    select(-1);
  }
  return (
    <main className="wrap pgTeach">
      <div className="intro">
        <div>
          <h1>Training lab</h1>
          <p>Teach a machine to sort points by where they land.</p>
        </div>
        <button onClick={() => open()}>
          <SlidersHorizontal size={16} /> Free lab
        </button>
      </div>
      <div className="pgTasks" role="group" aria-label="Choose a challenge">
        {tasks.map((t, i) => (
          <button key={t} aria-pressed={i === index} onClick={() => go(i)}>
            <svg viewBox="-1 -1 2 2" aria-hidden="true">
              {miniatures[i].map((p, j) => (
                <circle
                  key={j}
                  cx={p.x}
                  cy={-p.y}
                  r=".068"
                  fill={
                    (t === "Overfitting" && j % 5 === 1 ? !p.label : p.label)
                      ? "var(--negative)"
                      : "var(--positive)"
                  }
                />
              ))}
            </svg>
            <span>{t}</span>
          </button>
        ))}
      </div>
      <div className="pgGrid">
        <section className="pgBoard">
          <div className="pgBar">
            <strong>
              {linear
                ? before
                  ? "XOR · Straight line"
                  : "XOR · Hidden layer"
                : titles[task]}
            </strong>
            <span>
              {before && !linear
                ? "Untrained"
                : before
                  ? "One line"
                  : playing
                    ? "Training"
                    : epoch
                      ? "Pass " + epoch
                      : "Untrained"}
            </span>
          </div>
          <div className="pgMobileCue" role="status">
            <span>{message()}</span>
            <button
              onClick={() => document.getElementById("pg-findings")?.focus()}
            >
              See results ↓
            </button>
          </div>
          <div className="pgField">
            {active && (
              <Boundary
                run={shown}
                epoch={epoch}
                data={data}
                selected={selected}
                select={select}
              />
            )}
            <div className="pgKey">
              <span>● Blue</span>
              <span>■ Orange</span>
              <span>◎ Wrong</span>
            </div>
            <b>
              {hits} / {data.length} right
            </b>
          </div>
          <div className="pgStripe">
            <i style={{ width: (100 * epoch) / limit + "%" }} />
          </div>
          <div className="pgControls">
            {noisy && complete && !solved && !before ? (
              <button
                className="primary"
                onClick={() => document.getElementById("stop-options")?.focus()}
              >
                Choose a stopping point
              </button>
            ) : (
              <button className="primary" onClick={primary}>
                {playing ? <Pause /> : complete ? <ArrowRight /> : <Play />}
                {actionLabel()}
              </button>
            )}
            <button
              onClick={() => {
                play(false);
                compare(false);
                advance(1);
              }}
              disabled={complete}
              title="Train for one pass"
              aria-label="Train for one pass"
            >
              <StepForward />
              <span>One pass</span>
            </button>
            <button
              onClick={() => restart()}
              aria-label="Reset challenge"
              title="Reset challenge"
            >
              <RotateCcw />
            </button>
          </div>
          <div
            className="pgRead"
            id="point-reading"
            aria-live={playing ? "off" : "polite"}
          >
            <Crosshair size={16} />
            {point
              ? `${point.label === prediction ? "Correct" : "Miss"} · Point ${selected + 1} is a ${labels[point.label]}. The model guessed ${labels[prediction]}.`
              : "Tap a point to check the machine’s guess. White rings mark mistakes."}
            {err > 0 && <button onClick={miss}>Find a miss</button>}
          </div>
        </section>
        <section className="pgCoach" id="pg-findings" tabIndex={-1}>
          <div role="status" aria-live="polite">
            <h2>
              {solved && !before && <Check size={19} />}
              {headline()}
            </h2>
            <p>{message()}</p>
          </div>
          <div className="pgSwitch">
            <button aria-pressed={!fresh} onClick={() => showFresh(false)}>
              Practice points
            </button>
            <button aria-pressed={fresh} onClick={() => showFresh(true)}>
              Fresh points
            </button>
          </div>
          <div className="pgMark">
            <strong>{pct(accuracy)}</strong>
            <span>
              Accuracy · {err} {err === 1 ? "miss" : "misses"}
            </span>
          </div>
          <div className="pgStripe">
            <i style={{ width: 100 * accuracy + "%" }} />
          </div>
          <div className="pgDelta">{delta()}</div>
          {run.cursor > 0 && (
            <button
              className="pgCompare"
              aria-pressed={before}
              onClick={() => {
                play(false);
                compare(!before);
                scrollToMap();
              }}
            >
              {before
                ? "Show current model"
                : linear
                  ? "Compare with one line"
                  : "Show untrained guesses"}
            </button>
          )}
          <div className="pgRule" />
          <div className="pgBetween">
            <h2>
              <ChartNoAxesCombined />
              Loss
            </h2>
            <span>
              Pass {epoch} / {limit}
            </span>
          </div>
          <p>
            Lower is better. A confident wrong guess costs more. Each pass
            through the examples is one epoch.
          </p>
          {before && linear ? (
            <p>One-line model at pass {epoch}</p>
          ) : (
            <LossPlot lesson={lesson} epoch={epoch} />
          )}
          <div className="pgBetween pgValues">
            <span>Practice {frame.loss.toFixed(3)}</span>
            <span>Fresh {val.loss.toFixed(3)}</span>
          </div>
          {noisy && complete ? (
            <div id="stop-options" tabIndex={-1}>
              <h3>Pick the lowest fresh loss</h3>
              <div className="pgSwitch">
                {stops.map((e) => (
                  <button
                    key={e}
                    aria-pressed={choice === e}
                    onClick={() => {
                      lesson.choice = e;
                      showFresh(true);
                      compare(false);
                      redraw((x) => x + 1);
                    }}
                  >
                    Pass {e}
                    <br />
                    {checks[e].loss.toFixed(3)}
                  </button>
                ))}
              </div>
              {choice > 0 && !before && (
                <>
                  <p className="pgStopHint">{message()}</p>
                  <p role="status">
                    At pass {choice},{" "}
                    {Math.round(checks[choice].accuracy * 256)} of 256 fresh
                    points were correct.
                  </p>
                  <button onClick={scrollToMap}>Inspect pass {choice} ↑</button>
                </>
              )}
            </div>
          ) : (
            !noisy && (
              <details>
                <summary>Change the learning rate</summary>
                <p>
                  How big a correction should each pass make? Tiny steps take
                  longer. Large steps can overshoot. Changing the rate restarts
                  this challenge.
                </p>
                <div className="pgSwitch">
                  {[0.001, 0.03, 0.2].map((v, i) => (
                    <button
                      key={v}
                      aria-pressed={rate === v}
                      onClick={() => {
                        resetView();
                        speed(v);
                        book[index] = experiment(task, false, v);
                        redraw((x) => x + 1);
                        scrollToMap();
                      }}
                    >
                      {["Tiny", "Medium", "Large"][i]} · {v}
                    </button>
                  ))}
                </div>
              </details>
            )
          )}
          {!noisy && (
            <button
              className="pgLink"
              onClick={() => open({ ...shown, cursor: epoch })}
            >
              Explore this model in free lab <ArrowRight size={15} />
            </button>
          )}
        </section>
      </div>
    </main>
  );
}
