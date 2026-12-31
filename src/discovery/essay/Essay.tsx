import { useMemo, useState, type ReactNode, type RefObject } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  RotateCcw,
  ChevronRight,
  ChevronLeft,
  Undo2,
} from "lucide-react";
import { examples, raster, type Drawing } from "../../model";
import type { AtlasInput } from "../../brain/Brain";
import { Wordmark } from "../Opening";
import { shift } from "../shift";
import type { Model } from "../story";
import { Pad, usePadButtons } from "../understand/Pad";
import { compare, intervene, observed } from "../xray/decision";
import { Diagram } from "./Diagram";
import { useJourney } from "./Journey";
import "./essay.css";

const score = (n: number) => (n * 100).toFixed(1) + "%";
type PenProps = {
  model: Model;
  save: (input: AtlasInput) => void;
  active: boolean;
};

function TestPad({ model, save, active }: PenProps) {
  const [ink, draw] = useState<Drawing>([]);
  const reading = useMemo(() => model(ink, []), [model, ink]);
  const partial = reading.layers[0].filter(Boolean).length < 10;
  const host = usePadButtons(active);
  const blank = reading.blank;
  return (
    <div className="es-try" ref={host}>
      <div className="es-trybox">
        <div className="es-pad">
          <Pad ink={ink} draw={draw} label="Draw a number here" />
          {blank && <span>Draw here</span>}
        </div>
        <div className="es-own" role="status">
          <span>AI guess</span>
          <b>{blank ? "?" : reading.winner}</b>
          <span>
            {blank
              ? "Waiting for ink"
              : partial
                ? "Keep drawing"
                : score(reading.layers[3][reading.winner]) + " score"}
          </span>
        </div>
      </div>
      <div className="es-pen">
        <button onClick={() => draw(examples[9])}>Use sample 9</button>
        <button onClick={() => draw(ink.slice(0, -1))} disabled={blank}>
          <Undo2 size={16} /> Undo
        </button>
        <button onClick={() => draw([])} disabled={blank}>
          Clear
        </button>
      </div>
      <div className="es-inspect">
        {blank ? (
          <span>Try a single digit, from 0 to 9.</span>
        ) : (
          <a
            href="#digits"
            onClick={() => save({ ink, disabled: [], origin: "digits" })}
          >
            Look inside this guess <ArrowRight size={18} />
          </a>
        )}
      </div>
    </div>
  );
}

function Go({
  onClick,
  children,
}: {
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button className="es-go" onClick={onClick}>
      <span>
        <ArrowDown size={22} />
      </span>
      {children}
    </button>
  );
}

export function Essay({
  model,
  theme,
  active,
  resume,
  save,
}: PenProps & { theme: ReactNode; resume: RefObject<number> }) {
  const { root, step, slice, wipe, jump } = useJourney(active, resume);
  const c = useMemo(() => {
    const original = raster(examples[9]);
    return compare(model, original, shift(original, 2, 0), [])!;
  }, [model]);
  const [pixel, inspect] = useState(() =>
    c.a.layers[0].findIndex((v) => v > 0.4 && v < 0.75),
  );
  const [guess, predict] = useState<boolean | null>(null);
  const one = useMemo(
    () =>
      compare(
        model,
        c.a.layers[0],
        shift(Float32Array.from(c.a.layers[0]), 1, 0),
        [],
      )!,
    [model, c],
  );
  const [offset, move] = useState(2);
  const [amount, restore] = useState(0);
  const same = c.a.winner === c.b.winner;
  const key = c.suggested!;
  const distance = step >= 4 ? 2 : step === 3 && guess !== null ? offset : 0;
  const reading = distance === 1 ? one : c;
  const answer = offset === 0 ? c.a : offset === 1 ? one.b : c.b;
  function check(bet: boolean) {
    if (step !== 3) jump(3);
    predict(bet);
    move(2);
  }
  const low = c.b.layers[2][key],
    high = c.a.layers[2][key];
  const strength = amount === 100 ? high : low + ((high - low) * amount) / 100;
  const fixed = useMemo(() => intervene(c, key, strength), [c, key, strength]);
  const result = useMemo(
    () => (step >= 4 ? fixed : observed(reading, distance === 0)),
    [step, fixed, reading, distance],
  );
  const cell = c.a.layers[0][pixel];
  const follow = <Go onClick={() => jump(1)}>Scroll to follow the 9</Go>;
  return (
    <main
      className="es"
      ref={root}
      data-chapter={step}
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
        <div className="es-progress" />
      </div>
      <div className="es-story es-wrap">
        <section data-beat="" tabIndex={-1} className="es-lead">
          <h1>
            How does AI
            <br />
            <em>actually</em> work?
          </h1>
          <p>
            You see a 9. This AI sees 144 numbers. If we slide the 9 a little to
            the right, will you both still agree?
          </p>
          {follow}
        </section>
        <div className="es-frame">
          <Diagram
            step={step}
            slice={slice}
            wipe={wipe}
            c={reading}
            offset={distance}
            result={result}
            pixel={pixel}
            inspect={inspect}
          />
        </div>
        <div className="es-mobile-go">{follow}</div>
        <div className="es-copy">
          <section data-beat="" tabIndex={-1}>
            <h2>Ink becomes numbers.</h2>
            <p>
              Each square holds one number. A blank square is 0, solid ink is 1,
              and the edges of a stroke fall somewhere in between.
            </p>
            <div className="es-cell">
              <button
                aria-label="Previous pixel"
                onClick={() => {
                  if (step !== 1) jump(1);
                  inspect((pixel + 143) % 144);
                }}
              >
                <ChevronLeft />
              </button>
              <output aria-label="Selected pixel">
                Row {1 + Math.floor(pixel / 12)}, column {1 + (pixel % 12)}{" "}
                <b>{cell.toFixed(2)}</b>
              </output>
              <button
                aria-label="Next pixel"
                onClick={() => {
                  if (step !== 1) jump(1);
                  inspect((pixel + 1) % 144);
                }}
              >
                <ChevronRight />
              </button>
            </div>
            <Go onClick={() => jump(2)}>How does it learn?</Go>
          </section>
          <section data-beat="" tabIndex={-1}>
            <h2>How did it learn?</h2>
            <p>
              This <strong>neural network</strong> practiced on 12,000
              computer-drawn digits. After each batch, it used its mistakes to
              adjust the connections between neurons.
            </p>
            <p>
              Each dot is a neuron. It weighs the numbers it receives and sends
              one number forward. At the end, each digit gets a score.{" "}
              <strong>{c.a.winner} wins.</strong>
            </p>
            <small>The lines show a few of the connections.</small>
            <Go onClick={() => jump(3)}>Put it to the test</Go>
          </section>
          <section data-beat="" tabIndex={-1}>
            <h2>
              Still a <em>9?</em>
            </h2>
            <p>
              Imagine sliding the 9 two squares to the right. Every stroke stays
              inside the grid. What will the AI say?
            </p>
            <div className="es-bet">
              <button onClick={() => check(true)} aria-pressed={guess === true}>
                Still a 9
              </button>
              <button
                onClick={() => check(false)}
                aria-pressed={guess === false}
              >
                Something else
              </button>
            </div>
            <div className="es-answer" role="status">
              {guess === null ? (
                <p>Pick an answer to move the ink.</p>
              ) : (
                <>
                  <p>
                    <strong>
                      {offset === 2
                        ? guess === same
                          ? "You called it. "
                          : "It disagrees. "
                        : ""}
                      The AI picks {answer.winner}.
                    </strong>{" "}
                    {offset === 2
                      ? "The same ink now activates a different mix of neurons."
                      : offset === 1
                        ? "The ink shifted one square to the right."
                        : "Back where we started."}
                  </p>
                  <div
                    className="es-nudge"
                    role="group"
                    aria-label="Move the ink to the right"
                  >
                    {["Original", "1 square", "2 squares"].map((title, i) => (
                      <button
                        key={title}
                        aria-pressed={offset === i}
                        onClick={() => {
                          if (step !== 3) jump(3);
                          move(i);
                        }}
                      >
                        {title}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
            <Go onClick={() => jump(4)}>
              {guess === null ? "See the result" : "Look inside the mistake"}
            </Go>
          </section>
          <section data-beat="" tabIndex={-1}>
            <h2>
              Can you bring
              <br />
              the <em>9 back?</em>
            </h2>
            <p>
              The move weakened the orange signal and {c.b.winner} took the
              lead. Drag the slider until the answer flips.
            </p>
            <div className="es-dial">
              <label htmlFor="es-strength">
                Signal strength <b>{strength.toFixed(2)}</b>
              </label>
              <button
                className="es-text"
                onClick={() => {
                  if (step !== 4) jump(4);
                  restore(amount === 100 ? 0 : 100);
                }}
              >
                {amount === 100 ? "Undo the fix" : "Restore the signal"}
              </button>
              <input
                type="range"
                id="es-strength"
                value={amount}
                min="0"
                max="100"
                aria-valuetext={
                  strength.toFixed(2) + ", AI reads " + fixed.winner
                }
                onChange={(e) => restore(e.target.valueAsNumber)}
              />
              <span>Moved · {low.toFixed(2)}</span>
              <span>Original · {high.toFixed(2)}</span>
            </div>
            <div className="es-effect" role="status">
              <p>
                <strong>
                  The AI picks {fixed.winner} at{" "}
                  {score(fixed.scores[fixed.winner])}.
                </strong>{" "}
                {fixed.winner === c.a.winner
                  ? "You fixed one guess. The network hasn’t learned from the fix."
                  : "The ink and the other 15 signals in this layer stay put."}
              </p>
            </div>
            <Go onClick={() => jump(5)}>Test your own handwriting</Go>
          </section>
        </div>
      </div>
      <section className="es-own-section" data-beat="" tabIndex={-1}>
        <div className="es-wrap es-final">
          <div>
            <h2>
              Now try <em>yours.</em>
            </h2>
            <p>
              Draw a big 9 in the middle. Then clear it and draw one near the
              edge. Can you fool the same network?
            </p>
            <small>Your drawing stays in this tab.</small>
          </div>
          <TestPad model={model} active={active} save={save} />
        </div>
      </section>
      <div className="es-wrap es-links">
        <h2>Keep testing.</h2>
        <a href="#digits/retrain/9/2/0">
          <span>Can practice fix the mistake?</span>
          <span>
            Train two copies <ArrowUpRight />
          </span>
        </a>
        <a href="#academy">
          <span>Can you change a guess without moving the ink?</span>
          <span>
            Solve five puzzles <ArrowUpRight />
          </span>
        </a>
        <a href="#circuit">
          <span>Can a driver handle a track it’s never seen?</span>
          <span>
            Race cars <ArrowUpRight />
          </span>
        </a>
        <div>
          <button className="es-text" onClick={() => jump(0)}>
            <RotateCcw size={16} /> Back to top
          </button>
          <a href="#explore">
            All six experiments <ArrowRight size={19} />
          </a>
        </div>
      </div>
    </main>
  );
}
