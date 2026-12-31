import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  CircleHelp,
  Check,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  StepForward,
} from "lucide-react";
import { dataset, evaluate, type Run } from "../learning.ts";
import { Boundary } from "./Boundary";
import {
  bestStop,
  firstMiss,
  countRight,
  guess,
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
    "Can the AI tell circles from squares by position? White rings mark mistakes.",
  XOR: "Train a straight line. Can it separate the two pairs of opposite corners?",
  Spirals:
    "Can the boundary follow both arms and get 95% right on fresh points?",
  Overfitting:
    "Some practice labels were flipped. When does more practice hurt new guesses?",
};
const pct = (n: number) => (n * 100).toFixed(1) + "%";
const labels = ["blue circle", "orange square"];
const color = ["blue", "orange"];
const miniatures = tasks.map((t) =>
  dataset(t === "Overfitting" ? "Spirals" : t, 42, 36),
);

function LossPlot({
  lesson,
  epoch,
  inspect,
}: {
  lesson: Lesson;
  epoch: number;
  inspect: (pass: number) => void;
}) {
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
    <div className="pgHistory">
      <div className="pgLossTicks" aria-hidden="true">
        <span>{max.toFixed(2)}</span>
        <span>{(max / 2).toFixed(2)}</span>
        <span>0</span>
      </div>
      <svg
        viewBox="-2 0 304 64"
        preserveAspectRatio="none"
        role="img"
        aria-label="Loss across passes. Blue shows practice and orange shows fresh points. Lower is better."
      >
        {[3, 31.5, 60].map((row) => (
          <path
            key={row}
            d={"M0 " + row + "H300"}
            stroke="var(--line)"
            vectorEffect="non-scaling-stroke"
          />
        ))}
        {[run.history, checks].map((frames, i) => (
          <polyline
            key={i}
            fill="none"
            stroke={i ? "var(--negative)" : "var(--positive)"}
            strokeWidth="2"
            strokeDasharray={i ? "6 3" : undefined}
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
      <div className="pgPassTicks" aria-hidden="true">
        <span>Pass 0</span>
        {last > 1 && <span>Pass {Math.round(last / 2)}</span>}
        {last > 0 && <span>Pass {last}</span>}
      </div>
      {last > 0 && (
        <input
          type="range"
          aria-label="Inspect training pass"
          aria-valuetext={"Pass " + epoch + " of " + last}
          min={0}
          max={last}
          value={epoch}
          onChange={(e) => inspect(+e.target.value)}
        />
      )}
    </div>
  );
}

export function Teach({
  active,
  open,
}: {
  active: boolean;
  open: (r?: Run) => void;
}) {
  const mainButton = useRef<HTMLButtonElement>(null);
  const [book] = useState(() => tasks.map((t) => experiment(t)));
  const [index, choose] = useState(0);
  const [explainCopy, whyCopy] = useState(false);
  const [preview, inspect] = useState<number | null>(null);
  const [playing, play] = useState(false);
  const [fresh, test] = useState(false);
  const [selected, select] = useState(() =>
    firstMiss(book[0].run, 0, book[0].run.data),
  );
  const [previous, remember] = useState<Run | null>(null);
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
    inspect(null);
    whyCopy(false);
    play(false);
    compare(false);
    test(false);
    remember(null);
  }
  function go(i: number) {
    resetView();
    choose(i);
    const next = book[i];
    speed(next.run.config.rate);
    select(firstMiss(next.run, next.choice || next.run.cursor, next.run.data));
  }
  function restart(hidden = false, value = 0.03) {
    resetView();
    speed(value);
    book[index] = experiment(task, hidden, value);
    const next = book[index].run;
    select(firstMiss(next, 0, next.data));
    if (hidden) book[index].linear = run;
    redraw((x) => x + 1);
  }
  function advance(n: number) {
    inspect(null);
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
      () => {
        if (!document.hidden) advance(noisy ? 8 : limit === 30 ? 1 : 2);
      },
      noisy ? 65 : limit === 30 ? 105 : 75,
    );
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", pauseWhenHidden);
    };
  }, [active, playing, lesson, rate]);
  if (!active) return null;
  const shown = before && linear ? linear : run;
  const end = preview ?? (choice || run.cursor);
  const epoch = before && !linear ? 0 : end;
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
    prediction = guess(shown, epoch, point);
  const err = data.length - hits;
  const mode = fresh ? "fresh" : "practice";
  const base = linear ?? run,
    baseEpoch = linear ? end : 0;
  const current = before ? countRight(run, end, fresh) : hits,
    start = before ? hits : countRight(base, baseEpoch, fresh);
  const initial = guess(base, baseEpoch, point);
  const past = epoch ? guess(shown, epoch - 1, point) : prediction;
  const pinned =
    point.label === prediction
      ? past !== prediction
        ? "Fixed"
        : "Right"
      : past !== prediction
        ? "New miss"
        : "Miss";
  const scrollToMap = () =>
    document
      .querySelector(".pgTeach .pgBoard")
      ?.scrollIntoView({ block: "nearest" });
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
    if (preview !== null)
      return (
        "The map shows the selected pass. Your latest weights are still at pass " +
        run.cursor +
        "."
      );
    if (before)
      return linear
        ? "The same points and passes, with one straight cut. The dashed pairs cross."
        : "Same points with the original guesses. Go back to see what changed.";
    if (noisy && complete) {
      if (!choice)
        return "Which pass has the smallest fresh loss? Confident mistakes cost more.";
      return solved
        ? "You caught it fitting bad labels. More practice after this pass hurt its fresh guesses. Try a network of your own in Free lab."
        : "Compare the fresh losses. The smallest of the three is the best stopping point here.";
    }
    if (straight && complete)
      return "Both colors land on each side. A hidden layer can bend the boundary by combining smaller decisions.";
    if (linear && !run.cursor)
      return "Four hidden units can now bend the boundary. Give them the same 100 passes.";
    if (complete) {
      if (!solved)
        return "Still short of the goal. Try changing the learning rate or train longer in Free lab.";
      if (fresh)
        return err
          ? "These points never trained the model. Find a miss to see where the pattern breaks."
          : "Every new point matched. Another sample could still reveal mistakes.";
      if (task === "XOR")
        return "Four small decisions combine to separate the diagonal pairs. Compare with one straight cut.";
      if (task === "Spirals")
        return "Inspect where the boundary turns. Will it still follow both arms on new examples?";
      return "The boundary wraps the inner ring. Will it work on points it never practiced?";
    }
    if (fresh)
      return "The map shows fresh points. Only the practice set changes the model.";
    if (noisy)
      return "Watch the two losses. Training tries to lower practice loss, even on flipped labels.";
    if (!run.cursor)
      return "It checks every practice shape, then adjusts the boundary to reduce mistakes. Watch the white line.";
    const change = hits - countRight(run, epoch - 1, false);
    return (
      (change
        ? Math.abs(change) +
          (change > 0 ? " more" : " fewer") +
          " right than last pass."
        : "Same number right as last pass.") +
      (change <= 0
        ? " Training targets loss, so accuracy can stall or fall."
        : " A pass can fix some guesses and spoil others.")
    );
  }
  function showFresh(value: boolean) {
    if (fresh === value) return;
    test(value);
    select(firstMiss(shown, epoch, value ? shown.validation : shown.data));
  }
  function showComparison(baseline: boolean) {
    play(false);
    compare(baseline);
    scrollToMap();
  }
  function primary() {
    if (before) {
      compare(false);
      return;
    }
    if (preview !== null) {
      inspect(null);
      return;
    }
    if (playing) {
      play(false);
      return;
    }
    if (!complete) {
      play(true);
      return;
    }
    if (straight) {
      restart(true, rate);
      return;
    }
    if (noisy) {
      if (solved) {
        open();
      } else {
        document
          .querySelector(".pgTeach .pgBar")
          ?.scrollIntoView({ block: "start" });
        document
          .querySelector<HTMLButtonElement>("#stop-options button")
          ?.focus({ preventScroll: true });
      }
      return;
    }
    if (!fresh) {
      showFresh(true);
      return;
    }
    if (!solved) {
      restart();
      return;
    }
    go(index + 1);
    window.scrollTo(0, 0);
  }
  function actionLabel() {
    if (preview !== null) return "Back to result";
    if (playing) return "Pause";
    if (before) return "Back to result";
    if (!complete)
      return run.cursor
        ? "Continue training"
        : straight
          ? "Try a straight line"
          : "Start training";
    if (straight) return "Add hidden layer";
    if (noisy) return solved ? "Try Free lab" : "Choose a stopping point";
    if (!fresh) return "Test on fresh points";
    return solved ? "Try " + tasks[index + 1] : "Try medium steps";
  }
  function headline() {
    if (before) return "Compare predictions";
    if (preview !== null) return "Inspecting pass " + preview;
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
    if (playing || run.cursor)
      return playing ? "Learning from mistakes" : "Training paused";
    return linear ? "A more flexible model" : "What happens in a pass?";
  }
  return (
    <main className="wrap pgTeach">
      <div className="intro">
        <div>
          <h1>Training lab</h1>
        </div>
        {noisy ? (
          <button
            aria-expanded={explainCopy}
            onClick={() => whyCopy(!explainCopy)}
          >
            <CircleHelp size={16} /> Why can’t I copy?
          </button>
        ) : (
          <button
            title={"Copy " + task + " at pass " + epoch + " to Free lab"}
            onClick={() => open({ ...shown, cursor: epoch })}
          >
            <SlidersHorizontal size={16} /> Copy to Free lab
          </button>
        )}
        {noisy && explainCopy && (
          <p className="pgCopyInfo">
            You can copy Rings, XOR and Spirals to Free lab. Overfitting flips
            one in five practice labels. Free lab uses the original labels, so
            this run stays here.
          </p>
        )}
        <p>
          {before
            ? linear
              ? "Straight line at the same pass. Return to see the hidden layer’s guesses."
              : "Original guesses on the very same points. Go back to see what changed."
            : straight && complete
              ? "The dashed pairs cross. One line can’t separate them. Try combining four cuts."
              : fresh
                ? "The AI never practiced on these shapes. The background shows its guesses."
                : linear
                  ? "Four neurons can bend the boundary. Compare their guesses with the straight line."
                  : prompts[task]}
        </p>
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
            <span>{epoch ? "Pass " + epoch + " / " + limit : "Untrained"}</span>
          </div>
          <div className="pgField">
            <Boundary
              run={shown}
              epoch={epoch}
              data={data}
              selected={selected}
              select={select}
            />
            <div className="pgMapKey">
              <div className="pgSets" role="group" aria-label="Points on map">
                <button
                  aria-label="Practice points"
                  aria-pressed={!fresh}
                  onClick={() => {
                    showFresh(false);
                  }}
                >
                  Practice
                </button>
                <button
                  aria-label="Fresh points"
                  aria-pressed={fresh}
                  onClick={() => {
                    showFresh(true);
                  }}
                >
                  Fresh
                </button>
              </div>

              <b>
                {hits} / {data.length} right
              </b>
            </div>
          </div>
          <div className="pgStripe">
            <i style={{ width: (100 * epoch) / limit + "%" }} />
          </div>
          <div
            className="pgRead"
            id="point-reading"
            aria-live={playing ? "off" : "polite"}
          >
            <div>
              <strong>
                {pinned} · #{selected + 1}
              </strong>{" "}
              is {point.label ? "an" : "a"} {labels[point.label]}.<br />
              {epoch && !before && initial !== prediction
                ? "Guess changed from " +
                  color[initial] +
                  " to " +
                  color[prediction] +
                  "."
                : (epoch && !before
                    ? "Same guess as " + (linear ? "one line" : "the start")
                    : "The AI guessed") +
                  " " +
                  (epoch && !before ? "· " : "") +
                  color[prediction] +
                  "."}
            </div>
            {err > 0 && <button onClick={miss}>Find a miss</button>}
          </div>
          <div className="pgControls">
            <button ref={mainButton} className="primary" onClick={primary}>
              {playing ? <Pause /> : complete ? <ArrowRight /> : <Play />}
              {actionLabel()}
            </button>
            {!complete && !before && preview === null && (
              <button
                aria-label="Train for one pass"
                onClick={() => {
                  play(false);
                  advance(1);
                }}
              >
                <StepForward />
                One pass
              </button>
            )}
            <button
              aria-label="Reset challenge"
              title="Reset challenge"
              onClick={() => restart()}
            >
              <RotateCcw />
            </button>
          </div>
          <div className="pgCompare">
            {!complete && !before && preview === null && (
              <button
                onClick={() => {
                  play(false);
                  advance(limit - run.cursor);
                }}
              >
                Skip to pass {limit}
              </button>
            )}
            {complete && !before && !noisy && (
              <span>
                {linear ? "One line" : "Start"} · {start} / {data.length}
              </span>
            )}
            {!!run.cursor && !before && (
              <button
                onClick={() => {
                  showComparison(true);
                  mainButton.current?.focus({ preventScroll: true });
                }}
              >
                {linear ? "Compare with one line" : "Show untrained guesses"}
              </button>
            )}
            {!run.cursor && <span>One pass uses all 128 examples.</span>}
          </div>
          {noisy && complete && !before && (
            <div id="stop-options">
              <h3>Pick the lowest fresh loss</h3>
              <div className="pgSwitch">
                {stops.map((e) => (
                  <button
                    key={e}
                    aria-pressed={choice === e}
                    onClick={() => {
                      inspect(null);
                      lesson.choice = e;
                      if (!fresh) select(firstMiss(run, e, run.validation));
                      test(true);
                      redraw((x) => x + 1);
                    }}
                  >
                    Pass {e}
                    <br />
                    {checks[e].loss.toFixed(3)}
                  </button>
                ))}
              </div>
              <p>
                {choice > 0 && (
                  <strong role="status">
                    {solved
                      ? "Lowest fresh loss. "
                      : "That loss is higher. Try a lower value. "}
                  </strong>
                )}
                From pass {stops[1]} to {limit}, practice went from{" "}
                {countRight(run, stops[1], false)} to{" "}
                {countRight(run, limit, false)} right. Fresh went from{" "}
                {countRight(run, stops[1], true)} to{" "}
                {countRight(run, limit, true)}.
              </p>
            </div>
          )}
        </section>
        <div className="pgCoach">
          <div role="status" aria-live={playing ? "off" : "polite"}>
            <h2>
              {solved && preview === null && !before && <Check size={19} />}
              {headline()}
            </h2>
            <p>{message()}</p>
          </div>
          <div className="pgMark">
            <strong>{pct(accuracy)}</strong>
            <span>
              Accuracy · {err} {err === 1 ? "miss" : "misses"}
            </span>
          </div>
          <div className="pgDelta">
            {run.cursor ? (
              <>
                <div
                  className="pgPair"
                  role="group"
                  aria-label="Compare predictions on the map"
                >
                  <button
                    aria-pressed={before}
                    onClick={() => showComparison(true)}
                  >
                    {linear ? "One line" : "Start"} · {start} of {data.length}
                  </button>
                  <button
                    aria-pressed={!before}
                    onClick={() => showComparison(false)}
                  >
                    {linear ? "Hidden layer" : "Pass " + end} · {current} of{" "}
                    {data.length}
                  </button>
                </div>
                Same {mode} points · {linear ? "Hidden layer" : "Pass " + end}{" "}
                {current === start
                  ? "matched the earlier count"
                  : "got " +
                    Math.abs(current - start) +
                    (current > start ? " more" : " fewer") +
                    " right"}
                .
                {previous && previous.history[epoch] && !before && (
                  <p>
                    At pass {epoch} with rate {previous.config.rate},{" "}
                    {countRight(previous, epoch, fresh)} right. With {rate},{" "}
                    {hits} right. Same starting guesses.
                  </p>
                )}
              </>
            ) : (
              <>
                <div className="pgPair" aria-label="Starting score">
                  <button disabled>
                    {linear ? "One line" : "Start"} · {start} of {data.length}
                  </button>
                  <button disabled>After training</button>
                </div>
                Accuracy is the share of guesses that match their shapes.
              </>
            )}
          </div>
          <p>
            {fresh
              ? "Use these fresh points to choose a model. That’s validation. An independent test would need another set."
              : "Tap any shape or use the arrow keys on the map. The shaded regions show the two guesses."}
          </p>
          <details open={noisy || undefined} key={task}>
            <summary>
              Loss over time
              {run.cursor && !(before && linear) ? " · Drag to inspect" : ""}
            </summary>
            <p>
              Lower is better. Solid shows practice, dashed shows fresh points.
            </p>
            {before && linear ? (
              <p>One-line model at pass {epoch}</p>
            ) : (
              <>
                <LossPlot
                  lesson={lesson}
                  epoch={epoch}
                  inspect={(pass) => {
                    play(false);
                    compare(false);
                    inspect(pass === (choice || run.cursor) ? null : pass);
                  }}
                />
                <div className="pgPlotReadout">
                  <b>Pass {epoch}</b>
                  {preview === null ? (
                    <span>
                      {!run.cursor
                        ? "Train to see the curve"
                        : Math.abs(frame.loss - val.loss) < 0.01
                          ? "Both losses are close"
                          : "Lower loss · " +
                            (frame.loss < val.loss ? "Practice" : "Fresh")}
                    </span>
                  ) : (
                    <button onClick={() => inspect(null)}>
                      Return to pass {choice || run.cursor}
                    </button>
                  )}
                </div>
              </>
            )}
            <div className="pgBetween pgValues">
              <span>Practice {frame.loss.toFixed(3)}</span>
              <span>Fresh {val.loss.toFixed(3)}</span>
            </div>
          </details>
          {!noisy && (
            <details>
              <summary>Change the learning rate · {rate}</summary>
              <p>
                How large a correction should each pass try? Large steps can
                overshoot. Changing the rate restarts this challenge
                {linear ? " with one straight line" : ""} on the same points.
              </p>
              <div className="pgSwitch">
                {[0.001, 0.03, 0.2].map((v, i) => (
                  <button
                    key={v}
                    aria-pressed={v === rate}
                    onClick={() => {
                      if (v === rate) return;
                      restart(false, v);
                      remember(linear ?? run);
                      scrollToMap();
                    }}
                  >
                    {["Tiny", "Medium", "Large"][i]} · {v}
                  </button>
                ))}
              </div>
            </details>
          )}
          <button className="pgLink" onClick={() => open()}>
            Open Free lab <ArrowRight size={15} />
          </button>
          <small>
            {noisy
              ? "Your separate workspace opens with clean data. Return to Challenges to resume here."
              : "Resume your separate workspace. To take this run with you, choose Copy to Free lab above."}
          </small>
          <details>
            <summary>How this map works</summary>
            <p>
              Synthetic points come from a fixed recipe.{" "}
              {noisy &&
                "Every fifth practice label starting at #2 was flipped. Free lab uses clean points, so it can’t copy this challenge. "}
              The white line traces a sampled guess boundary. Each shape is
              checked at its exact position. A ring marks a wrong guess. The
              pointer marks the point you’re following.
            </p>
          </details>
        </div>
      </div>
    </main>
  );
}
