import { memo } from "react";
import { examples } from "../../model";
import { Strokes } from "../Opening";
import { type Comparison, type Outcome } from "../xray/decision";

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const location = (i: number) => [(i % 12) * 32, Math.floor(i / 12) * 32];
const normalized = (n: number) => n.toFixed(2);

function layer(v: readonly number[], x: number, dx: number) {
  const top = Math.max(1, ...v);
  return v.map((value, i) => {
    const t = i / (v.length - 1);
    return {
      x: x + dx * Math.sin(Math.PI * t),
      y: 45 + t * 346,
      size: value / top,
    };
  });
}
type Unit = ReturnType<typeof layer>[number];
function path(a: Unit, b: Unit) {
  const bend = (b.x - a.x) * 0.48;
  return (
    "M" +
    a.x +
    " " +
    a.y +
    " C" +
    (a.x + bend) +
    " " +
    a.y +
    " " +
    (b.x - bend) +
    " " +
    b.y +
    " " +
    b.x +
    " " +
    b.y
  );
}

const Loom = memo(function Loom({
  c,
  move,
  result,
  focus,
}: {
  c: Comparison;
  move: boolean;
  result: Outcome;
  focus: boolean;
}) {
  const reading = move ? c.b : c.a;
  const rows = range(12).map((i) => ({
    x: 156,
    y: 147.6 + i * 12.8,
    size: Math.max(...reading.layers[0].slice(i * 12, i * 12 + 12)),
  }));
  const a = layer(reading.layers[1], 279, -40);
  const b = layer(result.levels, 335, 65);
  const last = { x: 484, y: 218, size: 1 };
  const key = c.suggested!;
  const marked = b[key];
  const current = result.scores[result.winner];
  return (
    <g className="es-web">
      <g fill="none" stroke="currentColor" strokeWidth="1">
        {a.map((point, i) => (
          <g key={i}>
            {range(3).map((k) => {
              const r = rows[(i + k * 4) % 12];
              return (
                <path
                  key={k}
                  d={path(r, point)}
                  opacity={0.055 + 0.37 * r.size * point.size}
                />
              );
            })}
            {b.map((u, j) =>
              (i + 2 * j) % 4 === 0 || j === key ? (
                <path
                  key={"to" + j}
                  d={path(point, u)}
                  stroke={focus && j === key ? "var(--es-hot)" : undefined}
                  opacity={
                    focus && j === key
                      ? 0.2 + point.size * 0.48
                      : 0.07 + 0.36 * point.size * u.size
                  }
                />
              ) : null,
            )}
          </g>
        ))}
        {b.map((p, i) => (
          <path key={i} d={path(p, last)} opacity={0.11 + 0.46 * p.size} />
        ))}
        {focus && (
          <path
            stroke="var(--es-hot)"
            strokeWidth="3.5"
            d={path(marked, last)}
          />
        )}
      </g>
      {[a, b].map((group, g) => (
        <g key={g}>
          {group.map((u, i) => {
            const chosen = focus && g === 1 && i === key;
            const radius = g === 1 ? 8.2 : 4.7;
            return (
              <g
                key={i}
                transform={`translate(${u.x} ${u.y})`}
                color={chosen ? "var(--es-hot)" : undefined}
              >
                {chosen && (
                  <circle
                    r="14"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  />
                )}
                <circle
                  r={radius}
                  fill="var(--es-paper)"
                  stroke="currentColor"
                  strokeWidth={chosen ? 3 : 1.2}
                />
                <circle
                  r={(radius - 0.5) * Math.sqrt(u.size)}
                  fill="currentColor"
                />
              </g>
            );
          })}
        </g>
      ))}
      {focus && (
        <g color="var(--es-hot)" fontSize="21">
          <path d="M350 43 H390" stroke="currentColor" strokeWidth="1.8" />
          <text x="398" y="49" fill="currentColor">
            Signal {String(key + 1).padStart(2, "0")}
          </text>
        </g>
      )}
      <g fill="var(--ink)" textAnchor="middle" fontSize="21">
        <text x="80" y="116">
          {move ? "Moved" : "Ink"}
        </text>
        <text x="540" y="116">
          Guess
        </text>
        <text
          x="540"
          y="278"
          className="es-numeral"
          key={result.winner}
          fill={result.winner === c.a.winner ? "currentColor" : "var(--es-hot)"}
        >
          {result.winner}
        </text>
        <text x="540" y="331">
          {(100 * current).toFixed(1)}%
        </text>
      </g>
      {focus ? (
        <g fontSize="22">
          {[c.b.winner, c.a.winner].map((digit, i) => (
            <g
              key={digit}
              transform={`translate(${i ? 330 : 35} 441)`}
              fill={i ? "currentColor" : "var(--es-hot)"}
            >
              <text x="0" y="18">
                {digit}
              </text>
              <rect
                x="28"
                width="122"
                height="13"
                y="4"
                fill="var(--es-rule)"
              />
              <rect
                x="28"
                width={122 * result.scores[digit]}
                height="13"
                y="4"
              />
              <text x="164" y="18" fill="var(--ink)">
                {(100 * result.scores[digit]).toFixed(1)}%
              </text>
            </g>
          ))}
        </g>
      ) : (
        <text
          x="310"
          y="465"
          textAnchor="middle"
          fill="var(--secondary)"
          fontSize="21"
        >
          Two layers of neurons
        </text>
      )}
    </g>
  );
});

export function Diagram({
  step,
  slice,
  wipe,
  c,
  offset,
  result,
  pixel,
  inspect,
}: {
  step: number;
  slice: number;
  wipe: (n: number) => void;
  c: Comparison;
  offset: number;
  result: Outcome;
  pixel: number;
  inspect: (n: number) => void;
}) {
  const [px, py] = location(pixel);
  const grid = c.a.layers[0];
  return (
    <div className="es-art">
      <svg className="es-svg" viewBox="0 0 600 488" aria-hidden="true">
        <defs>
          <pattern
            width="32"
            height="32"
            patternUnits="userSpaceOnUse"
            id="es-tiles"
          >
            <path
              d="M32 0H0V32"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.35"
              opacity=".24"
            />
          </pattern>
          <pattern
            width="8"
            height="8"
            patternUnits="userSpaceOnUse"
            id="es-fine"
          >
            <path
              d="M8 0H0V8"
              fill="none"
              stroke="currentColor"
              strokeWidth=".6"
              opacity=".15"
            />
          </pattern>
        </defs>
        <Loom c={c} move={offset !== 0} result={result} focus={step >= 4} />
        <g className="es-paper">
          <rect width="384" height="384" fill="var(--es-grid)" />
          <rect
            width="384"
            height="384"
            fill="url(#es-tiles)"
            stroke="currentColor"
            strokeOpacity=".25"
          />
          <g className="es-shift" data-offset={offset}>
            {grid.map((v, i) => {
              const [x, y] = location(i);
              return v > 0 ? (
                <rect
                  key={i}
                  x={x + 1}
                  y={y + 1}
                  width="30"
                  height="30"
                  fill="currentColor"
                  opacity={v}
                />
              ) : null;
            })}
          </g>
          <g className="es-original">
            <rect width="384" height="384" fill="var(--es-sheet)" />
            <rect width="384" height="384" fill="url(#es-fine)" />
            <rect
              width="384"
              height="384"
              fill="url(#es-tiles)"
              stroke="currentColor"
              strokeOpacity=".33"
            />
            <g transform="scale(32)" color="var(--ink)">
              <Strokes ink={examples[9]} />
            </g>
          </g>
          {[
            [0, 0],
            [384, 0],
            [384, 384],
            [0, 384],
          ].map(([x, y], i) => (
            <path
              key={i}
              transform={`translate(${x} ${y})`}
              d="M-8 0H8M0 -8V8"
              stroke="var(--ink)"
              strokeWidth="1.6"
            />
          ))}
          <g className="es-probe">
            <rect
              x={px + 1}
              y={py + 1}
              width="30"
              height="30"
              fill="none"
              stroke="var(--es-sheet)"
              strokeWidth="6"
            />
            <rect
              x={px}
              y={py}
              width="32"
              height="32"
              fill="none"
              stroke="var(--es-hot)"
              strokeWidth="4"
            />
            <path
              d={`M${px + 32} ${py + 16} H401`}
              stroke="var(--es-hot)"
              strokeWidth="2"
            />
            <text x="410" y={py + 25} fontSize="28" fill="var(--ink)">
              {normalized(grid[pixel])}
            </text>
          </g>
        </g>
        <g className="es-cover" fill="var(--ink)" textAnchor="middle">
          <g className="es-notes">
            <text x="53" y="113" transform="rotate(-8 53 113)">
              You
            </text>
            <text
              x="550"
              y="113"
              transform="rotate(7 550 113)"
              fill="currentColor"
            >
              AI
            </text>
            <path
              d="M46 127 Q45 159 101 170 l-13 -12 M101 170l-15 4 M551 126 Q552 158 501 170 l11 -12 M501 170l15 4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </g>
        </g>
      </svg>
      <div className="es-divider" aria-hidden="true">
        <span>
          <svg viewBox="0 0 36 24">
            <path
              d="m12 5-7 7 7 7m12-14 7 7-7 7"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
            />
          </svg>
        </span>
      </div>
      {step === 0 && (
        <input
          className="es-wipe"
          type="range"
          min="0"
          max="100"
          value={slice}
          aria-label="Compare handwriting with network input"
          aria-valuetext={
            slice + " percent handwriting, " + (100 - slice) + " percent pixels"
          }
          onChange={(e) => wipe(e.target.valueAsNumber)}
        />
      )}
      {step === 1 && (
        <div
          className="es-pick"
          aria-hidden="true"
          onClick={(e) => {
            const box = e.currentTarget.getBoundingClientRect();
            const cell = (n: number) =>
              Math.max(0, Math.min(11, Math.floor(n * 12)));
            inspect(
              cell((e.clientX - box.left) / box.width) +
                12 * cell((e.clientY - box.top) / box.height),
            );
          }}
        />
      )}
      {step < 2 && (
        <div className="es-caption" aria-hidden="true">
          {step === 0
            ? "Drag the line to compare"
            : "Tap any square to read its value"}
        </div>
      )}
    </div>
  );
}
