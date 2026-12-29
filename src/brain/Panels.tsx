import { useRef, useState, useMemo, type PointerEvent } from "react";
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
  score,
  type Network,
  type Unit,
} from "./network";

export function Pixels({ values }: { values: number[] }) {
  return (
    <svg className="bp-pixels" viewBox="0 0 12 12" aria-hidden>
      {values.map((v, i) => (
        <rect
          key={i}
          x={i % 12}
          y={Math.floor(i / 12)}
          width=".86"
          height=".86"
          rx=".15"
          fill="currentColor"
          opacity={0.072 + 0.928 * v}
        />
      ))}
    </svg>
  );
}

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
  const active = useRef<number | null>(null);
  const point = (e: PointerEvent<SVGSVGElement>) => {
    const b = e.currentTarget.getBoundingClientRect();
    return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height].map(
      (v) => 12 * Math.min(1, Math.max(0, v)),
    );
  };
  const values = Array.from(raster(ink));
  return (
    <>
      <div className="bp-row">
        <h2>Change input</h2>
        <button className="bp-icon" aria-label="Close input" onClick={close}>
          <X />
        </button>
      </div>
      <p>
        Draw a digit or choose a sample. The first stroke replaces a sample.
      </p>
      <div className="bp-pad">
        <Pixels values={values} />
        <svg
          aria-label="Draw a digit"
          viewBox="0 0 12 12"
          onPointerDown={(e) => {
            if (active.current !== null) return;
            active.current = e.pointerId;
            e.currentTarget.setPointerCapture(e.pointerId);
            setInk([...(examples.includes(ink) ? [] : ink), [point(e)]]);
          }}
          onPointerMove={(e) => {
            if (active.current === e.pointerId && ink.length)
              setInk([...ink.slice(0, -1), [...ink.at(-1)!, point(e)]]);
          }}
          onLostPointerCapture={() => (active.current = null)}
        >
          {ink.map((stroke, i) => (
            <polyline
              key={i}
              points={[stroke[0], ...stroke].map((a) => a.join(",")).join(" ")}
              fill="none"
              stroke="currentColor"
              strokeWidth=".32"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
        </svg>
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
        <button onClick={() => setInk([])}>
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
    </>
  );
}

const signed = (n: number) => (n > 0 ? "+" : "") + n.toFixed(3);
export function Difference({ base, signal }: { base: Signal; signal: Signal }) {
  const delta = signal.layers[3].map((v, i) => v - base.layers[3][i]);
  const k = delta.reduce(
    (best, v, i) => (Math.abs(v) > Math.abs(delta[best]) ? i : best),
    0,
  );
  return (
    <div className="bp-change" role="status">
      <span>Prediction</span>
      <div>
        <b>{base.winner}</b> {score(base.layers[3][base.winner])} <ArrowRight />{" "}
        <b>{signal.winner}</b> {score(signal.layers[3][signal.winner])}
      </div>
      <span>
        {delta[k] === 0
          ? "No output change"
          : "Largest score change · " +
            k +
            "  " +
            (delta[k] > 0 ? "+" : "") +
            delta[k].toPrecision(3)}
      </span>
    </div>
  );
}

export function Inspector({
  net,
  signal,
  base,
  unit,
  select,
  close,
  aim,
  toggle,
  restore,
}: {
  net: Network;
  signal: Signal;
  base: Signal;
  unit: Unit;
  select: (unit: Unit) => void;
  close: () => void;
  aim: () => void;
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
  const step = (by: number) =>
    select({ layer, index: (index + by + count) % count });
  const val = signal.layers[layer][index];
  return (
    <div
      className="bp-inspector bp-glass"
      role="region"
      aria-label="Unit inspector"
    >
      <div className="bp-row">
        <h2>
          <Crosshair />
          Unit inspector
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
              ? "Softmax score"
              : outgoing
                ? "Pixel intensity"
                : "Activation"}
            {muted ? " · muted" : ""}
          </small>
          <strong style={{ color: colors[layer] }}>
            {output ? score(val) : val.toFixed(4)}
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
      {hidden && (
        <button className="bp-mute" aria-pressed={muted} onClick={toggle}>
          <Power />
          {muted ? "Restore unit" : "Mute unit"}
        </button>
      )}
      {signal.disabled.length > 0 && (
        <>
          <Difference base={base} signal={signal} />
          <button className="bp-link" onClick={restore}>
            <RotateCcw />
            Restore all ({signal.disabled.length})
          </button>
        </>
      )}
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
                <td style={{ color: row.weight >= 0 ? colors[0] : colors[2] }}>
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
        Try the sample 4. Mute Hidden 2 unit 08 and watch the prediction.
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
        Each point is a pixel, hidden unit or output. Brighter units have higher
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
