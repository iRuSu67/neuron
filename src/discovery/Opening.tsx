import { usePlayback } from "./usePlayback";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  ArrowDown,
  Pause,
  Play,
  Power,
  RotateCcw,
} from "lucide-react";
import { examples, type Drawing } from "../model";
import { Portrait } from "./Portrait";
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
  featuredLab,
}: {
  model: Model;
  featuredLab: boolean;
}) {
  const [step, set] = useState(0);
  const [pointed, point] = useState(false);
  const [playing, play] = usePlayback();
  const ink = examples[4];
  const original = useMemo(() => readStory(model, ink, false), [model, ink]);
  const off = step === 1;
  const signal = useMemo(() => readStory(model, ink, off), [model, ink, off]);
  const advance = () => {
    point(false);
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
  return (
    <section
      className={"ds-opening" + (off ? " is-off" : "")}
      aria-label="Interactive introduction"
    >
      <div className="ds-bar">
        <Wordmark />
        <div>
          <button
            onClick={() => play(!playing)}
            aria-label={playing ? "Pause lights" : "Play lights"}
            title={playing ? "Pause lights" : "Play lights"}
          >
            {playing ? <Pause size={16} /> : <Play size={16} />}
          </button>
          {step !== 0 && (
            <button
              onClick={() => {
                set(0);
                point(false);
              }}
            >
              <RotateCcw size={15} /> Replay
            </button>
          )}
          {step !== 2 && (
            <a href="#explore" onClick={remember}>
              Skip intro <ArrowRight size={17} />
            </a>
          )}
        </div>
      </div>
      <div className="ds-scene">
        <div className="ds-story">
          <div className="ds-kicker">
            <i />
            {
              [
                "01 / 03　 Recognition",
                "02 / 03　 Interruption",
                "03 / 03　 Recovery",
              ][step]
            }
          </div>
          <h1 key={step}>
            {step === 0 ? (
              <>
                Change an
                <br />
                <em>AI’s mind.</em>
              </>
            ) : off ? (
              <>
                Same ink.
                <br />
                <em>New guess.</em>
              </>
            ) : (
              <>
                One tiny
                <br />
                <em>difference.</em>
              </>
            )}
          </h1>
          <div className="ds-evidence" aria-live="polite" aria-atomic="true">
            <div>
              <span>Handwriting</span>
              <svg
                viewBox="-2 -2 16 16"
                role="img"
                aria-label="A handwritten 4"
              >
                <Strokes ink={ink} />
              </svg>
            </div>
            <svg
              viewBox="0 0 94 29"
              width="94"
              fill="none"
              stroke="currentColor"
              aria-hidden="true"
            >
              {[3, 8, 14, 20, 25].map((y) => (
                <path key={y} d={`M0 ${y} C28 ${y} 26 14 53 14 L90 14`} />
              ))}
              <path d="M81 6L90 14L81 22" strokeWidth="2" />
            </svg>
            <div>
              <span>AI’s guess</span>
              <strong key={step}>{signal.winner}</strong>
            </div>
          </div>
          <p role="status">
            {step === 0 ? (
              "This AI reads handwriting. Can you change its guess without changing the ink? Try the orange ring."
            ) : off ? (
              <>
                You silenced one neuron. Its signal boosted {original.winner}{" "}
                and held back {signal.winner}. Now {signal.winner} wins, even
                though the drawing stayed the same.
              </>
            ) : (
              <>
                It reads {signal.winner} again. The AI combines many signals to
                make a guess. Even one can tip the balance.
              </>
            )}
          </p>
          <div className="ds-options">
            <button className="ds-primary" onClick={advance}>
              {step !== 2 && <Power size={19} />}
              {action}
              {step === 2 && <ArrowRight size={19} />}
            </button>
            {step === 2 && (
              <a href="#digits">
                Draw your own <ArrowRight size={16} />
              </a>
            )}
          </div>
        </div>
        <Portrait model={model} signal={signal} playing={playing}>
          <button
            className="ds-field"
            aria-label="About the lights"
            onClick={() => point(!point)}
            aria-expanded={pointed}
          />
          {pointed && (
            <div className="ds-nudge">
              Try the orange ring here.{" "}
              <a href="#brain">
                Pick any light in Atlas <ArrowRight size={15} />
              </a>
            </div>
          )}
          <button
            className="ds-spot"
            aria-label={
              off
                ? "Restore highlighted neuron"
                : "Switch off highlighted neuron"
            }
            onClick={() => {
              point(false);
              if (step === 2) set(1);
              else advance();
            }}
          >
            <span>
              {off ? "Turn on" : step === 2 ? "Back on" : "Switch off"}
            </span>
            {playing && step > 0 && <i key={step} aria-hidden="true" />}
          </button>
        </Portrait>
      </div>
      <div className="ds-legend">
        <span>Real predictions · Illustrative light paths</span>
        {featuredLab ? (
          <a href="#training">
            Jump to training <ArrowDown size={14} />
          </a>
        ) : (
          <a href="#brain">
            Open neural atlas <ArrowRight size={14} />
          </a>
        )}
      </div>
    </section>
  );
}
