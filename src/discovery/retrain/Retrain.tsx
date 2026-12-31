import { useRef, useMemo, useState, useEffect } from "react";
import { ArrowLeft, Play, Pause, RotateCcw, StepForward } from "lucide-react";
import type { bindModel } from "../../inference";
import { center } from "../shift";
import { score } from "../../brain/network";
import { demonstration } from "./data";
import {
  policy,
  standard,
  retrainRoute,
  parseRecipe,
  type Recipe,
  type Source,
} from "./recipe";
import { useComparison, type Comparison } from "./useComparison";
import { Guess, Strip, Raster, movement, inkText } from "./Rasters";
import { type Previous, Results, Ledger, conclusion } from "./Results";
import "./retrain.css";

type Model = ReturnType<typeof bindModel>;
type Options = {
  recipe: Recipe;
  autoplay: boolean;
  key: number;
  previous?: Previous[];
};
type Restart = (recipe: Recipe, play: boolean, previous?: Previous[]) => void;
function Details({
  session,
  recipe,
  restart,
}: {
  session: Comparison;
  recipe: Recipe;
  restart: Restart;
}) {
  const [input, edit] = useState(JSON.stringify(recipe));
  const [problem, warn] = useState("");
  const { frame } = session;
  return (
    <div className="rt-details">
      <details>
        <summary>How do the copies learn?</summary>
        <p>
          Each copy sees the same 1,000 synthetic digits once per pass. After
          every 40 guesses it adjusts the weights and biases in the last two
          layers (32 → 16 → 10). The first 144 → 32 layer stays fixed. It helps
          decide which patterns the copies can recognize.
        </p>
        <p>
          Both start with the original weights. Adam takes 25 steps per pass at
          a learning rate of 0.003. The loss is the average negative log score
          given to the right answer during practice. Lower is better on that
          copy’s own examples.
        </p>
        {frame && (
          <p className="rt-numeric">
            Pass {frame.pass} · {frame.updates} updates per copy ·{" "}
            {session.local ? "Local, shared thread" : "Local worker"}
            {frame.loss && (
              <>
                <br />
                Mean loss · Usual {frame.loss.usual.toPrecision(4)} · Shifted{" "}
                {frame.loss.shifted.toPrecision(4)}
              </>
            )}
          </p>
        )}
        <p>
          The original already knows these template families. New variations
          test this generator only. We don’t know how well the change works on
          real handwriting.
        </p>
      </details>
      <details>
        <summary>All ten scores on this digit</summary>
        <p>
          Scores divide 100% among ten possible answers. The highest wins even
          when it’s low. A score can rise without a mistake being fixed.
        </p>
        {frame && (
          <table>
            <thead>
              <tr>
                <th>Digit</th>
                <th>Original</th>
                <th>Usual</th>
                <th>Shifted</th>
              </tr>
            </thead>
            <tbody>
              {frame.usual.scores.map((_, i) => (
                <tr key={i}>
                  <th scope="row">{i}</th>
                  {[session.history[0].usual, frame.usual, frame.shifted].map(
                    ({ scores, guess }, j) => (
                      <td key={j}>
                        {i === guess ? (
                          <strong>{score(scores[i])}</strong>
                        ) : (
                          score(scores[i])
                        )}
                      </td>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p>
          Highest unrounded score wins. Exact ties go to the lower digit. Tiny
          rounding differences from the map are possible.
        </p>
      </details>
      <details>
        <summary>Copy or rerun this recipe</summary>
        <label>
          Recipe JSON
          <textarea
            rows={3}
            spellCheck={false}
            maxLength={256}
            onFocus={(e) => e.currentTarget.select()}
            value={input}
            onChange={(e) => {
              edit(e.target.value);
              warn("");
            }}
          />
        </label>
        <p>
          A rerun replaces this run and rebuilds both copies from scratch. Seed
          42 keeps the test digits identical. Repeated tests reuse the same
          evidence.
        </p>
        {problem && <p role="alert">{problem}</p>}
        <button
          onClick={() => {
            try {
              restart(parseRecipe(input), true);
            } catch (e) {
              warn((e as Error).message);
            }
          }}
        >
          Rerun recipe
        </button>
      </details>
    </div>
  );
}

function Controls({
  session: s,
  reset,
  show,
}: {
  session: Comparison;
  reset: () => void;
  show: () => void;
}) {
  const { cursor, mode, latest, evidence, error } = s;
  const running = mode !== "idle";
  const past = cursor < latest;
  const done = cursor === policy.passes;
  const label = running
    ? mode === "test"
      ? "Cancel test"
      : "Pause"
    : past
      ? "Replay passes"
      : done
        ? evidence
          ? "View test results"
          : "Test on fresh digits"
        : cursor
          ? "Resume training"
          : "Train both";
  function main() {
    if (running) s.stop();
    else if (past) s.start("replay");
    else if (!done) s.start("play");
    else if (evidence) show();
    else s.start("test");
  }
  return (
    <>
      <div className="rt-controls">
        <button className="rt-primary" disabled={!!error} onClick={main}>
          {running ? <Pause size={17} /> : <Play size={17} />}
          {label}
        </button>
        {past ? (
          <button disabled={running} onClick={() => s.seek(latest)}>
            Latest
          </button>
        ) : (
          !done && (
            <button
              onClick={() => s.start("step")}
              disabled={(running && mode !== "step") || !!error}
              aria-disabled={mode === "step"}
            >
              <StepForward size={17} />
              One pass
            </button>
          )
        )}
        <button onClick={reset}>
          <RotateCcw size={16} />
          Reset
        </button>
        <label>
          Pass {cursor} / {policy.passes}
          <input
            aria-label="Review a recorded pass"
            type="range"
            min={0}
            max={policy.passes}
            aria-valuetext={
              "Pass " + cursor + " of " + Math.max(0, latest) + " recorded"
            }
            step={1}
            value={cursor}
            disabled={latest < 1}
            onChange={(e) => s.seek(Math.min(latest, Number(e.target.value)))}
          />
        </label>
      </div>
      {error ? (
        <p role="alert">{error} Reset to start again.</p>
      ) : (
        <div className="rt-hint">
          <span role="status">
            {mode === "replay"
              ? "Replaying saved guesses. No learning."
              : mode === "test"
                ? "Checking the two copies on the locked test…"
                : past
                  ? "Pass " +
                    cursor +
                    " of " +
                    latest +
                    ". Same order, same guesses. Try another shift below to change the experiment."
                  : mode === "play"
                    ? "Training both copies. Each pass uses the same 1,000 shapes."
                    : done
                      ? "Practice complete. Pick a recorded guess to see that pass."
                      : cursor
                        ? "Paused. Pick a guess or drag the slider to review a pass."
                        : "Six examples shown. Each pass uses all 1,000 practice digits."}
          </span>
          {past && !running && (
            <button onClick={() => s.start("play")}>
              Train from here · replace later passes
            </button>
          )}
        </div>
      )}
    </>
  );
}

function Experiment({
  model,
  active,
  options,
  restart,
}: {
  model: Model;
  active: boolean;
  options: Options;
  restart: Restart;
}) {
  const { recipe, autoplay } = options;
  const source = retrainRoute(recipe.source)!;
  const [radius, change] = useState(recipe.radius);
  const { digit, back } = source;
  const demo = useMemo(() => {
    const pair = demonstration(recipe);
    const original = model.fromPixels(pair.moved, []);
    return {
      ...pair,
      reading: { guess: original.winner, scores: original.layers[3] },
      centered: model.fromPixels(center(pair.moved), []).winner,
    };
  }, [model, recipe]);
  const s = useComparison(model.weight, recipe, active, autoplay);
  const { history, frame, cursor, strip, evidence } = s;
  const tested = !!evidence && cursor === policy.passes;
  // Only remember completed tests on this exact case. No extra weights
  // or inputs are retained when a new comparison starts.
  function rerun(next: Recipe, play: boolean) {
    const previous = options.previous ?? [];
    restart(
      next,
      play,
      evidence
        ? [
            ...previous.filter((row) => row.radius !== recipe.radius),
            { radius: recipe.radius, totals: evidence.result.test.totals },
          ]
        : previous,
    );
  }
  const results = useRef<HTMLElement>(null);
  const stage = useRef<HTMLHeadingElement>(null);
  function show() {
    results.current?.focus({ preventScroll: true });
    results.current?.scrollIntoView({ block: "start" });
  }
  useEffect(() => {
    if (evidence) show();
  }, [evidence]);
  useEffect(() => {
    if (options.key && active) {
      stage.current?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  }, [options.key]);
  const usual = frame?.usual ?? demo.reading,
    shifted = frame?.shifted ?? demo.reading;
  const first = history.findIndex(
    (f) =>
      f.usual.guess !== demo.reading.guess ||
      f.shifted.guess !== demo.reading.guess,
  );
  const feedback =
    usual.guess === shifted.guess
      ? "Both copies read " +
        usual.guess +
        ". " +
        (usual.guess === digit
          ? "Both are right."
          : "The label is " + digit + ".")
      : "Usual practice reads " +
        usual.guess +
        ". Shifted practice reads " +
        shifted.guess +
        ". " +
        (shifted.guess === digit
          ? "Shifted practice gets it right."
          : usual.guess === digit
            ? "Only usual practice gets it right."
            : "Both miss the " + digit + ".");
  return (
    <main className="wrap rt-lab" hidden={!active}>
      <a className="rt-back" href={back}>
        <ArrowLeft size={16} />
        Back to position map
      </a>
      <h1 ref={stage} tabIndex={-1}>
        Can practice {demo.reading.guess === digit ? "help" : "fix"} this{" "}
        {digit}?
      </h1>
      <p className="rt-lead">
        {recipe.radius
          ? "Only one copy practices on shifted digits."
          : "Both copies practice in place this time."}{" "}
        Neither practices on this sample {digit}.
      </p>
      <section className="rt-stage" aria-label="Practice comparison">
        <div className="rt-bench">
          <div className="rt-probe">
            <Raster
              pixels={demo.moved}
              label={"Raw " + digit + ", " + movement(demo.x, demo.y)}
            />
            <div>
              <h2>Original guess</h2>
              <Guess reading={demo.reading} target={digit} />
              <p>
                {movement(demo.x, demo.y)} · {inkText(demo.kept)}
              </p>
              {!source.centered && (
                <p className="rt-score-note">
                  Score shows confidence, even when wrong.
                </p>
              )}
            </div>
          </div>
          {source.centered && (
            <p className="rt-centering">
              The map read {demo.centered} after centering. All three read the
              raw move here.
            </p>
          )}
          <div className="rt-lanes">
            {(["usual", "shifted"] as const).map((arm) => (
              <div className="rt-lane" key={arm}>
                <div>
                  <h2>
                    {arm === "usual" ? "Usual practice" : "Shifted practice"}
                    <small>
                      {arm === "usual" || !recipe.radius
                        ? "In place"
                        : "Up to " + recipe.radius + " px"}
                    </small>
                  </h2>
                  <Strip pairs={strip} shifted={arm === "shifted"} />
                </div>
                <div className="rt-output">
                  <h3>For this {digit}</h3>
                  <Guess
                    target={digit}
                    reading={arm === "usual" ? usual : shifted}
                  />
                </div>
                <div
                  aria-hidden="true"
                  className="rt-ribbon"
                  onClick={(e) => {
                    const { left, width } =
                      e.currentTarget.getBoundingClientRect();
                    const pass = Math.floor(
                      ((e.clientX - left) / width) * (policy.passes + 1),
                    );
                    if (pass >= 0 && pass <= s.latest) s.seek(pass);
                  }}
                >
                  {Array.from({ length: policy.passes + 1 }, (_, i) => {
                    const guess =
                      history[i]?.[arm].guess ??
                      (i === 0 ? demo.reading.guess : null);
                    return (
                      <span
                        key={i}
                        title={
                          guess === null
                            ? undefined
                            : "Pass " + i + " · Guess " + guess
                        }
                        className={
                          (guess === null
                            ? ""
                            : guess === digit
                              ? "rt-hit"
                              : "rt-miss") + (i === cursor ? " rt-now" : "")
                        }
                      >
                        {guess}
                      </span>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
        <Controls session={s} reset={() => rerun(recipe, false)} show={show} />
      </section>
      <div className="rt-readout">
        <div>
          <h2>
            {cursor
              ? "Sample " + digit + " at pass " + cursor
              : "Watch the guesses"}
          </h2>
          <p>
            {cursor
              ? feedback
              : "Each row records one copy’s guesses for the same " +
                digit +
                ". The digit stays put as the copies learn."}
          </p>
          {first > 0 && (
            <button
              className="rt-first"
              onClick={() => {
                s.seek(first);
                stage.current?.focus({ preventScroll: true });
                window.scrollTo(0, 0);
              }}
            >
              First change · pass {first}
            </button>
          )}
          <p className="rt-note">
            This {digit} stays out of the test scores. The original model stays
            unchanged. All learning stays in this tab.
          </p>
        </div>
        {frame && (
          <div>
            <h3>Progress check · {frame.progress.n} other moved digits</h3>
            <Ledger c={frame.progress} />
            <p>
              {cursor
                ? conclusion(frame.progress)
                : "These synthetic digits track progress. A separate set waits for the final test."}
            </p>
          </div>
        )}
      </div>
      {tested && (
        <section
          className="rt-results"
          aria-label="Fresh digit results"
          ref={results}
          tabIndex={-1}
        >
          <button
            className="rt-return"
            onClick={() => {
              stage.current?.focus({ preventScroll: true });
              window.scrollTo(0, 0);
            }}
          >
            <Raster pixels={demo.moved} label={"Map example " + digit} />
            <span>
              Review sample {digit} · demo only
              <small>
                Usual {usual.guess} · Shifted {shifted.guess}
              </small>
            </span>
          </button>
          <Results evidence={evidence} previous={options.previous} />
        </section>
      )}
      <div className="rt-settings">
        <div>
          <h2>Try a different shift</h2>
          <p>
            Change how far the second copy moves its practice digits. Try zero
            to check that the copies match. The test stays the same.
          </p>
        </div>
        <div>
          <div
            className="rt-pick"
            role="group"
            aria-label="Maximum practice shift"
          >
            {[0, 1, 2, 3].map((n) => (
              <button
                aria-pressed={radius === n}
                onClick={() => change(n)}
                key={n}
              >
                {n} px
              </button>
            ))}
          </div>
          <button onClick={() => rerun({ ...recipe, radius }, true)}>
            Reset &amp; train both
          </button>
        </div>
      </div>
      <Details session={s} recipe={recipe} restart={rerun} />
    </main>
  );
}

// Retain just the most recent case in the tab. Visiting another lab suspends it.
export function Retrain({
  model,
  entry,
}: {
  model: Model;
  entry?: Source | null;
}) {
  const [options, set] = useState<Options>(() => ({
    key: 0,
    recipe: { ...standard, source: entry!.source },
    autoplay: false,
  }));
  const pending = useRef<Recipe | null>(null);
  if (entry && options.recipe.source !== entry.source) {
    const replay = pending.current?.source === entry.source;
    set({
      key: options.key + 1,
      recipe: replay ? pending.current! : { ...standard, source: entry.source },
      autoplay: replay,
    });
  }
  useEffect(() => {
    pending.current = null;
  }, [entry]);
  function restart(recipe: Recipe, play: boolean, previous?: Previous[]) {
    const source = retrainRoute(recipe.source)!.source;
    if (source !== options.recipe.source) {
      pending.current = { ...recipe, source };
      location.hash = source;
    } else
      set({
        key: options.key + 1,
        recipe: { ...recipe, source },
        autoplay: play,
        previous,
      });
  }
  return (
    <Experiment
      key={options.key}
      model={model}
      active={!!entry}
      options={options}
      restart={restart}
    />
  );
}
