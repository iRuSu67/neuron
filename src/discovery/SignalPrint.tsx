import { memo } from "react";
import type { Signal } from "../model";
import { featured } from "./story";

// A dot display for the model's actual winning class. Each row is seven bits.
const glyphs = [
  [62, 99, 99, 99, 99, 99, 99, 99, 62],
  [12, 28, 60, 12, 12, 12, 12, 12, 63],
  [62, 99, 3, 6, 12, 24, 48, 96, 127],
  [126, 3, 6, 12, 30, 3, 3, 99, 62],
  [6, 14, 30, 54, 102, 102, 127, 6, 6],
  [127, 96, 96, 126, 3, 3, 3, 99, 62],
  [30, 48, 96, 96, 126, 99, 99, 99, 62],
  [127, 3, 6, 6, 12, 12, 24, 24, 24],
  [62, 99, 99, 99, 62, 99, 99, 99, 62],
  [62, 99, 99, 99, 63, 3, 3, 6, 60],
];
export function Readout({ digit }: { digit: number }) {
  return (
    <svg viewBox="0 0 90 110" aria-hidden="true">
      {glyphs[digit].map((row, y) =>
        Array.from({ length: 7 }, (_, x) => {
          const lit = row & (64 >> x);
          return (
            <circle
              key={y * 7 + x}
              cx={15 + 10 * x}
              cy={15 + 10 * y}
              r={lit ? 4.45 : 1.35}
              fill="currentColor"
              opacity={lit ? 1 : 0.14}
            />
          );
        }),
      )}
    </svg>
  );
}

type Pin = { x: number; y: number; value: number; i: number };
// The ink is grouped by pixel row. Both hidden layers show every unit.
// Fan curves and moving dashes illustrate direction, not weight or time.
const curve = (a: Pin, b: Pin) => {
  const dx = (b.x - a.x) * 0.47;
  return (
    "M" +
    a.x +
    "," +
    a.y +
    " C" +
    (a.x + dx) +
    "," +
    a.y +
    " " +
    (b.x - dx) +
    "," +
    b.y +
    " " +
    b.x +
    "," +
    b.y
  );
};
function arc(values: number[], side: number) {
  const max = Math.max(1, ...values);
  return values.map((v, i) => {
    const rad = ((2 * i) / (values.length - 1) - 1) * 1.36;
    return {
      x: Math.round(420 + side * (90 + 103 * Math.cos(rad))),
      y: Math.round(170 + 152 * Math.sin(rad)),
      value: v / max,
      i,
    };
  });
}
export const SignalPrint = memo(function SignalPrint({
  signal,
}: {
  signal: Signal;
}) {
  const [pixels, h1, h2] = signal.layers;
  const rows = Array.from({ length: 12 }, (_, i) => ({
    i,
    x: 0,
    y: 99 + i * 13,
    value: Math.max(...pixels.slice(i * 12, i * 12 + 12)),
  }));
  const left = arc(h1, -1),
    right = arc(h2, 1);
  const focus = { ...right[featured.index], x: 420, y: 170 };
  const rest = right.filter((p) => p.i !== featured.index);
  const end = { x: 840, y: 170, i: 0, value: 1 };
  const currents = left.filter((p) => p.value > 0.38);
  return (
    <svg
      className="ds-weave"
      viewBox="0 0 840 340"
      preserveAspectRatio="none"
      fill="none"
      aria-hidden="true"
    >
      <g className="ds-strands">
        {left.map((a) => (
          <g key={a.i}>
            {[0, 4, 8].map((k) => {
              const p = rows[(a.i + k) % rows.length];
              return (
                <path
                  key={k}
                  d={curve(p, a)}
                  opacity={0.054 + 0.23 * a.value * p.value}
                />
              );
            })}
            {rest
              .filter((p) => (p.i + a.i) % 3 === 0)
              .map((b) => (
                <path
                  key={b.i}
                  d={curve(a, b)}
                  opacity={0.045 + 0.22 * a.value * b.value}
                />
              ))}
          </g>
        ))}
        {rest.map((p) => (
          <path key={p.i} d={curve(p, end)} opacity={0.18 + 0.38 * p.value} />
        ))}
      </g>
      <g className="ds-flow">
        {currents.map((p) => (
          <path
            key={p.i}
            d={curve(rows[p.i % 12], p)}
            pathLength="100"
            style={{ animationDelay: -p.i * 0.23 + "s" }}
          />
        ))}
        {rest
          .filter((p) => p.value > 0.33)
          .map((p) => (
            <path
              key={p.i}
              d={curve(p, end)}
              pathLength="100"
              style={{ animationDelay: -p.i * 0.21 + "s" }}
            />
          ))}
      </g>
      <g className="ds-wire">
        {currents.map((a) => (
          <path key={a.i} opacity={0.18 + 0.65 * a.value} d={curve(a, focus)} />
        ))}
        <path className="ds-lead" d={curve(focus, end)} />
        {focus.value > 0 && (
          <path className="ds-flow" d={curve(focus, end)} pathLength="100" />
        )}
      </g>
      {[left, rest].map((group, i) => (
        <g key={i} className="ds-pins">
          {group.map((p) => (
            <g key={p.i} transform={"translate(" + p.x + " " + p.y + ")"}>
              <circle r={i ? 8 : 5.5} />
              {p.value > 0 && (
                <circle
                  className="ds-fill"
                  r={(i ? 6.2 : 4.4) * Math.sqrt(p.value)}
                />
              )}
            </g>
          ))}
        </g>
      ))}
    </svg>
  );
});
