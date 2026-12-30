import { useEffect, useRef, useState } from "react";
import { Vector3 } from "three";
import type { Signal } from "./model";

type NodePoint = {
  x: number;
  y: number;
  value: number;
  level: number;
  layer: number;
  id: number;
  off: boolean;
};
const colors = ["252,221,182", "125,193,226", "195,228,244", "255,158,74"];
const rgba = (layer: number, alpha: number) =>
  "rgba(" + colors[layer] + "," + alpha + ")";

function paint(
  canvas: HTMLCanvasElement,
  signal: Signal,
  yaw: number,
  selected: number,
  hover: number,
) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight,
    dpr = Math.min(2, devicePixelRatio);
  const ctx = canvas.getContext("2d")!;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.scale(dpr, dpr);
  const small = w < 560;
  const layers = signal.layers.map((arr, l) => {
    const max = Math.max(1, ...arr);
    return arr.map((v, i): NodePoint => {
      const pos = new Vector3();
      if (l === 0) {
        const s = Math.min(w * 0.015, h * 0.032);
        pos
          .set(((i % 12) - 5.5) * s, (Math.floor(i / 12) - 5.5) * s * 1.14, 0)
          .applyAxisAngle(new Vector3(0, 1, 0), 0.62);
      } else if (l === 1 || l === 2) {
        const n = arr.length;
        // Leave room between adjacent units at the ends of each ring,
        // especially Hidden 2 units 01 and 16 in the pair experiment.
        const phi = (i * 2 * Math.PI) / n + (l === 1 ? 0.043 : 0.2);
        pos.set(
          Math.sin(phi) * w * (l === 1 ? 0.091 : small ? 0.097 : 0.08),
          Math.cos(phi) * h * (l === 1 ? 0.42 : 0.36),
          0,
        );
        pos.applyAxisAngle(
          new Vector3(0, 1, 0),
          small && l === 2 ? 0.47 : 0.94,
        );
      } else pos.y = (i - 4.5) * Math.min(h * 0.084, 48);
      pos.x += ([0.139, 0.405, 0.656, 0.88][l] - 0.5) * w;
      pos.applyAxisAngle(new Vector3(0, 1, 0), yaw);
      pos.applyAxisAngle(new Vector3(1, 0, 0), -0.13);
      const f = 1 / (1 - pos.z / (2 * w));
      const id = l === 1 ? i : l === 2 ? 32 + i : -1;
      return {
        x: w * 0.5 + pos.x * f,
        y: h * 0.5 + pos.y * f,
        value: v,
        level: v / max,
        layer: l,
        id,
        off: signal.disabled.includes(id),
      };
    });
  });
  const trace = (a: NodePoint, b: NodePoint, t: number) => {
    const ease = t * t * (3 - 2 * t);
    return [a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * ease];
  };
  const lines: { a: NodePoint; b: NodePoint; phase: number }[] = [];
  for (let l = 0; l < 3; l++) {
    layers[l].forEach((a, i) =>
      layers[l + 1].forEach((b, j) => {
        if (a.off || b.off) return;
        const focus = hover >= 0 ? hover : selected;
        const hot =
          (a.id === focus || b.id === focus) && a.level > 0 && b.level > 0;
        const hash = (i * 29 + j * 43 + i * j * 7) % 97;
        const active = a.level * b.level;
        if (!hot && l === 0 && (a.level < 0.04 || hash % 5 !== 0)) return;
        if (!hot && l === 1 && hash % 2 !== 0 && active < 0.18) return;
        const alpha = hot
          ? 0.28 + 0.55 * Math.sqrt(active)
          : 0.035 + Math.sqrt(active) * 0.25;
        ctx.strokeStyle = hot ? rgba(3, alpha) : rgba(1, alpha);
        ctx.lineWidth = hot ? (small ? 1.2 : 1.6) : small ? 0.6 : 0.85;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.bezierCurveTo(
          a.x + (b.x - a.x) / 3,
          a.y,
          b.x - (b.x - a.x) / 3,
          b.y,
          b.x,
          b.y,
        );
        ctx.stroke();
        if (active > 0.03 && (hot || hash % 7 === 0))
          lines.push({ a, b, phase: hash / 97 });
      }),
    );
  }
  for (const [l, layer] of layers.entries())
    layer.forEach((p, i) => {
      const { x, y, level: v } = p;
      const r = small ? 3.1 : Math.min(5.6, h / 90);
      const win = l === 3 && i === signal.winner;
      const radius =
        l === 0
          ? Math.min(w * 0.0057, h * 0.012)
          : l === 3
            ? r * 1.9
            : r * (0.84 + v * 0.54);
      ctx.beginPath();
      if (l === 0)
        ctx.roundRect(
          x - radius * 0.78,
          y - radius,
          radius * 1.56,
          radius * 2,
          radius * 0.28,
        );
      else ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fillStyle = "#0b1320";
      ctx.fill();
      ctx.fillStyle = p.off
        ? "#492432"
        : rgba(l, (l === 0 ? 0.11 : 0.06) + v * 0.88);
      ctx.fill();
      ctx.strokeStyle = p.off
        ? "#ff8091"
        : l === 3 && !win
          ? "#42516b"
          : rgba(l, 0.22 + v * 0.78 + (l === 0 ? 0 : 0.36));
      ctx.lineWidth = win ? 2 : 1;
      ctx.stroke();
      if (l === 3) {
        ctx.fillStyle = win ? "#211309" : "#acb8cd";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = "bold " + (small ? 10 : 12) + "px monospace";
        ctx.fillText(String(i), x, y + 0.5);
        if (win) {
          ctx.strokeStyle = rgba(3, 0.46);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(x, y, radius + 5, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      if (l === 1 || l === 2) {
        if (p.off) {
          ctx.fillStyle = "#ffc0c9";
          ctx.fillRect(x - 2.4, y - 0.7, 4.8, 1.4);
        }
        if (v > 0.18) {
          ctx.fillStyle = "rgba(246,255,255," + Math.min(1, 0.35 + v) + ")";
          ctx.beginPath();
          ctx.arc(x, y, radius * 0.47, 0, Math.PI * 2);
          ctx.fill();
        }
        if (p.id === selected || p.id === hover) {
          ctx.strokeStyle = "#ffb473";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(x, y, radius + 4, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    });
  const nodes = [...layers[1], ...layers[2]];
  const node = nodes[hover >= 0 ? hover : selected];
  // Pin the label in the space beside its ring rather than covering adjacent dots.
  const label =
    "L" + node.layer + " · " + String((node.id % 32) + 1).padStart(2, "0");
  ctx.font = "600 " + (small ? 11 : 13) + "px Mono, monospace";
  const width = ctx.measureText(label).width + 14;
  const left = node.layer === 2;
  const labelY = Math.max(14, Math.min(h - 14, node.y));
  const x = Math.max(
    3,
    Math.min(w - width - 3, node.x + (left ? -width - 17 : 17)),
  );
  ctx.beginPath();
  ctx.moveTo(node.x + (left ? -8 : 8), node.y);
  ctx.lineTo(x + (left ? width : 0), labelY);
  ctx.strokeStyle = "#ffb473";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(x, labelY - 11, width, 22, 4);
  ctx.fillStyle = "#ffb473";
  ctx.fill();
  ctx.fillStyle = "#132230";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, x + width / 2, labelY + 0.5);
  return { nodes, lines, trace };
}

type Props = {
  signal: Signal;
  playing: boolean;
  selected: number;
  select: (id: number) => void;
  yaw: number;
  rotate: (v: number) => void;
};
export function Network({
  signal,
  playing,
  selected,
  select,
  yaw,
  rotate,
}: Props) {
  const root = useRef<HTMLDivElement>(null),
    surface = useRef<HTMLCanvasElement>(null),
    light = useRef<HTMLCanvasElement>(null);
  const [hover, setHover] = useState(-1);
  const nodes = useRef<NodePoint[]>([]);
  const drag = useRef<{ x: number; initial: number } | null>(null);
  useEffect(() => {
    const canvas = surface.current!,
      overlay = light.current!;
    let raf = 0;
    let visible = false;
    function draw() {
      if (!canvas.clientWidth || !canvas.clientHeight) {
        cancelAnimationFrame(raf);
        return;
      }
      cancelAnimationFrame(raf);
      const {
        nodes: points,
        lines,
        trace,
      } = paint(canvas, signal, yaw, selected, hover);
      nodes.current = points;
      overlay.width = canvas.width;
      overlay.height = canvas.height;
      const ctx = overlay.getContext("2d")!;
      const d = Math.min(2, devicePixelRatio);
      ctx.scale(d, d);
      let last = -Infinity;
      function frame(t: number) {
        raf = requestAnimationFrame(frame);
        if (t - last < 32) return;
        last = t;
        ctx.clearRect(0, 0, overlay.width, overlay.height);
        for (const { a, b, phase } of lines) {
          const f = (t / 2600 + phase) % 1;
          const [x, y] = trace(a, b, f);
          ctx.fillStyle = rgba(b.layer, 0.32);
          ctx.beginPath();
          ctx.arc(x, y, 3, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#e5ffff";
          ctx.beginPath();
          ctx.arc(x, y, 1.18, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (playing && visible && !document.hidden && lines.length)
        raf = requestAnimationFrame(frame);
    }
    const observer = new ResizeObserver(draw);
    observer.observe(root.current!);
    const view = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) draw();
      else cancelAnimationFrame(raf);
    });
    view.observe(root.current!);
    document.addEventListener("visibilitychange", draw);
    return () => {
      view.disconnect();
      document.removeEventListener("visibilitychange", draw);
      observer.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [signal, playing, yaw, selected, hover]);
  function nearest(e: React.PointerEvent) {
    const r = root.current!.getBoundingClientRect();
    const distance = (p: NodePoint) =>
      Math.hypot(p.x - e.clientX + r.left, p.y - e.clientY + r.top);
    const n = nodes.current
      .filter((p) => distance(p) < 14)
      .sort((a, b) => distance(a) - distance(b))[0];
    return n?.id ?? -1;
  }
  return (
    <div
      className="scene"
      ref={root}
      style={{ cursor: hover >= 0 ? "pointer" : "grab" }}
      role="img"
      aria-label="Drag to rotate the network. Use the neuron controls below to explore all 48 hidden units."
      onPointerDown={(e) => {
        drag.current = { x: e.clientX, initial: yaw };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (drag.current)
          rotate(
            Math.max(
              -0.55,
              Math.min(
                0.45,
                drag.current.initial + (e.clientX - drag.current.x) / 330,
              ),
            ),
          );
        else setHover(nearest(e));
      }}
      onPointerLeave={() => setHover(-1)}
      onPointerCancel={() => (drag.current = null)}
      onPointerUp={(e) => {
        if (drag.current && Math.abs(e.clientX - drag.current.x) < 5) {
          const n = nearest(e);
          if (n >= 0) select(n);
        }
        drag.current = null;
        setHover(-1);
      }}
    >
      <canvas ref={surface} />
      <canvas ref={light} />
    </div>
  );
}
