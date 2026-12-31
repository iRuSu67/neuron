import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import {
  ArrowDown,
  ArrowUpRight,
  ChevronRight,
  ChevronLeft,
  Minus,
  Plus,
} from "lucide-react";
import { examples } from "../../model";
import type { AtlasInput } from "../../brain/Brain";
import { Strokes, Wordmark } from "../Opening";
import type { Model } from "../story";
import { Diagram } from "./Diagram";
import { useJourney, type Stop } from "./Journey";
import {
  address,
  id,
  leaders,
  measure,
  score,
  signed,
  trace,
  type Study,
} from "./measures";
import "./essay.css";
import { Practice } from "../practice/Practice";

type PenProps = {
  model: Model;
  save: (input: AtlasInput) => void;
  active: boolean;
};
type SceneProps = { study: Study; jump: (n: Stop) => void };
type Bet = boolean | "skip" | null;
const Handwriting = memo(Practice);
function Go({
  onClick,
  children,
  sub = false,
}: {
  onClick: () => void;
  children: ReactNode;
  sub?: boolean;
}) {
  return (
    <button className={sub ? "es-follow" : "es-go"} onClick={onClick}>
      <span>
        <ArrowDown size={21} />
      </span>
      {children}
    </button>
  );
}

const Pixel = memo(function Pixel({
  study,
  jump,
  pixel,
  inspect,
  pose,
}: SceneProps & { pixel: number; inspect: (n: number) => void; pose: number }) {
  const { neuron, cells } = study;
  const { value, weight, term, bias, other, level } = trace(study, pixel);
  const select = (n: number) => {
    if (pose !== 1) jump(1);
    inspect((n + 144) % 144);
  };
  const keys = (e: React.KeyboardEvent) => {
    const delta: Record<string, number> = {
      ArrowRight: 1,
      ArrowLeft: -1,
      ArrowUp: -12,
      ArrowDown: 12,
    };
    if (delta[e.key]) {
      e.preventDefault();
      inspect((pixel + delta[e.key] + 144) % 144);
    }
  };
  return (
    <section data-beat="">
      <div data-scene="" tabIndex={-1}>
        <h2>
          How much <em>ink?</em>
        </h2>
        <p>
          This 9 fills a grid of 12 × 12 squares. Each square, or{" "}
          <strong>pixel</strong>, holds one number from 0 for blank paper to 1
          for solid ink.
        </p>
        <div
          className="es-samples"
          role="group"
          aria-label="Pick an example pixel"
        >
          {["Blank", "Faint edge", "Solid"].map((name, i) => (
            <button
              key={name}
              onClick={() => select(cells[i])}
              aria-pressed={pixel === cells[i]}
            >
              <span style={{ opacity: study.inputs[cells[i]] }} />
              {name}
            </button>
          ))}
        </div>
        <div className="es-cell" onKeyDown={keys}>
          <button aria-label="Previous pixel" onClick={() => select(pixel - 1)}>
            <ChevronLeft />
          </button>
          <output aria-label="Selected pixel">
            {address(pixel)} <b>{value.toFixed(2)}</b>
          </output>
          <button aria-label="Next pixel" onClick={() => select(pixel + 1)}>
            <ChevronRight />
          </button>
        </div>
        <Go sub onClick={() => jump("sum")}>
          Follow this square
        </Go>
      </div>
      <div data-scene="" tabIndex={-1}>
        <h3>
          One tiny <em>calculator.</em>
        </h3>
        <p>
          A <strong>neuron</strong> multiplies each pixel by a number it learned
          for that spot. That number is a <strong>weight</strong>. Positive
          weights add. Negative ones subtract.
        </p>
        <div className="es-part" onKeyDown={keys}>
          <button
            aria-label="Inspect previous square"
            onClick={() => inspect((pixel + 143) % 144)}
          >
            <ChevronLeft />
          </button>
          <output aria-label="One contribution">
            <span className="es-sr">
              {address(pixel)}. {value.toFixed(2)} times {signed(weight)}.{" "}
            </span>
            {term === 0
              ? "This adds zero"
              : `This ${term > 0 ? "adds" : "subtracts"} ${signed(Math.abs(term)).slice(1)}`}
          </output>
          <button
            aria-label="Inspect next square"
            onClick={() => inspect((pixel + 1) % 144)}
          >
            <ChevronRight />
          </button>
        </div>
        <p>
          Neuron {id(neuron)} adds all 144 parts and a starting value. It passes{" "}
          <strong>{level.toFixed(2)}</strong> to the next layer.
        </p>
        <details className="es-math">
          <summary>Check the sum</summary>
          <dl>
            <dt>Ink × weight</dt>
            <dd>
              {value.toFixed(4)} × {weight.toFixed(4)}
            </dd>
            <dt>Selected part</dt>
            <dd>{term.toFixed(4)}</dd>
            <dt>Other 143 parts</dt>
            <dd>{other.toFixed(4)}</dd>
            <dt>Starting value (bias)</dt>
            <dd>{bias.toFixed(4)}</dd>
            <dt>Total</dt>
            <dd>{(other + term + bias).toFixed(4)}</dd>
          </dl>
          <small>
            Negative totals become zero. The numbers here are rounded. Picking a
            square only inspects the calculation.
          </small>
        </details>
        <Go onClick={() => jump(2)}>See the whole network</Go>
      </div>
    </section>
  );
});

const Learning = memo(function Learning({
  study,
  jump,
  pixel,
}: SceneProps & { pixel: number }) {
  const { c, neuron, key, weights, inputs } = study;
  const spot = inputs[pixel] > 0 ? pixel : study.cells[2];
  const winner = c.a.winner;
  return (
    <section data-beat="" data-scene="" tabIndex={-1}>
      <h2>
        How did it <em>learn?</em>
      </h2>
      <p>
        It practiced on <strong>12,000 computer-drawn digits</strong>. After
        each batch, its mistakes guided small changes to the weights.
      </p>
      <figure className="es-strip">
        <div aria-hidden="true">
          {examples.map((ink, d) => (
            <svg key={d} viewBox="0 0 12 12">
              <Strokes ink={ink} />
            </svg>
          ))}
        </div>
        <figcaption>Templates used to generate its practice digits</figcaption>
      </figure>
      <p>
        All 32 neurons read every pixel. Another 16 combine their signals. The
        highest of ten scores wins. Here it’s{" "}
        <strong>
          {winner} at {score(c.a.layers[3][winner])}.
        </strong>
      </p>
      <small>
        Follow the rings. Neuron {id(neuron)} sends{" "}
        {c.a.layers[1][neuron].toFixed(2)} to layer two, helping make signal{" "}
        {id(key)} ({c.a.layers[2][key].toFixed(2)}). Each arrow stands for many
        connections.
      </small>
      <div className="es-location">
        <div>
          <span>{signed(weights[spot])}</span>
          <svg viewBox="0 0 116 32" aria-hidden="true">
            <path
              d="M4 2v28h28V2z M44 2v28h28V2z M84 2v28h28V2z"
              stroke="currentColor"
              fill="none"
            />
            <rect
              x="5"
              y="3"
              width="26"
              height="26"
              opacity={inputs[spot]}
              fill="currentColor"
            />
            <path
              d="M36 16h60l-9 -10m9 10-9 10"
              stroke="var(--ink)"
              fill="none"
              strokeWidth="2.5"
            />
          </svg>
          <span>{signed(weights[spot + 2])}</span>
        </div>
        <small>
          In neuron {id(neuron)},{" "}
          {spot === pixel ? "your pixel" : "a solid pixel"} meets a different
          weight two squares to the right.
        </small>
      </div>
      <Go onClick={() => jump(3)}>Move the 9</Go>
    </section>
  );
});

const Prediction = memo(function Prediction({
  study,
  jump,
  bet,
  choose,
  offset,
  move,
}: SceneProps & {
  bet: Bet;
  choose: (bet: Bet) => void;
  offset: number;
  move: (n: number) => void;
}) {
  const { c, positions, key } = study;
  const result = positions[offset];
  const same = c.a.winner === c.b.winner;
  const first = c.a.winner;
  return (
    <section data-beat="" data-scene="" tabIndex={-1}>
      <h2>
        Still a <em>9?</em>
      </h2>
      <p>
        Move every stroke <strong>two squares right.</strong> All the ink stays
        inside the grid. Will the network stick with {first}?
      </p>
      <div className="es-bet">
        <button aria-pressed={bet === true} onClick={() => choose(true)}>
          Still a 9
        </button>
        <button aria-pressed={bet === false} onClick={() => choose(false)}>
          Something else
        </button>
      </div>
      <div className="es-answer">
        <div role="status">
          {bet === null ? (
            <p>
              Make a guess or slide the 9 yourself. You can also tap a position
              below.
            </p>
          ) : (
            <p>
              <strong>
                {offset === 2 && typeof bet === "boolean"
                  ? same === bet
                    ? "You called it. "
                    : "It disagrees. "
                  : ""}
                The network picks {result.winner}.
              </strong>{" "}
              {offset === 2
                ? "Same ink, different weights."
                : offset === 1
                  ? "One square right."
                  : "Back in the middle."}{" "}
              Signal {id(key)} reads {result.layers[2][key].toFixed(2)}.
              <span className="es-sr">
                {" "}
                Top score {score(result.layers[3][result.winner])}.
              </span>
            </p>
          )}
        </div>
        <div
          className="es-nudge"
          role="group"
          aria-label="Move the ink to the right"
        >
          {["Original", "1 square", "2 squares"].map((name, i) => (
            <button
              key={name}
              aria-pressed={(bet === null ? 0 : offset) === i}
              onClick={() => move(i)}
            >
              {name}
            </button>
          ))}
        </div>
      </div>
      <Go onClick={() => (bet === null ? choose("skip") : jump(4))}>
        {bet === null ? "See the result" : "Fix the two-square guess"}
      </Go>
    </section>
  );
});

// Both curves use the whole 0–100% scale and the very same 101
// calculations as the dial. No interpolated or hard-coded switch.
const Curves = memo(function Curves({ study }: { study: Study }) {
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <path
        d="M0 0H100 M0 50H100 M0 100H100"
        stroke="var(--es-rule)"
        fill="none"
        vectorEffect="non-scaling-stroke"
      />
      {[study.c.b.winner, study.c.a.winner].map((d, i) => (
        <polyline
          key={d}
          fill="none"
          stroke={i ? "var(--es-blue)" : "var(--es-hot)"}
          strokeWidth="2.5"
          vectorEffect="non-scaling-stroke"
          points={study.dial
            .map(({ scores }, j) => j + "," + (1 - scores[d]) * 100)
            .join(" ")}
        />
      ))}
    </svg>
  );
});

function Repair({
  study,
  jump,
  amount,
  edit,
  revealed,
  replay,
}: SceneProps & {
  replay: () => void;
  revealed: boolean;
  amount: number;
  edit: (n: number) => void;
}) {
  const { c, low, high, key, dial, flip } = study;
  const current = dial[amount],
    strength = current.levels[key];
  const top = leaders(current.scores);
  const result =
    top.length === 1
      ? `${top[0]} at ${score(current.scores[top[0]])}`
      : `Tie between ${top.join(" and ")}`;
  return (
    <section
      data-beat=""
      data-scene=""
      tabIndex={-1}
      className="es-repair"
      inert={!revealed}
    >
      <h2>
        Change <em>one</em> signal.
      </h2>
      <p>
        Two squares right, different weights put{" "}
        <strong>
          {c.b.winner} ahead at {score(c.b.layers[3][c.b.winner])}.
        </strong>{" "}
        Raise one signal to bring {c.a.winner} back. The ink stays still.
      </p>
      <div className="es-dial">
        <div>
          <label htmlFor="es-strength">
            Signal {id(key)} <b>{strength.toFixed(2)}</b>
          </label>
          <button
            className="es-text"
            onClick={() => edit(amount === 100 ? 0 : 100)}
          >
            {amount === 100 ? "Undo the fix" : "Restore the signal"}
          </button>
        </div>
        <div className="es-key" aria-hidden="true">
          <span>{c.b.winner} score</span>
          <span>Slide to compare</span>
          <span>{c.a.winner} score</span>
        </div>
        <div className="es-track">
          <button
            aria-label="Decrease signal one step"
            disabled={amount === 0}
            onClick={() => edit(amount - 1)}
          >
            <Minus size={18} />
          </button>
          <div className="es-graph">
            <div className="es-plot" aria-hidden="true">
              <Curves study={study} />
              <i style={{ transform: "translateX(" + amount + "%)" }}>
                {[c.b.winner, c.a.winner].map((d) => (
                  <span
                    key={d}
                    style={{
                      transform:
                        "translateY(" + (1 - current.scores[d]) * 100 + "%)",
                    }}
                  />
                ))}
              </i>
            </div>
            <input
              id="es-strength"
              min="0"
              max="100"
              step="1"
              type="range"
              value={amount}
              aria-valuetext={`Step ${amount} of 100, signal ${strength.toFixed(2)}, ${result}`}
              aria-describedby="es-help"
              onChange={(e) => edit(e.target.valueAsNumber)}
            />
          </div>
          <button
            aria-label="Increase signal one step"
            disabled={amount === 100}
            onClick={() => edit(amount + 1)}
          >
            <Plus size={18} />
          </button>
        </div>
        <div className="es-ticks">
          <span>Moved {low.toFixed(2)}</span>
          <span>Step {amount}</span>
          <span>Original {high.toFixed(2)}</span>
        </div>
      </div>
      <p className="es-sr" id="es-help">
        Left and right move one step. The curves trace the scores for{" "}
        {c.b.winner} and {c.a.winner} from the moved signal to its original
        strength. The highest of all ten wins.
      </p>
      <div className="es-effect" role="status">
        <p>
          <strong>
            {amount ? "Edited guess" : "Moved guess"} · {result}.
          </strong>{" "}
          <span className="es-sr">
            {c.b.winner} scores {score(current.scores[c.b.winner])} and{" "}
            {c.a.winner} scores {score(current.scores[c.a.winner])}.
          </span>
          This lasts one calculation. The other 15 signals stay put. No weights
          change.
        </p>
      </div>
      <div className="es-flip">
        {flip && (
          <button
            className="es-text"
            onClick={() => edit(amount === flip[0] ? flip[1] : flip[0])}
          >
            {amount === flip[0]
              ? "Cross to step " + flip[1]
              : amount === flip[1]
                ? "Back to step " + flip[0]
                : "Find the switch"}
          </button>
        )}
        {amount > 0 && amount < 100 ? (
          <button className="es-text" onClick={() => edit(0)}>
            Undo the fix
          </button>
        ) : (
          <button className="es-text" onClick={replay}>
            Replay the question
          </button>
        )}
      </div>
      <Go onClick={() => jump(5)}>Test your own handwriting</Go>
    </section>
  );
}

export function Essay({
  model,
  theme,
  active,
  resume,
  save,
}: PenProps & { theme: ReactNode; resume: RefObject<number> }) {
  const { root, step, pose, jump } = useJourney(active, resume);
  const study = useMemo(() => measure(model, examples[9]), [model]);
  const [pixel, inspect] = useState(study.cells[1]);
  const [bet, setBet] = useState<Bet>(null);
  const [offset, setOffset] = useState(2);
  const [amount, restore] = useState(0);
  const [drag, preview] = useState<number | null>(null);
  // Scrolling straight through counts as skipping. Keep the comparison
  // available when reading backwards, separate from the edited outcome.
  useEffect(() => {
    if (step !== 3) preview(null);
    if (step >= 4) setBet((old) => old ?? "skip");
  }, [step]);
  const choose = useCallback(
    (choice: Bet) => {
      if (step !== 3) jump(3);
      setBet(choice);
      setOffset(2);
    },
    [jump, step],
  );
  const move = useCallback(
    (n: number) => {
      if (step !== 3) jump(3);
      setBet((old) => old ?? "skip");
      setOffset(n);
    },
    [step, jump],
  );
  const restart = useCallback(() => jump(0), [jump]);
  const replay = useCallback(() => {
    setBet(null);
    setOffset(2);
    restore(0);
    jump(3);
  }, [jump]);
  const revealed = step >= 4 || bet !== null || drag !== null;
  const shown = step >= 3 && revealed;
  const distance = step >= 4 ? 2 : shown ? (drag ?? offset) : 0;
  const follow = <Go onClick={() => jump(1)}>Scroll to follow the 9</Go>;
  return (
    <main
      className="es"
      ref={root}
      data-chapter={step}
      data-pose={pose}
      aria-label="An interactive introduction to neural networks"
    >
      <div className="es-head">
        <div className="es-nav es-wrap">
          <Wordmark />
          <a href="#explore">
            <span>
              <span className="es-skip">Skip to </span>experiments
            </span>{" "}
            <ArrowUpRight size={17} />
          </a>
          {theme}
        </div>
        <div className="es-progress">
          <i />
        </div>
      </div>
      <div className="es-story es-wrap">
        <section data-beat="" data-scene="" tabIndex={-1} className="es-lead">
          <h1>
            Can a 9<br />
            <em>fool</em> an AI?
          </h1>
          <p>
            You see a 9. This small neural network gets 144 numbers. What if we
            move the 9 two squares right?
          </p>
          {follow}
        </section>
        <div className="es-frame">
          <Diagram
            study={study}
            pose={pose}
            offset={distance}
            outcome={step >= 4 ? study.dial[amount] : study.readings[distance]}
            pixel={pixel}
            inspect={inspect}
            shown={shown}
            move={move}
            preview={preview}
          />
        </div>
        <div className="es-mobile-go">{follow}</div>
        <div className="es-copy">
          <Pixel
            study={study}
            jump={jump}
            pixel={pixel}
            inspect={inspect}
            pose={pose}
          />
          <Learning study={study} jump={jump} pixel={pixel} />
          <Prediction
            study={study}
            jump={jump}
            bet={drag === null ? bet : (bet ?? "skip")}
            choose={choose}
            offset={drag ?? offset}
            move={move}
          />
          <Repair
            replay={replay}
            revealed={revealed}
            study={study}
            jump={jump}
            amount={amount}
            edit={restore}
          />
        </div>
      </div>
      <Handwriting
        model={model}
        active={active}
        save={save}
        onRestart={restart}
      />
    </main>
  );
}
