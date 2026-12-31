import { memo, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Comparison, Outcome } from "./decision";
import type { Trace } from "./Trace";
import { color, id, level, score, type View } from "./readout";

const ice = "var(--xr-ice)",
  amber = "var(--xr-amber)",
  white = "#fffdf5",
  space = "#101c2d";
const ids = Array.from({ length: 32 }, (_, i) => i);
type Point = { x: number; y: number };
function wire(a: Point, b: Point) {
  const m = (b.x - a.x) * 0.49;
  return `M${a.x} ${a.y}C${a.x + m} ${a.y} ${b.x - m} ${b.y} ${b.x} ${b.y}`;
}
function polar(x: number, y: number, r: number, fraction: number) {
  const rad = ((fraction * 280 - 230) * Math.PI) / 180;
  return { x: x + r * Math.cos(rad), y: y + r * Math.sin(rad) };
}

// Keep positions fixed for this case, including when a different unit is
// selected. Put the suggested one near the optical axis on first entry.
function layout(c: Comparison, w: number, h: number, compact: boolean) {
  const small = w < 375;
  const mid = h / 2;
  const pitch = (h - (small ? 16 : 24)) / 16;
  const r = Math.min(w * (small ? 0.167 : 0.144), h * 0.315);
  const dial = { x: w * 0.755, y: mid };
  const first = ids.map((i) => {
    const t = (i % 16) - 7.5;
    return {
      x: w * (0.236 + (i >= 16 ? 0.075 : 0) - 0.1 * ((t * t) / 56.25)),
      y: mid + (t + (i >= 16 ? 0.16 : -0.16)) * pitch,
    };
  });
  const second = ids.slice(0, 16).map((i) => {
    const t = ((i - (c.suggested ?? 0) + 23) % 16) - 7.5;
    return { x: w * (0.505 - (0.068 * t * t) / 56.25), y: mid + t * pitch };
  });
  const output = ids
    .slice(0, 10)
    .map((i) => ({ x: w, y: ((i + 0.5) * h) / 10 }));
  function source(side: number, row: number) {
    return compact
      ? { x: w * (side ? 0.81 : 0.19) + (row - 5.5) * 2, y: 0 }
      : {
          x: 0,
          y: h * (side ? 0.75 : 0.25) + (row - 5.5) * Math.min(6, pitch * 0.38),
        };
  }
  const ticks = Array.from({ length: small ? 21 : 61 }, (_, i) => {
    const t = i / (small ? 20 : 60),
      u = polar(dial.x, dial.y, r * (i % 5 ? 0.86 : 0.77), t),
      v = polar(dial.x, dial.y, r * 0.95, t);
    return `M${u.x} ${u.y}L${v.x} ${v.y}`;
  }).join("");
  return { first, second, output, source, dial, ticks, r, pitch, small, w, h };
}
type Layout = ReturnType<typeof layout>;

// For each receiver sample its strongest actual inputs across the pair.
// Batch the fine fibers in three paths and leave them alone during a drag.
const Fibers = memo(function Fibers({ c, g }: { c: Comparison; g: Layout }) {
  const paths = ["", "", ""];
  [g.first, g.second, g.output].forEach((targets, l) => {
    const n = c.net.sizes[l],
      weights = c.net.matrices[l].weights;
    targets.forEach((end, j) => {
      if (l < 2 && c.a.disabled.includes(j + (l ? 32 : 0))) return;
      const ranked = c.a.layers[l]
        .map((a, i) => {
          const b = c.b.layers[l][i];
          return {
            i,
            side: b >= a ? 1 : 0,
            v: Math.max(a, b) * Math.abs(weights[j * n + i]),
          };
        })
        .filter((p) => p.v > 0)
        .sort((a, b) => b.v - a.v);
      ranked.slice(0, [5, 10, 7][l]).forEach(({ i, side }, rank) => {
        const start =
          l === 0
            ? g.source(side, Math.floor(i / 12))
            : l === 1
              ? g.first[i]
              : g.second[i];
        paths[Math.min(2, rank >> 1)] += wire(start, end);
      });
    });
  });
  return (
    <g stroke="#88cbee" fill="none" strokeWidth={g.small ? 0.6 : 0.85}>
      {paths.map((d, j) => (
        <path d={d} key={j} opacity={[0.19, 0.11, 0.065][j]} />
      ))}
    </g>
  );
});

function Route({
  d,
  stroke,
  width,
  broken = false,
}: {
  d: string;
  stroke: string;
  width: number;
  broken?: boolean;
}) {
  return (
    <g fill="none" strokeLinecap="round">
      <path d={d} stroke="#0b1728" strokeWidth={width + 3} opacity=".88" />
      <path
        d={d}
        stroke={stroke}
        strokeWidth={width}
        strokeDasharray={broken ? "3 5" : undefined}
      />
    </g>
  );
}

const Upstream = memo(function Upstream({
  c,
  g,
  trace,
  view,
}: {
  c: Comparison;
  g: Layout;
  trace: Trace;
  view: View;
}) {
  const j = trace.unit.index,
    a = view === "A";
  const lit = new Set(trace.branches.map((t) => t.index));
  const strength = a ? ice : amber;
  const radius = (layer: number) =>
    Math.min(g.pitch * (layer === 1 ? 0.34 : 0.43), layer === 1 ? 8 : 12);
  return (
    <>
      {/* The outline always records A. B is the solid disc. */}
      {trace.branches.map(({ index, changes }, k) => {
        const p = g.first[index];
        const from = changes[0];
        const stroke = k === 0 ? white : strength;
        const weight = (g.small ? 1.9 : 2.8) - k * 0.47;
        return (
          <g key={index}>
            {from && (
              <Route
                d={wire(g.source(a ? 0 : 1, Math.floor(from.i / 12)), p)}
                stroke={stroke}
                width={weight}
                broken={(a ? c.a : c.b).layers[0][from.i] === 0}
              />
            )}
            <Route
              d={wire(p, g.second[j])}
              stroke={stroke}
              width={weight}
              broken={(a ? c.a : c.b).layers[1][index] === 0}
            />
          </g>
        );
      })}
      {[g.first, g.second].map((bank, l) =>
        bank.map(({ x, y }, i) => {
          const selected = l === 1 ? i === j : lit.has(i);
          const off = c.a.disabled.includes((l ? 32 : 0) + i);
          const r = radius(l + 1);
          const ra = r * Math.sqrt(c.a.layers[l + 1][i] / c.scale[l + 1]);
          const rb = r * Math.sqrt(c.b.layers[l + 1][i] / c.scale[l + 1]);
          return (
            <g
              key={i}
              transform={`translate(${x} ${y})`}
              opacity={selected ? 1 : 0.86}
            >
              <circle
                r={r + 1}
                fill={space}
                stroke={selected ? white : "#43617d"}
                strokeWidth={selected ? 1.6 : 0.7}
              />
              {off ? (
                <path
                  d={`M${-r * 0.7} ${r * 0.7}L${r * 0.7} ${-r * 0.7}`}
                  stroke="#c6d2df"
                />
              ) : (
                <>
                  {rb > 0 && (
                    <circle r={rb} fill={amber} opacity={a ? 0.39 : 1} />
                  )}
                  {ra > 0 && (
                    <circle
                      r={ra}
                      fill="none"
                      stroke={ice}
                      strokeWidth={a ? 2 : 1.2}
                      opacity={a ? 1 : 0.82}
                    />
                  )}
                </>
              )}
              {!g.small && (l === 1 || selected) && (
                <text
                  x={-r - 5}
                  y="4"
                  textAnchor="end"
                  fill={selected ? white : "#abc1d6"}
                  fontSize={g.w < 500 ? 10 : 12}
                  stroke={space}
                  strokeWidth="4"
                  paintOrder="stroke"
                >
                  {id(i)}
                </text>
              )}
            </g>
          );
        }),
      )}
    </>
  );
});

function Lens({
  c,
  g,
  j,
  view,
  shown,
}: {
  c: Comparison;
  g: Layout;
  j: number;
  view: View;
  shown: Outcome;
}) {
  const { x, y } = g.dial,
    r = g.r;
  const val = shown.levels[j];
  const f = val / c.scale[2];
  const stroke = view === "A" ? ice : view === "B" ? amber : white;
  const start = polar(x, y, r * 0.84, 0),
    end = polar(x, y, r * 0.84, f);
  const a = polar(x, y, r * 0.92, c.a.layers[2][j] / c.scale[2]),
    b = polar(x, y, r * 0.78, c.b.layers[2][j] / c.scale[2]);
  return (
    <g textAnchor="middle">
      <circle
        cx={x}
        cy={y}
        r={r + 4}
        fill="#081424"
        stroke="#0b1728"
        strokeWidth="4"
      />
      <circle cx={x} cy={y} r={r} fill="#15283e" stroke="#64849f" />
      <circle cx={x} cy={y} r={r * 0.69} fill="#0e1b2e" stroke="#395672" />
      <path
        d={`M${start.x} ${start.y}A${r * 0.84} ${r * 0.84} 0 ${f > 180 / 280 ? 1 : 0} 1 ${end.x} ${end.y}`}
        fill="none"
        stroke={stroke}
        strokeWidth={r * 0.095}
        opacity=".66"
      />
      <path d={g.ticks} stroke="#b9d0e2" opacity=".84" />
      <circle
        cx={a.x}
        cy={a.y}
        r={Math.max(3, r * 0.055)}
        fill={space}
        stroke={ice}
        strokeWidth="2"
      />
      <circle
        cx={b.x}
        cy={b.y}
        r={Math.max(2.6, r * 0.05)}
        fill={amber}
        stroke={space}
      />
      {view === "edit" && (
        <rect
          x={end.x - 4}
          y={end.y - 4}
          width="8"
          height="8"
          transform={`rotate(45 ${end.x} ${end.y})`}
          stroke={space}
          fill={white}
        />
      )}
      <text
        x={x}
        y={y - r * 0.17}
        fontSize={Math.max(10, Math.min(16, r * 0.169))}
        fill="#cfdeea"
      >
        {r > 53 ? "Signal " : ""}
        {id(j)}
      </text>
      <text
        x={x}
        y={y + r * 0.24}
        fontFamily="Space"
        fontWeight="600"
        fontSize={Math.max(11, r * 0.34)}
        fill={stroke}
      >
        {c.terms[j].off ? "Off" : level(val)}
      </text>
      {!g.small && (
        <text x={x} y={y + r * 0.88} fontSize="12" fill={stroke}>
          {view === "edit" ? "EDIT" : view}
        </text>
      )}
    </g>
  );
}

// The rim uses the same 280-degree sweep as the tick marks. The center
// also works like a horizontal fader. Pointer capture keeps a drag local.
function DialInput({
  c,
  g,
  value,
  edit,
}: {
  c: Comparison;
  g: Layout;
  value: number;
  edit: (n: number) => void;
}) {
  const drag = useRef({ x: 0, start: 0, rim: false, previous: 0 });
  const max = c.scale[2];
  function change(x: number, y: number, width: number) {
    const anchor = drag.current;
    let f = anchor.start + (x - anchor.x) / width;
    if (anchor.rim) {
      if (Math.hypot(x, y) < width * 0.13) return;
      const deg = ((Math.atan2(y, x) * 180) / Math.PI + 230 + 360) % 360;
      f = deg <= 280 ? deg / 280 : deg < 320 ? 1 : 0;
      // Do not jump from max to zero when crossing the dead sector.
      if (Math.abs(f - anchor.previous) > 0.75) return;
    }
    anchor.previous = Math.max(0, Math.min(1, f));
    edit(max * anchor.previous);
  }
  return (
    <circle
      className="xr-knob"
      cx={g.dial.x}
      cy={g.dial.y}
      r={g.r + 3}
      fill="transparent"
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        const b = e.currentTarget.getBoundingClientRect(),
          x = e.clientX - b.left - b.width / 2,
          y = e.clientY - b.top - b.height / 2;
        drag.current = {
          x,
          start: value / max,
          previous: 0.5,
          rim: Math.hypot(x, y) > b.width * 0.325,
        };
        if (drag.current.rim) change(x, y, b.width);
      }}
      onPointerMove={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        const b = e.currentTarget.getBoundingClientRect();
        change(
          e.clientX - b.left - b.width / 2,
          e.clientY - b.top - b.height / 2,
          b.width,
        );
      }}
    >
      <title>Drag to change this signal on B</title>
    </circle>
  );
}
type Props = {
  c: Comparison;
  trace: Trace;
  view: View;
  shown: Outcome;
  target: number;
  pick: (j: number) => void;
  edit: (n: number) => void;
  value: number;
};
// Keep the dense static paths on a separate surface. Only the dial,
// the route to the winning class and the score bars move during a drag.
const Plate = memo(function Plate({
  c,
  g,
  trace,
  view,
  pick,
}: Pick<Props, "c" | "trace" | "view" | "pick"> & { g: Layout }) {
  return (
    <svg
      className="xr-plate"
      width="100%"
      height="100%"
      viewBox={`0 0 ${g.w} ${g.h}`}
      aria-hidden="true"
    >
      <Fibers c={c} g={g} />
      <Upstream c={c} g={g} trace={trace} view={view} />
      <g className="xr-hot">
        {g.second.map(({ x, y }, i) => (
          <rect
            key={i}
            x={x - (g.small ? 11 : 32)}
            y={y - g.pitch / 2}
            width={g.small ? 22 : 51}
            height={g.pitch}
            fill="transparent"
            onClick={() => pick(i)}
          >
            <title>
              Signal {id(i)} · A {level(c.a.layers[2][i])} · B{" "}
              {level(c.b.layers[2][i])}
              {c.terms[i].off ? " · off" : ""}
            </title>
          </rect>
        ))}
      </g>
    </svg>
  );
});

export function Network({
  c,
  trace,
  view,
  shown,
  target,
  pick,
  edit,
  value,
}: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [size, resize] = useState<{ w: number; h: number; compact: boolean }>();
  useLayoutEffect(() => {
    const el = box.current!;
    const measure = () => {
      const w = el.clientWidth,
        h = el.clientHeight,
        compact = matchMedia("(max-width: 700px)").matches;
      if (!w || h <= 24) return;
      resize((old) =>
        old?.w === w && old.h === h && old.compact === compact
          ? old
          : { w, h, compact },
      );
    };
    const observer = new ResizeObserver(measure);
    const visibility = () => {
      if (document.hidden) {
        observer.disconnect();
        resize(undefined);
      } else {
        measure();
        observer.observe(el);
      }
    };
    visibility();
    document.addEventListener("visibilitychange", visibility);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);
  const g = useMemo(
    () => size && layout(c, size.w, size.h, size.compact),
    [c, size],
  );
  const j = trace.unit.index;
  const signal = shown.levels[j];
  return (
    <div className="xr-net" ref={box}>
      {g && (
        <Plate
          c={c}
          g={g}
          trace={trace}
          view={view === "A" ? "A" : "B"}
          pick={pick}
        />
      )}
      {g && (
        <svg
          className="xr-dynamic"
          width="100%"
          height="100%"
          viewBox={`0 0 ${g.w} ${g.h}`}
          aria-hidden="true"
        >
          <Route
            d={wire(g.second[j], g.dial)}
            stroke={view === "A" ? ice : view === "B" ? amber : white}
            width={(g.small ? 1.4 : 2) + Math.sqrt(signal / c.scale[2]) * 6}
            broken={!signal}
          />
          {g.output.map((point, d) => {
            const win = d === shown.winner;
            if (!win && d !== c.p && d !== c.q) return null;
            return (
              <Route
                key={d}
                d={wire(g.dial, point)}
                stroke={color(d, target)}
                width={
                  (g.small ? 1 : 1.6) +
                  Math.sqrt(shown.scores[d]) * (g.small ? 3.5 : 6)
                }
                broken={!win}
              />
            );
          })}
          {view === "edit" && (
            <circle
              cx={g.second[j].x}
              cy={g.second[j].y}
              r={Math.min(g.pitch * 0.43, 12) * Math.sqrt(signal / c.scale[2])}
              fill={white}
            />
          )}
          {signal > 0 && (
            <path
              className="xr-sweep"
              key={view + "-" + j + "-" + shown.winner}
              pathLength="1"
              d={
                wire(g.second[j], g.dial) + wire(g.dial, g.output[shown.winner])
              }
              fill="none"
              stroke={white}
              strokeWidth={g.small ? 1.5 : 2.5}
            />
          )}
          <Lens c={c} g={g} j={j} view={view} shown={shown} />
          {!c.terms[j].off && (
            <DialInput c={c} g={g} edit={edit} value={value} />
          )}
        </svg>
      )}
    </div>
  );
}

export function Scores({
  c,
  view,
  shown,
  target,
}: Pick<Props, "c" | "view" | "shown" | "target">) {
  return (
    <div className="xr-scores" aria-label={view + " scores"} role="list">
      {shown.scores.map((v, d) => (
        <div
          role="listitem"
          key={d}
          className={d === shown.winner ? "xr-won" : ""}
          style={{ color: color(d, target) }}
          data-score={v}
          aria-label={`Digit ${d}, ${score(v)}${d === shown.winner ? ", winner" : ""}`}
        >
          <b>{d}</b>
          <div className="xr-track">
            <div style={{ width: v * 100 + "%" }} />
            <i style={{ left: c.a.layers[3][d] * 100 + "%" }} />
            <i style={{ left: c.b.layers[3][d] * 100 + "%" }} />
          </div>
          <span>{score(v)}</span>
        </div>
      ))}
    </div>
  );
}
