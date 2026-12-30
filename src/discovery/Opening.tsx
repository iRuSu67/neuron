import { usePlayback } from "./usePlayback";
import { useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Pause,
  Play,
  Power,
  RotateCcw,
  X,
  CircleHelp,
} from "lucide-react";
import { examples, type Drawing } from "../model";
import { Readout, SignalPrint } from "./SignalPrint";
import type { AtlasInput } from "../brain/Brain";
import { readStory, remember, type Model } from "./story";

export function Wordmark() {
  return (
    <a className="brand" aria-label="Neuron home" href="#explore">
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
  );
}
export function Strokes({ ink }: { ink: Drawing }) {
  return (
    <>
      {ink.map((path, i) => (
        <polyline
          key={i}
          points={[path[0], ...path].map((p) => p.join(",")).join(" ")}
          stroke="currentColor"
          fill="none"
          strokeWidth="1.12"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </>
  );
}
export function Opening({
  model,
  sendToAtlas,
  theme,
}: {
  model: Model;
  sendToAtlas: (input: AtlasInput) => void;
  theme: React.ReactNode;
}) {
  const [step, set] = useState(0);
  const guide = useRef<HTMLDialogElement>(null);
  const [playing, play] = usePlayback();
  const ink = examples[4];
  const original = useMemo(() => readStory(model, ink, false), [model, ink]);
  const off = step === 1;
  const muted = useMemo(() => readStory(model, ink, true), [model, ink]);
  const signal = off ? muted : original;
  const advance = () => {
    if (step === 2) {
      location.hash = "explore";
      return;
    }
    if (off) remember();
    set(step + 1);
  };
  const action = [
    "Switch off one neuron",
    "Turn it back on",
    "Explore six experiments",
  ][step];
  const answer = signal.winner;
  const before = original.winner;
  return (
    <main
      className={"ds-opening" + (off ? " is-off" : "")}
      data-playing={playing}
      aria-label="Interactive introduction"
    >
      <div className="ds-bar">
        <div className="ds-sign">
          <Wordmark />
          <span>Interactive AI lab</span>
        </div>
        <div>
          {step > 0 && (
            <button onClick={() => set(0)} aria-label="Replay" title="Replay">
              <RotateCcw size={17} />
              <span>Replay</span>
            </button>
          )}
          {step !== 2 && (
            <a href="#explore" onClick={remember}>
              Skip intro <ArrowRight size={17} />
            </a>
          )}
          {theme}
        </div>
      </div>
      <div className="ds-scene">
        <div className="ds-story" role="status" aria-atomic="true">
          <h1>
            {step === 0 ? (
              "How does AI read handwriting?"
            ) : off ? (
              <>
                It read the {before} as an {answer}.
              </>
            ) : (
              <>It sees a {answer} again.</>
            )}
          </h1>
          <p>
            {step === 0 ? (
              "This AI learned to read numbers from examples. Try to make it misread a 4 without changing the drawing."
            ) : off ? (
              <>
                This neuron gave {before} a higher score and {answer} a lower
                one. Without its signal, {answer} wins. The drawing never
                changed.
              </>
            ) : (
              <>
                The AI combines signals from many neurons. Together they form a
                neural network. Here, just one signal made the difference.
              </>
            )}
          </p>
        </div>
        <div className="ds-evidence">
          <div className="ds-drawing">
            <div className="ds-paper">
              <svg
                viewBox="-1.5 -1.5 15 15"
                role="img"
                aria-label="A handwritten 4"
              >
                <Strokes ink={ink} />
              </svg>
            </div>
            <span>The drawing</span>
          </div>
          <SignalPrint signal={signal} />
          <button
            className="ds-spot"
            aria-label={
              off
                ? "Restore highlighted neuron"
                : "Switch off highlighted neuron"
            }
            onClick={() => (step === 2 ? set(1) : advance())}
          >
            <Power aria-hidden="true" />
            <span>Neuron {off ? "off" : "on"}</span>
          </button>
          <button
            className="ds-display"
            aria-label={"Why did the AI guess " + answer + "?"}
            onClick={() => {
              guide.current!.showModal();
              guide.current!.scrollTop = 0;
            }}
          >
            <strong key={step}>
              <span>{answer}</span>
              <Readout digit={answer} />
            </strong>
            <span>AI’s guess</span>
          </button>
        </div>
        <div className="ds-options">
          <p>
            {step === 0 ? (
              <>
                A <b>neuron</b> is a small part of the AI. Its signal helps the
                AI decide.
              </>
            ) : off ? (
              "Turn the neuron back on. Will the AI get it right again?"
            ) : (
              "Try a digit of your own, or explore how AI learns."
            )}
          </p>
          <div>
            <button className="ds-action" onClick={advance}>
              {step !== 2 && <Power size={19} />}
              {action}
              {step === 2 && <ArrowRight size={18} />}
            </button>
            {step === 2 && (
              <a href="#digits/draw">
                Draw your own <ArrowRight size={17} />
              </a>
            )}
          </div>
        </div>
      </div>
      <div className="ds-legend">
        <span>Step {step + 1} of 3</span>
        <button
          onClick={() => play(!playing)}
          aria-label={playing ? "Pause signals" : "Play signals"}
        >
          {playing ? <Pause size={15} /> : <Play size={15} />}
          <span>{playing ? "Pause" : "Play"} signals</span>
        </button>
        <button
          onClick={() => {
            guide.current!.showModal();
            guide.current!.scrollTop = 0;
          }}
        >
          <CircleHelp size={17} />
          How it works
        </button>
      </div>
      <dialog ref={guide} className="ds-explain" aria-labelledby="ds-question">
        <button
          aria-label="Close explanation"
          onClick={() => guide.current!.close()}
        >
          <X size={19} />
        </button>
        <h2 id="ds-question">Inside this guess</h2>
        <p>
          The AI gives each digit a score and picks the highest.{" "}
          {step === 0
            ? "Here are its top two guesses."
            : "See how one signal changes the winning digit."}
        </p>
        <div className="ds-comparison">
          {(step === 0 ? [original] : [original, muted]).map((result) => {
            const on = result === original;
            const digits =
              step === 0
                ? result.layers[3]
                    .map((_, i) => i)
                    .sort((a, b) => result.layers[3][b] - result.layers[3][a])
                    .slice(0, 2)
                : [before, muted.winner];
            return (
              <div key={String(on)} className="ds-score-pair">
                {step > 0 && <b>Neuron {on ? "on" : "off"}</b>}
                {digits.map((digit) => {
                  const value = result.layers[3][digit];
                  return (
                    <div key={digit} className="ds-reading" data-digit={digit}>
                      <span>{digit}</span>
                      <i>
                        <i style={{ width: value * 100 + "%" }} />
                      </i>
                      <span>
                        {value > 0.9995
                          ? ">99.9"
                          : value < 0.0005
                            ? "<0.1"
                            : (value * 100).toFixed(1)}
                        %
                      </span>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
        <h3>Where do the scores come from?</h3>
        <div className="ds-pixels">
          <svg
            viewBox="0 0 12 12"
            role="img"
            aria-label="The twelve by twelve pixel input"
          >
            {signal.layers[0].map((v, i) => (
              <rect
                key={i}
                x={i % 12}
                y={Math.floor(i / 12)}
                width=".92"
                height=".92"
                fill="currentColor"
                opacity={0.06 + 0.94 * v}
              />
            ))}
          </svg>
          <p>
            The AI reads 144 squares of ink. Each of the 48 neurons inside
            combines numbers and passes on a signal.
          </p>
        </div>
        <p>
          The lines show some of those connections. This AI learned from
          computer-generated handwriting. Even a high score can be wrong.
        </p>
        <a
          href="#brain"
          onClick={() =>
            sendToAtlas({ ink, disabled: signal.disabled, origin: "intro" })
          }
        >
          Inspect this drawing in 3D <ArrowRight size={17} />
        </a>
      </dialog>
    </main>
  );
}
