import { InkSource, Why } from "../discovery/understand/Why";
import type { Model } from "../discovery/story";
import { useState, useMemo, useLayoutEffect, useRef } from "react";
import {
  Pad,
  PixelGrid as Pixels,
  usePadButtons,
} from "../discovery/understand/Pad";
import {
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Power,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import { examples, raster, type Signal, type Drawing } from "../model";
import {
  colors,
  inspect,
  label,
  maskId,
  names,
  weightAt,
  score,
  type Network,
  type Unit,
} from "./network";

export { Pixels };

export function InputEditor({
  initial,
  apply,
  close,
}: {
  initial: Drawing;
  apply: (ink: Drawing) => void;
  close: () => void;
}) {
  const [ink, setInk] = useState(initial);
  const container = usePadButtons();
  const values = Array.from(raster(ink));
  return (
    <div ref={container}>
      <div className="bp-row">
        <h2>Change input</h2>
        <button className="bp-icon" aria-label="Close input" onClick={close}>
          <X />
        </button>
      </div>
      <p>
        Draw a digit or choose a sample. Draw over a sample to replace it.
        Applying a drawing restores every signal.
      </p>
      <div className="bp-pad">
        <Pixels values={values} />
        <Pad label="Draw a digit" ink={ink} draw={setInk} />
      </div>
      <div className="bp-samples">
        {examples.map((example, i) => (
          <button
            key={i}
            aria-pressed={ink === example}
            onClick={() => setInk(example)}
          >
            {i}
          </button>
        ))}
      </div>
      <div className="bp-row">
        <button disabled={!ink.length} onClick={() => setInk([])}>
          <Trash2 />
          Clear
        </button>
        <button
          className="bp-primary"
          disabled={!values.some(Boolean)}
          onClick={() => apply(ink)}
        >
          Use input <ArrowRight />
        </button>
      </div>
    </div>
  );
}

const signed = (n: number) => (n > 0 ? "+" : "") + n.toFixed(3);
function Difference({
  base,
  signal,
  changed,
}: {
  base: Signal;
  signal: Signal;
  changed: boolean;
}) {
  const k = signal.winner,
    before = base.layers[3][k],
    now = signal.layers[3][k];
  const same = signal.layers[3].every((v, i) => v === base.layers[3][i]);
  return (
    <div className="bp-change" role="status">
      <span>
        {changed ? "Last switch · Before → now" : "Same ink · All on → now"}
      </span>
      <div>
        <b>{base.winner}</b> {score(base.layers[3][base.winner])} <ArrowRight />{" "}
        <b>{signal.winner}</b> {score(now)}
      </div>
      <span>
        {same
          ? "All scores stayed the same."
          : now === before
            ? "Other scores changed."
            : score(before) === score(now)
              ? "Digit " +
                k +
                (now > before ? " rose" : " fell") +
                " by less than 0.1 percentage points."
              : "Digit " +
                k +
                (now > before ? " rose" : " fell") +
                " from " +
                score(before) +
                " to " +
                score(now) +
                "."}
      </span>
    </div>
  );
}

export function Inspector({
  net,
  signal,
  base,
  model,
  baseline,
  changed,
  unit,
  select,
  close,
  aim,
  findReason,
  toggle,
  restore,
}: {
  net: Network;
  signal: Signal;
  base: Signal;
  model: Model;
  baseline: Signal;
  changed: boolean;
  unit: Unit;
  select: (unit: Unit) => void;
  close: () => void;
  aim: () => void;
  findReason: (index: number) => void;
  toggle: () => void;
  restore: () => void;
}) {
  const { layer, index } = unit;
  const { sum, bias, products, outgoing } = useMemo(
    () => inspect(net, signal, unit),
    [net, signal, unit],
  );
  const muted = signal.disabled.includes(maskId(net, unit));
  const count = net.sizes[layer],
    hidden = layer === 1 || layer === 2,
    output = layer === 3;
  const [all, showAll] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (panel.current) {
      panel.current.scrollTop = 0;
      panel.current
        .querySelectorAll("details")
        .forEach((d) => (d.open = false));
    }
    showAll(false);
  }, [index, layer]);
  const step = (by: number) =>
    select({ layer, index: (index + by + count) % count });
  const val = signal.layers[layer][index];
  const role = output
    ? index === signal.winner
      ? "This digit has the highest score. The AI can still be wrong."
      : "This digit lost to " +
        signal.winner +
        ". Compare their scores using the arrows."
    : outgoing
      ? "This square measures ink from 0 (empty) to 1 (full)."
      : muted
        ? "This switch is off. Restore it to check your result."
        : val === 0
          ? "This neuron is already quiet. Muting it alone won’t affect this guess."
          : layer === 1
            ? "This neuron mixes pixel values. Mute it to see whether its signal changes the guess."
            : "This neuron " +
              (weightAt(net, unit, { layer: 3, index: signal.winner }) > 0
                ? "adds support for "
                : "works against ") +
              signal.winner +
              ". Mute it to test its effect.";
  return (
    <div
      ref={panel}
      className="bp-inspector bp-glass"
      role="region"
      tabIndex={-1}
      aria-label="Unit inspector"
    >
      <div className="bp-row">
        <h2>
          <Crosshair />
          <span aria-live="polite">
            {hidden
              ? "Neuron " +
                String(index + 1).padStart(2, "0") +
                (muted ? " · off" : "")
              : label(unit)}
          </span>
        </h2>
        <button
          className="bp-icon"
          aria-label="Close inspector"
          onClick={close}
        >
          <X />
        </button>
      </div>
      <div className="bp-address">
        <label style={{ color: colors[layer] }}>
          <select
            aria-label="Layer"
            value={layer}
            onChange={(e) => select({ layer: +e.target.value, index: 0 })}
          >
            {names.map((name, i) => (
              <option key={i} value={i}>
                {name}
              </option>
            ))}
          </select>
          <ChevronDown />
        </label>
        <button
          className="bp-icon"
          aria-label="Previous unit"
          onClick={() => step(-1)}
        >
          <ChevronLeft />
        </button>
        <input
          type="number"
          key={layer + "." + index}
          aria-label={output ? "Digit" : "Unit number"}
          defaultValue={output ? index : index + 1}
          min={output ? 0 : 1}
          max={output ? 9 : count}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }}
          onBlur={(e) => {
            const i = Number(e.currentTarget.value) - (output ? 0 : 1);
            if (
              e.currentTarget.value !== "" &&
              Number.isInteger(i) &&
              i >= 0 &&
              i < count
            )
              select({ layer, index: i });
            else e.currentTarget.value = String(output ? index : index + 1);
          }}
        />
        <button
          className="bp-icon"
          aria-label="Next unit"
          onClick={() => step(1)}
        >
          <ChevronRight />
        </button>
      </div>
      <div className="bp-row bp-activation">
        <div>
          <small>
            {output
              ? "Digit score"
              : outgoing
                ? "Ink in this square"
                : "Signal vs. layer peak"}
            {muted ? " · muted" : ""}
          </small>
          <strong style={{ color: colors[layer] }}>
            {output
              ? score(val)
              : Math.round(
                  (100 * val) /
                    (outgoing ? 1 : Math.max(1e-9, ...signal.layers[layer])),
                ) + "%"}
          </strong>
        </div>
        <button
          title="Center this unit"
          aria-label="Center this unit"
          onClick={aim}
        >
          <Crosshair /> Center
        </button>
      </div>
      {outgoing && (
        <div className="bp-cell">
          <Pixels values={signal.layers[0]} cell={index} />
          Row {Math.floor(index / 12) + 1}, column {(index % 12) + 1}
        </div>
      )}
      <p className="bp-role">{role}</p>
      {hidden && (
        <button className="bp-mute" aria-pressed={muted} onClick={toggle}>
          <Power />
          {muted ? "Restore neuron" : "Mute neuron"}
        </button>
      )}
      {(changed || signal.disabled.length > 0) && (
        <Difference base={base} signal={signal} changed={changed} />
      )}
      <Why
        model={model}
        net={net}
        signal={signal}
        previous={base}
        inspect={findReason}
      />
      {signal.disabled.length > 0 && (
        <>
          <button className="bp-link" onClick={restore}>
            <RotateCcw />
            Restore all ({signal.disabled.length})
          </button>
        </>
      )}
      {layer === 1 && <InkSource net={net} signal={signal} index={index} />}
      <details className="bp-math">
        <summary>Advanced · Weights &amp; inputs</summary>
        {hidden && (
          <p>
            Raw activation {val.toFixed(4)} · highest in layer{" "}
            {Math.max(...signal.layers[layer]).toFixed(4)}
          </p>
        )}
        <p>
          All neurons on · {baseline.winner} scored{" "}
          {score(baseline.layers[3][baseline.winner])}
        </p>
        <p>
          Each connection multiplies the incoming signal by a weight. The
          largest effects appear first.
        </p>
        <div className="bp-sub">
          {outgoing ? "Outgoing" : "Incoming"} connections{" "}
          <span>{products.length.toLocaleString("en-US")}</span>
        </div>
        <div className="bp-table" key={label(unit)}>
          <table>
            <thead>
              <tr>
                <th>{outgoing ? "To" : "From"}</th>
                <th>Input</th>
                <th>Weight</th>
                <th>Product</th>
              </tr>
            </thead>
            <tbody>
              {products.slice(0, all ? undefined : 4).map((row) => (
                <tr key={row.other.index}>
                  <td>
                    <button onClick={() => select(row.other)}>
                      {label(row.other)}
                    </button>
                  </td>
                  <td>{row.value.toFixed(3)}</td>
                  <td
                    style={{ color: row.weight >= 0 ? colors[0] : colors[2] }}
                  >
                    {signed(row.weight)}
                  </td>
                  <td>{signed(row.product)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <button className="bp-link" onClick={() => showAll(!all)}>
          {all ? "Show strongest only" : "Show all weights"} <ChevronDown />
        </button>
        {!outgoing && (
          <p>
            Bias <b>{signed(bias)}</b> · {output ? "Logit" : "Sum before ReLU"}{" "}
            <b>{sum.toFixed(3)}</b>
          </p>
        )}
      </details>
    </div>
  );
}

export function Guide({
  close,
  demo,
}: {
  close: () => void;
  demo: () => void;
}) {
  return (
    <>
      <div className="bp-row">
        <h2>Explore the atlas</h2>
        <button className="bp-icon" aria-label="Close controls" onClick={close}>
          <X />
        </button>
      </div>
      <p>
        Try the sample 4. Mute neuron 08 in layer 2 and watch the prediction.
        Restore it to compare.
      </p>
      <button className="bp-primary" onClick={demo}>
        Inspect the sample <ArrowRight />
      </button>
      <h3>Move through the network</h3>
      <div className="bp-keys">
        <span>Orbit or look</span>
        <b>Drag / arrows</b>
        <span>Zoom or travel</span>
        <b>Scroll / pinch / + −</b>
        <span>Fly, strafe, rise or fall</span>
        <b>W S / A D / E Q</b>
        <span>Orbit, fly, tour, follow</span>
        <b>O / F / T / G</b>
        <span>Inspect a unit</span>
        <b>Tap / I</b>
        <span>Pause or resume</span>
        <b>Space</b>
        <span>Reset view</span>
        <b>R</b>
      </div>
      <h3>What the lights mean</h3>
      <p>
        Each point is a pixel, neuron or output. Brighter neurons have higher
        activations within their layer. The amber winner has the highest softmax
        score. The brain shape and moving pulses illustrate the network. They
        don’t measure anatomy or timing.
      </p>
      <p>
        Only some connections are shown. Follow signal traces the largest
        positive input × weight at each step back from the winner, then plays
        that path forward. It stops tracing where no positive contribution
        exists. Other paths also affect the result.
      </p>
      <p>
        The digit model learned from synthetic handwriting. Large mode generates
        perturbed copies of its channels. Both compute every score locally. A
        high score can still be wrong.
      </p>
    </>
  );
}
