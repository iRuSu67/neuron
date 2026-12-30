import { useMemo, useState, useLayoutEffect, useRef, useId } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import type { Signal } from "../../model";
import type { Network } from "../../brain/network";
import type { Model } from "../story";
import { cover, explain, mapInk, reason } from "./evidence";
import { percent } from "./compare";
import "./why.css";

type Data = { model: Model; net: Network; signal: Signal; previous: Signal };
const label = (i: number) =>
  "Row " + (Math.floor(i / 12) + 1) + ", column " + ((i % 12) + 1);

export function Why({
  children,
  ...data
}: Data & { children?: React.ReactNode }) {
  const [show, open] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useLayoutEffect(() => {
    if (!show) return;
    const el = ref.current!;
    el.showModal();
    const leave = () => el.close();
    window.addEventListener("hashchange", leave);
    return () => window.removeEventListener("hashchange", leave);
  }, [show]);
  if (data.net.large || data.signal.blank) return null;
  return (
    <>
      <button
        type="button"
        className="why-open"
        aria-haspopup="dialog"
        onClick={() => open(true)}
      >
        {children ?? "Why " + data.signal.winner + "?"}
      </button>
      {show &&
        createPortal(
          <dialog
            ref={ref}
            className="why-sheet"
            aria-labelledby={id}
            onClose={() => open(false)}
            onClick={(e) => {
              if (e.target === e.currentTarget) ref.current?.close();
            }}
          >
            <article>
              <button
                className="why-close"
                aria-label="Close explanation"
                onClick={() => ref.current?.close()}
              >
                <X size={19} />
              </button>
              <Evidence {...data} id={id} />
            </article>
          </dialog>,
          document.fullscreenElement ?? document.body,
        )}
    </>
  );
}

function Evidence({ model, net, signal, previous, id }: Data & { id: string }) {
  const e = useMemo(
    () => explain(net, signal, previous),
    [net, signal, previous],
  );
  const { winner, other } = e;
  const { effects, best } = useMemo(
    () => mapInk(net, signal, other, model.fromPixels),
    [net, signal, other, model],
  );
  const [at, choose] = useState(best);
  const [hidden, hide] = useState(false);
  const cells = signal.layers[0].flatMap((v, i) => (v > 0 ? [i] : []));
  const intensity = Math.max(...effects.map(Math.abs), 1e-9);
  const move = (i: number) => {
    choose(i);
    hide(false);
  };
  const step = (n: number) =>
    move(cells[(cells.indexOf(at) + n + cells.length) % cells.length]);
  const test = useMemo(
    () => cover(signal, at, model.fromPixels),
    [model, signal, at],
  );
  const trial = hidden ? test : signal;
  const effect = effects[at];
  const winnerScore = percent(trial.layers[3][winner]);
  const otherScore = percent(trial.layers[3][other]);
  const before = previous.winner !== winner;
  const ties = signal.layers[3][winner] === signal.layers[3][other];
  const f = (n: number) => (n > 0 ? "+" : "") + n.toFixed(2);
  const sum = e.terms.reduce((a, c) => a + c.value, 0);
  return (
    <>
      <h2 id={id}>
        Why {winner} instead of {other}?
      </h2>
      <p>
        {before ? "Before the switch, " + other + " led. " : ""}
        {reason(net, signal, previous)}{" "}
        {!ties && "The AI combines every signal before it picks a digit."}
      </p>
      <h3>Which ink mattered?</h3>
      <p>
        Cover one square and see what the AI reads. Your drawing stays intact.
      </p>
      <div className="why-experiment">
        <div className="why-map">
          <svg
            viewBox="0 0 120 120"
            aria-label={"Effect of each ink square. Selected " + label(at)}
            role="img"
            onClick={(event) => {
              const box = event.currentTarget.getBoundingClientRect();
              const x = (12 * (event.clientX - box.left)) / box.width,
                y = (12 * (event.clientY - box.top)) / box.height;
              const distance = (i: number) =>
                Math.hypot((i % 12) + 0.5 - x, Math.floor(i / 12) + 0.5 - y);
              move(cells.reduce((a, b) => (distance(b) < distance(a) ? b : a)));
            }}
          >
            {effects.map((v, i) => (
              <rect
                key={i}
                width={9.4}
                height={9.4}
                x={(i % 12) * 10 + 0.3}
                y={Math.floor(i / 12) * 10 + 0.3}
                fill={
                  !(hidden && at === i) && signal.layers[0][i]
                    ? v > 0
                      ? "var(--positive)"
                      : v < 0
                        ? "var(--negative)"
                        : "var(--soft)"
                    : "var(--edge)"
                }
                opacity={
                  signal.layers[0][i]
                    ? 0.36 + 0.64 * Math.sqrt(Math.abs(v) / intensity)
                    : 0.35
                }
              />
            ))}
            <rect
              x={(at % 12) * 10 - 0.5}
              y={Math.floor(at / 12) * 10 - 0.5}
              width={11}
              height={11}
              stroke="var(--ink)"
              fill="none"
              strokeWidth={1.7}
            />
          </svg>
          <div className="why-step">
            <button aria-label="Previous ink square" onClick={() => step(-1)}>
              <ChevronLeft />
            </button>
            <span>
              {cells.indexOf(at) + 1} / {cells.length}
            </span>
            <button aria-label="Next ink square" onClick={() => step(1)}>
              <ChevronRight />
            </button>
          </div>
        </div>
        <div className="why-read" role="status">
          <strong>
            {trial.blank ? "No ink left" : "Guess " + trial.winner}
          </strong>
          {[winner, other].map((n, i) => (
            <div key={n} className="why-score">
              <b>{n}</b>
              <span>
                <i style={{ width: trial.layers[3][n] * 100 + "%" }} />
              </span>
              <span>
                {trial.blank ? "–" : i === 0 ? winnerScore : otherScore}
              </span>
            </div>
          ))}
          <button className="why-test" onClick={() => hide(!hidden)}>
            {hidden ? "Put ink back" : "Cover square"}
          </button>
          <p>
            {label(at)}.{" "}
            {test.blank
              ? "This is the only ink."
              : !effect
                ? "No change between these two digits."
                : "This square helps " +
                  (effect > 0 ? winner : other) +
                  " more than " +
                  (effect > 0 ? other : winner) +
                  "."}
          </p>
        </div>
      </div>
      <p className="why-key">
        <span>Helps {winner}</span>
        <span>Helps {other}</span> Stronger color means a bigger effect.
      </p>
      <details>
        <summary>How we tested the squares</summary>
        <p>
          We ran the same model again with each ink square removed separately.
          The colors show which digit gained ground from that square before the
          scores became percentages. Effects can overlap. The current switches
          stay fixed.
        </p>
        <p>
          With all ink visible, the starting difference for {winner} against{" "}
          {other} is {f(e.bias)}. The last layer of neurons adds {f(sum)}. The
          total difference is {f(e.margin)}. These are raw values before
          rounding and converting to percentages.
        </p>
      </details>
    </>
  );
}

// Show the spatial evidence for a selected first-layer neuron instead of
// asking the visitor to identify a pixel by reading 144 weight rows.
export function InkSource({
  net,
  signal,
  index,
}: Pick<Data, "net" | "signal"> & { index: number }) {
  const values = signal.layers[0].map(
    (x, i) => x * net.matrices[0].weights[index * 144 + i],
  );
  const peak = values.reduce(
    (a, v, i) => (Math.abs(v) > Math.abs(values[a]) ? i : a),
    0,
  );
  const max = Math.abs(values[peak]);
  if (!max) return null;
  return (
    <div className="ink-source">
      <svg
        viewBox="0 0 120 120"
        role="img"
        aria-label={
          "Input to neuron " +
          (index + 1) +
          ". Strongest square at " +
          label(peak)
        }
      >
        {values.map((v, i) => (
          <rect
            key={i}
            x={(i % 12) * 10}
            y={Math.floor(i / 12) * 10}
            width={9}
            height={9}
            fill={
              v > 0
                ? "var(--positive)"
                : v < 0
                  ? "var(--negative)"
                  : "var(--edge)"
            }
            opacity={0.23 + (0.77 * Math.abs(v)) / max}
          />
        ))}
        <rect
          x={(peak % 12) * 10}
          y={Math.floor(peak / 12) * 10}
          width={9}
          height={9}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        />
      </svg>
      <p>
        <strong>What this neuron reads</strong>
        <br />
        Blue adds to its input. Orange subtracts. The outlined square has the
        biggest effect.
        <br />
        {label(peak)}
      </p>
    </div>
  );
}
