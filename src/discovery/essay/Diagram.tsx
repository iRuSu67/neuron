import {
  memo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
} from "react";
import { examples } from "../../model";
import {
  address,
  id,
  leaders,
  score,
  signed,
  trace,
  type Study,
} from "./measures";
import type { Outcome } from "../xray/decision";

const indices = Array.from({ length: 12 }, (_, i) => i);
const col = (i: number) => i % 12;
const row = (i: number) => Math.floor(i / 12);
const blue = "var(--es-blue)",
  dark = "var(--ink)",
  hot = "var(--es-hot)",
  paper = "var(--es-paper)";

function pick(
  e: MouseEvent<HTMLElement | SVGRectElement>,
  inspect: (n: number) => void,
) {
  const box = e.currentTarget.getBoundingClientRect();
  const at = (t: number) => Math.max(0, Math.min(11, Math.floor(12 * t)));
  inspect(
    at((e.clientX - box.left) / box.width) +
      12 * at((e.clientY - box.top) / box.height),
  );
}

// Ink illustration only. Round the turns of the actual sample path like
// a felt tip, keeping the centreline points in the same 12 × 12 space.
// The network always gets raster(examples[9]), including the soft edges.
const Mark = memo(function Mark() {
  const nib = examples[9][0].map(([x, y]) => [x * 30, y * 30]);
  const d = nib
    .map(([x, y], i) => {
      if (!i) return "M" + x + " " + y;
      const [a, b] = nib[i - 1],
        [p, q] = nib[Math.max(i - 2, 0)],
        [r, s] = nib[Math.min(i + 1, nib.length - 1)];
      const bend = i === 7 ? 0.04 : 0.14;
      return ` C${a + (x - p) * (i === 8 ? 0.05 : 0.14)} ${b + (y - q) * 0.14} ${x - (r - a) * bend} ${y - (s - b) * bend} ${x} ${y}`;
    })
    .join("");
  return (
    <svg viewBox="0 0 360 360" aria-hidden="true">
      <rect width="360" height="360" fill="var(--es-sheet)" />
      <path
        d="M0 90H360M0 180H360M0 270H360"
        stroke={blue}
        strokeOpacity=".16"
        strokeWidth="1.2"
      />
      <g stroke={dark} fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d={d} strokeWidth="30" />
        <path
          d="M270 119 C251 62 233 37 196 30 C130 13 68 69 61 127 C54 192 168 226 222 167 C244 150 254 136 266 123"
          strokeWidth="34"
        />
        <path
          d="M91 62 Q50 110 61 146 Q72 178 111 186 M267 128 Q259 199 241 244 Q221 281 191 317"
          strokeWidth="36"
        />
        <path
          d="M39 147 C33 94 90 19 163 10 M44 113 Q52 67 105 36 M174 10 Q241 10 266 53 M52 172 Q93 225 184 215 M124 214 Q220 227 264 147 M253 268 Q238 297 188 348 M163 329 L202 269"
          strokeWidth="2.1"
          opacity=".91"
        />
        <path
          d="M64 87 Q41 116 52 158 M83 183 Q128 211 184 204 M52 130 Q55 80 118 43 M183 331 Q222 285 244 245"
          stroke="var(--es-sheet)"
          strokeWidth="1.4"
          opacity=".35"
        />
      </g>
    </svg>
  );
});
const Pixels = memo(function Pixels({ values }: { values: readonly number[] }) {
  return (
    <>
      {values.map((v, i) =>
        v > 0 ? (
          <rect
            key={i}
            x={col(i) * 30 + 1}
            y={row(i) * 30 + 1}
            width="28"
            height="28"
            fill={blue}
            opacity={v}
          />
        ) : null,
      )}
    </>
  );
});
function Cursor({ pixel }: { pixel: number }) {
  return (
    <g
      fill="none"
      transform={`translate(${col(pixel) * 30},${row(pixel) * 30})`}
    >
      <rect
        x="0"
        y="0"
        width="30"
        height="30"
        stroke="var(--es-sheet)"
        strokeWidth="11"
      />
      <rect
        x="-1"
        y="-1"
        width="32"
        height="32"
        stroke={dark}
        strokeWidth="5"
      />
    </g>
  );
}

// A native range commits on touch-down in some browsers, before pan-y
// gets a chance to cancel it. Wait for an actual tap or horizontal intent.
// The browser owns vertical scroll and pinch zoom, and the native control
// still handles keyboard and assistive technologies.
export function CompareRange({
  signal,
  cover,
  value,
  change,
  preview,
}: {
  signal?: string;
  cover?: boolean;
  value: number;
  change: (n: number) => void;
  preview?: (n: number | null) => void;
}) {
  const max = signal || cover ? 100 : 2;
  const gesture = useRef<{
    x: number;
    y: number;
    left: number;
    width: number;
    horizontal: boolean;
    start: number;
    id: number;
  } | null>(null);
  const position = (x: number) => {
    const g = gesture.current!;
    if (signal || cover || !g.horizontal)
      return Math.round(max * Math.min(1, Math.max(0, (x - g.left) / g.width)));
    // Drag the actual grid, not an imaginary full-width slider track.
    return Math.min(
      max,
      Math.max(0, g.start + Math.round(((x - g.x) * 12) / g.width)),
    );
  };
  return (
    <input
      id={signal ? "es-strength" : undefined}
      aria-describedby={signal ? "es-help" : undefined}
      className={signal ? undefined : cover ? "es-wipe" : "es-slide"}
      type="range"
      min="0"
      max={max}
      value={value}
      aria-label={
        signal
          ? undefined
          : cover
            ? "Compare handwriting with network input"
            : "Slide the 9 right"
      }
      aria-valuetext={
        signal ??
        (cover
          ? value + " percent handwriting, " + (100 - value) + " percent pixels"
          : value + " squares right")
      }
      onChange={(e) => {
        if (!gesture.current) change(e.target.valueAsNumber);
      }}
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return;
        e.preventDefault();
        if (e.pointerType !== "touch")
          e.currentTarget.focus({ preventScroll: true });
        const { left, width } = e.currentTarget.getBoundingClientRect();
        e.currentTarget.setPointerCapture(e.pointerId);
        gesture.current = {
          x: e.clientX,
          y: e.clientY,
          // Keep the 24px thumb centered on the graph endpoints.
          left: signal ? left + 12 : left,
          width: signal ? Math.max(1, width - 24) : width,
          horizontal: false,
          start: value,
          id: e.pointerId,
        };
      }}
      onPointerMove={(e) => {
        const g = gesture.current;
        if (!g || g.id !== e.pointerId) return;
        const dx = Math.abs(e.clientX - g.x);
        if (dx > Math.max(4, Math.abs(e.clientY - g.y))) g.horizontal = true;
        if (g.horizontal) {
          const n = position(e.clientX);
          if (preview) preview(n);
          else change(n);
        }
      }}
      onPointerUp={(e) => {
        const g = gesture.current;
        if (!g || g.id !== e.pointerId) return;
        if (g.horizontal || Math.abs(e.clientY - g.y) < 10) {
          const n = position(e.clientX);
          if (!cover || value !== n) change(n);
        }
        preview?.(null);
        gesture.current = null;
      }}
      onPointerCancel={(e) => {
        const g = gesture.current;
        if (g?.id !== e.pointerId) return;
        if (preview) preview(null);
        else if (g.horizontal) change(g.start);
        gesture.current = null;
      }}
    />
  );
}

const Sheet = memo(function Sheet({
  study,
  pixel,
  pose,
  offset,
  inspect,
  move,
  preview,
}: {
  study: Study;
  pixel: number;
  pose: number;
  offset: number;
  inspect: (i: number) => void;
  move: (n: number) => void;
  preview: (n: number | null) => void;
}) {
  const [slice, setSlice] = useState(50);
  return (
    <div className="es-plate" data-cell={pixel}>
      <svg viewBox="0 0 360 360" aria-hidden="true">
        <rect width="360" height="360" fill="var(--es-grid)" />
        <path
          d={indices
            .map((i) => "M0 " + i * 30 + "h360 M" + i * 30 + " 0v360")
            .join(" ")}
          stroke={blue}
          strokeWidth="1.1"
          opacity=".22"
        />
        {offset > 0 && (
          <path
            className="es-throw"
            key={offset}
            stroke={hot}
            strokeWidth="3"
            fill="none"
            d={`M8 324h${30 * offset}l-9 -9m9 9l-9 9`}
          />
        )}
        <g
          className="es-shift"
          data-offset={offset}
          transform={`translate(${30 * offset} 0)`}
        >
          <Pixels values={study.inputs} />
        </g>
        <g data-art="point">
          <Cursor pixel={pixel} />
        </g>
      </svg>
      <div
        className="es-ink"
        style={{ "--split": slice + "%" } as CSSProperties}
      >
        <Mark />
        <div className="es-divider" aria-hidden="true">
          <span>
            <svg viewBox="0 0 42 23">
              <path
                d="M13 4l-8 7.5L13 19m16-15 8 7.5-8 7.5"
                stroke="currentColor"
                strokeLinecap="round"
                strokeWidth="2.4"
                fill="none"
              />
            </svg>
          </span>
        </div>
      </div>
      <svg viewBox="0 0 360 360" aria-hidden="true">
        <rect
          width="360"
          height="360"
          fill="none"
          stroke={dark}
          strokeOpacity=".44"
        />
        <path
          stroke={dark}
          d="M-7 0H8M0 -7V8 M352 0H367M360 -7V8 M-7 360H8M0 352V367 M352 360H367M360 352V367"
          strokeWidth="1.8"
        />
        <path
          d={indices
            .slice(1)
            .map((i) => "M" + i * 30 + " 0v-5M" + i * 30 + " 360v5")
            .join(" ")}
          stroke={dark}
          strokeWidth="1.25"
        />
      </svg>
      {pose === 0 && <CompareRange cover value={slice} change={setSlice} />}
      {(pose === 1 || pose === 2) && (
        <div
          className="es-pick"
          aria-hidden="true"
          onClick={(e) => pick(e, inspect)}
        />
      )}
      {pose === 4 && (
        <CompareRange value={offset} change={move} preview={preview} />
      )}
    </div>
  );
});

const Stencil = memo(function Stencil({ study }: { study: Study }) {
  const peak = Math.max(...study.weights.map(Math.abs));
  return (
    <>
      {study.weights.map((v, i) => {
        const x = col(i) * 30,
          y = row(i) * 30,
          s = v > 0 ? blue : dark;
        return (
          <g key={i}>
            <rect
              x={x + 1}
              y={y + 1}
              width="28"
              height="28"
              fill={s}
              opacity={0.045 + (0.955 * Math.abs(v)) / peak}
            />
            <path
              d={`M${x + 7} ${y + 15}h16` + (v > 0 ? "m-8 -8v16" : "")}
              stroke={Math.abs(v) / peak > 0.55 ? paper : s}
              strokeWidth="3"
            />
          </g>
        );
      })}
    </>
  );
});
const CloseUp = memo(function CloseUp({
  study,
  pixel,
  inspect,
}: {
  study: Study;
  pixel: number;
  inspect: (n: number) => void;
}) {
  const { value, weight, term } = trace(study, pixel);
  const x = 30 + (332 * (col(pixel) + 1)) / 12,
    y = 48 + (332 * (row(pixel) + 0.5)) / 12;
  const line = `M${x + 3} ${y}H386L435 159`;
  return (
    <>
      <g data-art="0" className="es-notes">
        <text x="53" y="110" transform="rotate(-9 53 110)">
          Ink
        </text>
        <text x="542" y="110" transform="rotate(7 542 110)" fill={blue}>
          Pixels
        </text>
        <path
          d="M41 130 Q40 170 100 180 l-16 -15 M100 180l-21 5 M556 130 Q563 171 499 180 l17 -16 M499 180l23 5"
          stroke={blue}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2.8"
        />
        <text className="es-hint" x="300" y="430">
          Slide the line to compare
        </text>
      </g>
      <g data-art="count">
        <text x="300" y="427" className="es-hint" fill={blue}>
          12 × 12 = 144
        </text>
      </g>
      <g data-art="1">
        <path
          className="es-thread"
          d={line}
          stroke={paper}
          strokeWidth="6"
          fill="none"
        />
        <path
          className="es-thread"
          d={line}
          stroke={dark}
          strokeWidth="2.2"
          fill="none"
        />
        <rect
          x="435"
          y="100"
          width="118"
          height="118"
          fill="var(--es-grid)"
          stroke={dark}
          strokeWidth="2"
        />
        <rect
          x="436"
          y="101"
          width="116"
          height="116"
          fill={blue}
          opacity={value}
        />
        <text x="494" y="277" fill={blue} className="es-val">
          {value.toFixed(2)}
        </text>
        <text x="494" y="318">
          {value === 0 ? "Blank" : value === 1 ? "Solid" : "Edge"}
        </text>
        <text className="es-hint" x="300" y="427">
          Tap a square to read its ink
        </text>
      </g>
      <g data-art="2">
        <text x="140" y="31">
          Ink
        </text>
        <text x="460" y="31">
          Weights
        </text>
      </g>
      <g className="es-stencil" data-art="stencil">
        <g transform="scale(0.67777778)">
          <Stencil study={study} />
          <Cursor pixel={pixel} />
          <rect
            className="es-pick-weight"
            width="360"
            height="360"
            fill="transparent"
            onClick={(e) => pick(e, inspect)}
          />
        </g>
      </g>
      <g data-art="2">
        <text x="300" y="193" className="es-val">
          ×
        </text>
        <g className="es-equation">
          <text x="90" y="372" fill={blue}>
            {value.toFixed(2)}
          </text>
          <text x="197" y="372">
            ×
          </text>
          <text x="295" y="372">
            {signed(weight)}
          </text>
          <text x="399" y="372">
            ≈
          </text>
          <text x="500" y="372" fill={blue}>
            {signed(term)}
          </text>
        </g>
        <text x="90" y="417">
          Ink
        </text>
        <text x="295" y="417">
          Weight
        </text>
        <text x="500" y="417">
          One part
        </text>
      </g>
      <g data-art="bridge">
        <text x="300" y="32">
          144 parts + starting value
        </text>
        <path
          d="M372 178H398l-10 -10m10 10l-10 10"
          stroke={dark}
          strokeWidth="2.3"
          fill="none"
        />
        <text x="485" y="147">
          Neuron {id(study.neuron)}
        </text>
        <text x="485" y="224" className="es-val" fill={blue}>
          {study.c.a.layers[1][study.neuron].toFixed(2)}
        </text>
        <text x="485" y="274">
          to layer 2
        </text>
        <text x="300" y="398" className="es-hint">
          One of 32 neurons in layer 1
        </text>
      </g>
    </>
  );
});

type Probe = { node: number | null; probe: (index: number) => void };
const Whole = memo(function Whole({
  study,
  node,
  probe,
}: { study: Study } & Probe) {
  const { c, key, neuron } = study;
  return (
    <g data-art="3">
      <text x="89" y="56">
        144 inputs
      </text>
      <text x="257" y="56">
        32
      </text>
      <text x="386" y="56">
        16
      </text>
      <path
        d="M179 177h24l-8 -8m8 8l-8 8 M309 177h24l-8 -8m8 8l-8 8 M443 177h24l-8 -8m8 8l-8 8"
        fill="none"
        stroke={dark}
        strokeWidth="2.6"
      />
      {[1, 2].map((l) => {
        const levels = c.a.layers[l],
          index = l === 1 ? neuron : key;
        const x = l === 1 ? 257 : 386,
          gap = l === 1 ? 24 : 27;
        return (
          <g key={l}>
            {levels.map((v, i) => {
              const radius = l === 1 ? 8 : 10;
              const position = l === 1 ? i : 32 + i;
              return (
                <g
                  key={i}
                  className="es-node"
                  onClick={() => probe(position)}
                  data-neuron={index === i && l === 1 ? "" : undefined}
                  transform={`translate(${x + ((i % 4) - 1.5) * gap},${177 + (Math.floor(i / 4) - levels.length / 8 + 0.5) * gap})`}
                >
                  <rect
                    x={-gap / 2}
                    y={-gap / 2}
                    width={gap}
                    height={gap}
                    fill="transparent"
                  />
                  <circle
                    r={radius}
                    fill="none"
                    stroke={blue}
                    strokeWidth="1.6"
                    opacity=".45"
                  />
                  <circle r={radius * Math.sqrt(v / c.scale[l])} fill={blue} />
                  {(node === null ? index === i : node === position) && (
                    <circle
                      r={radius + 3}
                      fill="none"
                      stroke={dark}
                      strokeWidth="3"
                    />
                  )}
                </g>
              );
            })}
            <text x={x} y="302" fill={blue}>
              {node === null
                ? levels[index].toFixed(2)
                : (node < 32 ? 1 : 2) === l
                  ? levels[node % 32].toFixed(2)
                  : ""}
            </text>
          </g>
        );
      })}
      <text x="90" y="302">
        Signals
      </text>
      {c.a.layers[3].map((v, i) => (
        <g key={i} transform={`translate(${40 + 58 * i} 387)`}>
          <path d="M-21 0h42" stroke="var(--es-rule)" strokeWidth="3" />
          <rect x="-19" y={-59 * v} width="38" height={59 * v} fill={blue} />
          <text y="37" fill={c.a.winner === i ? blue : dark}>
            {i}
          </text>
        </g>
      ))}
    </g>
  );
});

function Readout({
  study,
  pose,
  shown,
  outcome,
  offset,
}: {
  study: Study;
  pose: number;
  shown: boolean;
  outcome: Outcome;
  offset: number;
}) {
  const { c, key, high } = study;
  const { scores, levels, winner, edited } = outcome;
  const winners = leaders(scores);
  const whole = pose === 3;
  const x = whole ? 534 : 461,
    y = whole ? 178 : 149;
  const changed = winner !== c.a.winner;
  return (
    <>
      {pose >= 3 && (
        <g transform={`translate(${x} ${y})`}>
          <text y={whole ? -122 : -103}>
            {edited ? "Edited guess" : "AI guess"}
          </text>
          <text
            y="55"
            className="es-numeral"
            fill={changed ? hot : blue}
            key={winner}
            style={winners.length > 1 ? { fontSize: 64 } : undefined}
          >
            {winners.length > 1 ? "Tie" : winner}
          </text>
          <text y={whole ? 124 : 113} className="es-rate">
            {score(scores[winner])}
          </text>
        </g>
      )}
      {pose >= 4 && (
        <>
          <path
            d="M302 164h40l-13 -13m13 13l-13 13"
            fill="none"
            stroke={dark}
            strokeWidth="3"
          />
          {shown ? (
            <g>
              <text x="152" y="338" className="es-hint">
                {offset === 0
                  ? "Original"
                  : offset + " square" + (offset === 1 ? "" : "s") + " right"}
              </text>
              <text x="452" y="338" fill={offset ? hot : blue}>
                Signal {id(key)} · {levels[key].toFixed(2)}
              </text>
              {[c.b.winner, c.a.winner].map((d, j) => (
                <g
                  key={j}
                  transform={`translate(${12 + 303 * j} 379)`}
                  className="es-pair"
                >
                  <text x="13" y="29" fill={j ? blue : hot}>
                    {d}
                  </text>
                  <rect
                    x="37"
                    width="122"
                    height="19"
                    y="9"
                    fill="var(--es-rule)"
                  />
                  <rect
                    x="37"
                    width={122 * scores[d]}
                    height="19"
                    y="9"
                    fill={j ? blue : hot}
                  />
                  <text x="275" y="29" textAnchor="end">
                    {score(scores[d])}
                  </text>
                </g>
              ))}
            </g>
          ) : (
            <g>
              <path
                d="M24 313v8h256v-8"
                stroke={blue}
                strokeWidth="2.4"
                fill="none"
              />
              <text x="152" y="389">
                Original
              </text>
              <text x="450" y="389">
                Signal {id(key)} · {high.toFixed(2)}
              </text>
            </g>
          )}
        </>
      )}
    </>
  );
}

export const Diagram = memo(function Diagram(
  props: {
    study: Study;
    pixel: number;
    pose: number;
    inspect: (n: number) => void;
    offset: number;
    shown: boolean;
    move: (n: number) => void;
    preview: (n: number | null) => void;
    outcome: Outcome;
  } & Probe,
) {
  const { study, pixel, pose, outcome, offset, shown, inspect } = props;
  return (
    <div className="es-art">
      <Sheet
        study={study}
        pixel={pixel}
        pose={pose}
        offset={offset}
        preview={props.preview}
        inspect={inspect}
        move={props.move}
      />
      <svg className="es-svg" viewBox="0 0 600 440" aria-hidden="true">
        <CloseUp study={study} pixel={pixel} inspect={inspect} />
        <Whole study={study} node={props.node} probe={props.probe} />
        <Readout
          study={study}
          outcome={outcome}
          pose={pose}
          offset={offset}
          shown={shown}
        />
      </svg>

      <span className="es-sr">
        {pose === 0
          ? "A handwritten nine on the left lines up with the same digit in a grid of twelve rows and twelve columns on the right."
          : pose < 3
            ? address(pixel) +
              ". The outline tracks your selection. Use the pixel buttons or arrow keys to explore."
            : pose === 3
              ? "The circles show outputs of the 32 first and 16 second layer neurons. Larger filled areas mean stronger signals in each layer."
              : "The scale for both scores runs from zero to 100 percent. A high score can still be wrong."}
      </span>
    </div>
  );
});
