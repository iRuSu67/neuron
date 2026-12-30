import { usePlayback } from "./usePlayback";
import { Microscope } from "../Microscope";
import licenses from "../../THIRD_PARTY.txt?raw";
import { useEffect, useMemo, useRef, useState } from "react";

import {
  Activity,
  ArrowRight,
  ArrowDown,
  ArrowLeft,
  Box,
  Undo2,
  CircleHelp,
  Pause,
  Play,
  RotateCcw,
  Power,
  Shuffle,
  Trash2,
  X,
  MoveHorizontal,
} from "lucide-react";
import { examples, type Drawing } from "../model";
import { Network } from "../Network";
import { Strokes } from "./Opening";
import type { AtlasInput } from "../brain/Brain";
import type { Model } from "./story";
export function Digits({
  startBlank,
  model,
  sendToAtlas,
  active,
  help,
}: {
  startBlank: boolean;
  model: Model;
  active: boolean;
  sendToAtlas: (input: AtlasInput) => void;
  help: React.RefObject<HTMLDialogElement | null>;
}) {
  const [ink, setInk] = useState<Drawing>(() =>
    startBlank ? [] : examples[7],
  );
  const [sample, setSample] = useState(7);
  useEffect(() => {
    if (!startBlank || !active) return;
    // Returning from the intro may replace a bundled sample, never the visitor's own ink.
    setInk((old) => (examples.includes(old) ? [] : old));
  }, [active, startBlank]);
  const [muted, mute] = useState<number[]>([]);
  const [bar, inspectBar] = useState<number | null>(null);
  const [selected, select] = useState(32);
  const [yaw, rotate] = useState(0);
  const [playing, play] = usePlayback();

  const pathHeading = useRef<HTMLHeadingElement>(null);
  const activePointer = useRef<number | null>(null);
  const shortcut = useRef<HTMLButtonElement>(null);
  function showPath() {
    const heading = pathHeading.current;
    if (!heading?.getClientRects().length) return;
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ block: "start" });
  }
  useEffect(() => {
    const button = shortcut.current!;
    const controller = new AbortController();
    const { signal } = controller;
    let start: Touch | null = null;
    const isTap = (point: Touch | undefined) =>
      start &&
      point &&
      start.identifier === point.identifier &&
      Math.hypot(
        point.clientX - start.clientX,
        point.clientY - start.clientY,
      ) <= 10;
    button.addEventListener(
      "touchstart",
      (e) => {
        start = e.touches.length === 1 ? e.touches[0] : null;
      },
      { passive: true, signal },
    );
    button.addEventListener(
      "touchmove",
      (e) => {
        if (e.touches.length !== 1 || !isTap(e.touches[0])) start = null;
      },
      { passive: true, signal },
    );
    button.addEventListener(
      "touchcancel",
      () => {
        start = null;
      },
      { passive: true, signal },
    );
    // A tap just after drawing can yield either a late click or no click.
    // Consume only a completed tap before scrolling moves the target.
    button.addEventListener(
      "touchend",
      (e) => {
        const activate = e.touches.length === 0 && isTap(e.changedTouches[0]);
        start = null;
        if (activate && e.cancelable) {
          e.preventDefault();
          showPath();
        }
      },
      { passive: false, signal },
    );
    return () => controller.abort();
  }, []);
  const signal = useMemo(() => model(ink, muted), [model, ink, muted]);
  const full = useMemo(() => model(ink, []), [ink, model]);
  const { winner, layers, blank } = signal;
  const off = muted.includes(selected);
  const layer = selected < 32 ? 1 : 2,
    index = selected < 32 ? selected : selected - 32;
  const pct = (v: number) =>
    v >= 0.9995
      ? "over 99.9%"
      : v > 0 && v < 0.0005
        ? "under 0.1%"
        : (v * 100).toFixed(1) + "%";
  const point = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return [
      ((e.clientX - r.left) * 12) / r.width,
      ((e.clientY - r.top) * 12) / r.height,
    ].map((n) => Math.min(12, Math.max(0, n)));
  };
  const paired = muted.includes(32) && muted.includes(47);
  const togglePair = () => {
    const others = muted.filter((n) => n !== 32 && n !== 47);
    mute(paired ? others : [...others, 32, 47]);
    select(47);
  };
  const demo = () => {
    setSample(7);
    setInk(examples[7]);
    select(47);
    mute([32, 47]);
    help.current?.close();
    window.scrollTo(0, 0);
  };
  const reset = () => {
    mute([]);
    select(32);
    rotate(0);
    inspectBar(null);
    setSample(7);
    setInk(examples[7]);
  };
  const next = () => {
    choose((sample + 3) % 10);
  };
  const toggle = () =>
    mute(off ? muted.filter((n) => n !== selected) : [...muted, selected]);
  useEffect(() => {
    if (!ink.length) activePointer.current = null;
  }, [ink]);

  const changed = winner !== full.winner;
  const named = ink === examples[sample];
  const original = full.layers[3][full.winner];
  const now = layers[3][full.winner];
  const comparison = blank
    ? "Draw a number to see a guess."
    : changed
      ? `The AI’s guess changed from ${full.winner} to ${winner}. The score for ${full.winner} went from ${pct(original)} to ${pct(now)}.`
      : `Still ${winner}. ${pct(original) === pct(now) ? "The top score looks the same at this precision." : `Its score moved from ${pct(original)} to ${pct(now)}.`} Other neurons can support the same guess.`;
  const choose = (i: number) => {
    setSample(i);
    setInk(examples[i]);
  };
  return (
    <>
      <main className="wrap digitsLab dg">
        <div className="dg-title">
          <div>
            <div className="ds-kicker">Digit lab</div>
            <h1>
              Can you <em>fool it?</em>
            </h1>
          </div>
          <div className="dg-links">
            <button ref={shortcut} className="text" onClick={showPath}>
              See signal path <ArrowDown size={16} />
            </button>
            <button aria-label="Reset experiment" onClick={reset}>
              <RotateCcw size={15} /> Reset experiment
            </button>
          </div>
        </div>
        <div className="dg-bench">
          <div className="dg-ink">
            <div className="dg-label">
              <h2>Draw here</h2>
              <div>
                {!named && !blank && (
                  <button
                    className="text"
                    onClick={() => setInk(ink.slice(0, -1))}
                    aria-label="Undo stroke"
                    title="Undo stroke"
                  >
                    <Undo2 size={16} />
                  </button>
                )}
                <button className="text" onClick={() => setInk([])}>
                  <Trash2 size={15} />
                  Clear
                </button>
              </div>
            </div>
            <div className="pad">
              <svg
                viewBox="0 0 12 12"
                aria-label="Handwriting input"
                role="img"
                onPointerDown={(e) => {
                  if (activePointer.current !== null) return;
                  activePointer.current = e.pointerId;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  const p = point(e);
                  setInk((old) => [
                    ...(old === examples[sample] ? [] : old),
                    [p],
                  ]);
                }}
                onPointerMove={(e) => {
                  if (activePointer.current !== e.pointerId) return;
                  const p = point(e);
                  setInk((old) =>
                    old.length
                      ? [...old.slice(0, -1), [...old.at(-1)!, p]]
                      : old,
                  );
                }}
                onLostPointerCapture={() => (activePointer.current = null)}
              >
                <Strokes ink={ink} />
              </svg>
              {blank && <span>Draw 0–9</span>}
            </div>
            <button className="example" onClick={next}>
              <Shuffle size={16} /> Try another sample
            </button>
          </div>
          <div className="dg-guess">
            <div className="dg-label">
              <h2>AI’s guess</h2>
              <button
                className="text"
                aria-label="About model scores"
                title="About model scores"
                onClick={() => help.current!.showModal()}
              >
                <CircleHelp size={18} />
              </button>
            </div>
            <div className="score" aria-live="polite">
              <b key={winner}>{blank ? "–" : winner}</b>
              <div>
                <strong>
                  {blank ? "—" : pct(layers[3][winner]).replace("over ", ">")}
                </strong>
                <small>Model score</small>
              </div>
            </div>
            <div
              className="dg-bars"
              role="group"
              aria-label="Score for each digit. Use left and right arrows to compare."
            >
              {layers[3].map((v, i) => (
                <button
                  key={i}
                  type="button"
                  disabled={blank}
                  title={i + " · " + pct(v)}
                  aria-label={"Digit " + i + " scores " + pct(v)}
                  aria-pressed={bar === i}
                  tabIndex={i === (bar ?? winner) ? 0 : -1}
                  onKeyDown={(e) => {
                    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
                    e.preventDefault();
                    const next = (i + (e.key === "ArrowLeft" ? 9 : 1)) % 10;
                    inspectBar(next);
                    e.currentTarget.parentElement
                      ?.querySelectorAll("button")
                      [next].focus();
                  }}
                  className={i === winner ? "best" : ""}
                  onClick={() => inspectBar(bar === i ? null : i)}
                >
                  <span>
                    <i style={{ height: v * 100 + "%" }} />
                    {muted.length > 0 && (
                      <em style={{ bottom: full.layers[3][i] * 100 + "%" }} />
                    )}
                  </span>
                  {i}
                </button>
              ))}
            </div>
            <p aria-live="polite">
              {blank ? (
                "Waiting for ink."
              ) : bar !== null ? (
                <>
                  Digit {bar} ·{" "}
                  {muted.length > 0 && (
                    <>Originally {pct(full.layers[3][bar])}, now </>
                  )}
                  {pct(layers[3][bar])}.
                </>
              ) : muted.length > 0 ? (
                "A line marks the old score. Tap a bar to compare."
              ) : (
                "The tallest bar wins. Even a high score can be wrong."
              )}
            </p>
          </div>
          <div className="dg-story">
            <svg
              className="dg-pair"
              viewBox="0 0 242 66"
              aria-hidden="true"
              fill="none"
            >
              {[0, 1].map((i) => (
                <g
                  key={i}
                  stroke={
                    muted.includes(i === 0 ? 32 : 47) ? "#ff975d" : "#72e7ff"
                  }
                >
                  {[3, 15, 27, 39, 51, 63].map((y) => (
                    <path
                      key={y}
                      d={`M${i ? 240 : 2} ${y} C${i ? 206 : 36} ${y} ${i ? 215 : 27} 33 ${i ? 173 : 69} 33`}
                      opacity=".76"
                    />
                  ))}
                  <circle cx={i ? 153 : 89} cy="33" r="20" />
                  <text
                    x={i ? 153 : 89}
                    y="38"
                    textAnchor="middle"
                    fill="white"
                    stroke="none"
                    fontSize="14"
                    fontFamily="Mono"
                  >
                    {muted.includes(i === 0 ? 32 : 47) ? "×" : i ? "16" : "01"}
                  </text>
                </g>
              ))}
            </svg>
            <div role="status">
              <h2>
                {blank
                  ? "Try a digit."
                  : muted.length
                    ? changed
                      ? "You flipped it!"
                      : "Same guess."
                    : named && sample === 7
                      ? "Same ink. New guess?"
                      : "What if two signals disappear?"}
              </h2>
              <p>
                {muted.length
                  ? comparison
                  : blank
                    ? "Draw a large digit or pick a sample. This tiny AI learned from synthetic handwriting."
                    : named && sample === 7
                      ? "Two neurons help this AI read the 7. Mute them to block their signals. Which number will take the lead?"
                      : "Switch off the same two neurons. Do they matter for this drawing? Try the sample 7 to compare."}
              </p>
            </div>
            {blank && !paired ? (
              <button
                className="ds-primary"
                onClick={() => {
                  mute([]);
                  choose(7);
                }}
              >
                Try the sample 7
              </button>
            ) : (
              <button className="ds-primary" onClick={togglePair}>
                <Power size={18} />
                {paired ? "Restore pair" : "Mute two neurons"}
              </button>
            )}
            <div className="dg-note">
              {muted.length > 0 ? (
                <>
                  <span>{muted.length} off</span>
                  {!(muted.length === 2 && paired) && (
                    <button onClick={() => mute([])}>Restore all</button>
                  )}
                </>
              ) : (
                <span>
                  {blank
                    ? "Use your finger or mouse."
                    : named
                      ? "Try drawing over the sample."
                      : "Draw another stroke or try a sample."}
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="dg-samples">
          <span>Pick a sample</span>
          <div>
            {examples.map((_, i) => (
              <button
                key={i}
                aria-label={"Sample " + i}
                aria-pressed={named && sample === i}
                onClick={() => choose(i)}
              >
                {i}
              </button>
            ))}
          </div>
          <span>Drawings stay in this tab.</span>
        </div>
        <div className="dg-next">
          <div className="ds-kicker">Go deeper</div>
          <h2 ref={pathHeading} tabIndex={-1}>
            Where did that guess come from?
          </h2>
          <p>
            Your ink becomes 144 pixels. Two layers of neurons combine their
            signals. Brighter lights are more active within each layer. Pick one
            and disable it to see its effect.
          </p>
        </div>
        <section className="visual">
          <div className="top">
            <h2>
              <Activity />
              Signal path
            </h2>
            <span className="live">
              <i />
              {blank ? "Idle" : "Live"}
            </span>
            <div className="actions">
              <button
                aria-label="Rotate network left"
                title="Rotate left"
                disabled={yaw <= -0.55}
                onClick={() => rotate(Math.max(-0.55, yaw - 0.2))}
              >
                <ArrowLeft />
              </button>
              <button
                aria-label="Rotate network right"
                title="Rotate right"
                disabled={yaw >= 0.45}
                onClick={() => rotate(Math.min(0.45, yaw + 0.2))}
              >
                <ArrowRight />
              </button>
              <button
                title={
                  playing ? "Pause signal animation" : "Play signal animation"
                }
                aria-label={playing ? "Pause animation" : "Play animation"}
                onClick={() => play(!playing)}
              >
                {playing ? <Pause /> : <Play />}
              </button>
              <button
                title="Reset rotation"
                aria-label="Reset rotation"
                onClick={() => rotate(0)}
              >
                <Box />
              </button>
            </div>
          </div>
          <div className="display">
            <Network
              signal={signal}
              selected={selected}
              select={select}
              playing={playing && active}
              yaw={yaw}
              rotate={rotate}
            />
            <div className="labels">
              {["Input", "Hidden 1", "Hidden 2", "Output"].map((name, i) => (
                <div key={name}>
                  <b>{name}</b>
                  <small>
                    {layers[i].length}{" "}
                    {i === 0 ? "pixels" : i === 3 ? "classes" : "units"}
                  </small>
                </div>
              ))}
            </div>
            <div className="hint">
              <MoveHorizontal size={16} /> Drag to rotate <span>·</span> Tap a
              light in the middle
            </div>
          </div>
          <div className="inspector">
            <div className="arrows">
              <button
                aria-label="Previous neuron"
                onClick={() => select((selected + 47) % 48)}
              >
                <ArrowLeft />
              </button>
              <button
                aria-label="Next neuron"
                onClick={() => select((selected + 1) % 48)}
              >
                <ArrowRight />
              </button>
            </div>
            <div>
              <small>Hidden {layer}</small>
              <strong>Neuron {String(index + 1).padStart(2, "0")}</strong>
            </div>
            <div className="metric">
              <small>Activation</small>
              <strong>{layers[layer][index].toFixed(3)}</strong>
            </div>
            <div className="dg-current" role="status">
              <small>AI’s guess</small>
              <strong>
                {blank
                  ? "–"
                  : muted.length
                    ? full.winner + " → " + winner
                    : winner}
              </strong>
            </div>
            <button className={off ? "on switch" : "switch"} onClick={toggle}>
              <Power size={15} />
              {off ? "Enable" : "Disable"}
            </button>
          </div>
          <div className="dg-caption">
            {off
              ? "This neuron is silent. Enable it to restore its signal."
              : blank
                ? "Draw above to send a signal."
                : layers[layer][index] === 0
                  ? "This neuron is already quiet. Disabling it alone will have no effect."
                  : "Activation measures how strong this neuron’s outgoing signal is."}
            {muted.length === 2 && paired && (
              <button className="text" onClick={() => mute([])}>
                Restore all
              </button>
            )}
          </div>
          <Microscope weight={model.weight} signal={signal} id={selected} />
        </section>

        <div className="dg-notes">
          <span>Sampled connections · Motion illustrates direction</span>
          {!blank && (
            <a
              href="#brain"
              onClick={() => sendToAtlas({ ink, disabled: muted })}
            >
              Trace this drawing in Atlas <ArrowRight size={16} />
            </a>
          )}
        </div>
      </main>
      {active && (
        <dialog ref={help} aria-labelledby="title">
          <button
            aria-label="Close guide"
            onClick={() => help.current?.close()}
          >
            <X size={19} />
          </button>
          <div className="eyebrow">FIELD GUIDE</div>
          <h2 id="title">Inside the network</h2>
          <h3>Draw a large, centered digit</h3>
          <p>
            Your strokes become a 12 × 12 grid. The first stroke replaces the
            sample. Clear the pad to start a new digit.
          </p>
          <h3>Follow the light</h3>
          <p>
            Two hidden layers combine the pixels using learned weights and a
            ReLU function that sets negative values to zero. Brighter units have
            larger activations within their layer. The view shows a subset of
            connections. Moving dots illustrate signal direction, not
            computation speed.
          </p>
          <h3>Change the prediction</h3>
          <p>
            Choose a bright hidden neuron, disable it, then try another. Each
            change sets that activation to zero and reruns the model. Restore
            all brings back the original network.
          </p>
          <p className="challenge">
            Try the sample 7 with units 01 and 16 in Hidden 2 switched off.
            Watch which digit takes the lead, then restore both units.
          </p>
          <button className="example" onClick={demo}>
            Run the two-neuron experiment <ArrowRight size={16} />
          </button>
          <h3>Read the scores</h3>
          <p>
            The ten softmax scores add up to 100%. A high score can still be
            wrong. This tiny model learned from 12,000 variations of synthetic
            strokes. Unfamiliar handwriting can fool it. Drawings stay in this
            tab.
          </p>
          <details>
            <summary>Software and font licenses</summary>
            <pre>{licenses}</pre>
          </details>
        </dialog>
      )}
    </>
  );
}
