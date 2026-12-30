import { useLayoutEffect, useRef } from "react";
import { forward, scratch, type Point, type Run } from "../learning.ts";

const colors = ["#5ee6ff", "#ffae56"];
function fit(w: number, h: number) {
  return Math.min(w, h) * 0.48;
}

// Sample the decision surface in a small buffer. Points and predictions below
// are always evaluated at their exact coordinates, independent of this grid.
function paint(
  canvas: HTMLCanvasElement,
  grid: HTMLCanvasElement,
  run: Run,
  epoch: number,
  data: Point[],
  selected: number,
) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight,
    scale = fit(w, h);
  if (!w || !h) return;
  const dpr = Math.min(2, devicePixelRatio);
  if (
    canvas.width !== Math.round(w * dpr) ||
    canvas.height !== Math.round(h * dpr)
  ) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext("2d")!,
    g = grid.getContext("2d")!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // Cap evaluations on ultrawide displays. Resolution affects the backdrop only.
  // Layout can briefly report one CSS pixel during route or size changes.
  // Every boundary cell still needs two samples along each axis.
  const yCount = Math.max(
      2,
      Math.min(92, Math.round(Math.sqrt((12000 * h) / w))),
    ),
    xCount = Math.max(2, Math.min(320, Math.round((yCount * w) / h)));
  if (grid.width !== xCount || grid.height !== yCount) {
    grid.width = xCount;
    grid.height = yCount;
  }
  const img = g.createImageData(xCount, yCount),
    a = scratch(run.net),
    weights = run.history[epoch].w;
  const values = new Float64Array(xCount * yCount);
  for (let j = 0; j < yCount; j++)
    for (let i = 0; i < xCount; i++) {
      const z = forward(
        run.net,
        weights,
        (((i + 0.5) / xCount - 0.5) * w) / scale,
        ((0.5 - (j + 0.5) / yCount) * h) / scale,
        a,
      );
      const l = j * xCount + i,
        t = Math.tanh(z * 2.3),
        intensity = 0.5 + 0.5 * Math.abs(t);
      values[l] = z;
      const k = l * 4;
      img.data[k] = z < 0 ? 10 : 56 + 86 * intensity;
      img.data[k + 1] = z < 0 ? 36 + 49 * intensity : 31 + 37 * intensity;
      img.data[k + 2] = z < 0 ? 56 + 73 * intensity : 25 + 9 * intensity;
      img.data[k + 3] = 255;
    }
  g.putImageData(img, 0, 0);
  ctx.drawImage(grid, 0, 0, w, h);
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.lineWidth = 1;
  ctx.strokeStyle = "#d7ecff18";
  ctx.beginPath();
  for (let i = -12; i <= 12; i++) {
    const v = (i * scale) / 5;
    ctx.moveTo(v, -h);
    ctx.lineTo(v, h);
    ctx.moveTo(-w, v);
    ctx.lineTo(w, v);
  }
  ctx.stroke();
  ctx.restore();
  // Linear interpolation of zero crossings on each cell edge.
  ctx.beginPath();
  for (let y = 0; y < yCount - 1; y++)
    for (let x = 0; x < xCount - 1; x++) {
      const l = y * xCount + x,
        p = values[l],
        q = values[l + 1],
        r = values[l + xCount + 1],
        s = values[l + xCount];
      if (p >= 0 === q >= 0 && q >= 0 === r >= 0 && r >= 0 === s >= 0) continue;
      let pen = false;
      const edge = (i: number, j: number) => {
        ctx[pen ? "lineTo" : "moveTo"](
          ((x + i + 0.5) * w) / xCount,
          ((y + j + 0.5) * h) / yCount,
        );
        pen = !pen;
      };
      if (p >= 0 !== q >= 0) edge(p / (p - q), 0);
      if (q >= 0 !== r >= 0) edge(1, q / (q - r));
      if (s >= 0 !== r >= 0) edge(s / (s - r), 1);
      if (p >= 0 !== s >= 0) edge(0, p / (p - s));
    }
  ctx.strokeStyle = "#ebf8ff";
  ctx.shadowColor = "#fff";
  ctx.shadowBlur = 7;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.shadowBlur = 0;
  const radius =
    Math.min(6, Math.max(3.3, scale / 37)) * (data.length > 128 ? 0.8 : 1);
  if (
    run.config.shape === "XOR" &&
    !run.config.widths.length &&
    epoch === 100
  ) {
    // The two same-label diagonals intersect, so a single straight cut
    // cannot isolate both pairs. Join real points near each corner centre.
    for (const label of [0, 1]) {
      const pair = [-1, 1].map((sign) => {
        const d = (p: Point) =>
          Math.hypot(p.x - 0.52 * sign, p.y - 0.52 * sign * (label ? 1 : -1));
        return data
          .filter((p) => p.label === label && p.x * sign > 0)
          .reduce((best, p) => (d(p) < d(best) ? p : best));
      });
      ctx.beginPath();
      ctx.setLineDash([5, 3]);
      pair.forEach((p) => ctx.lineTo(w / 2 + p.x * scale, h / 2 - p.y * scale));
      ctx.lineWidth = 3;
      ctx.strokeStyle = colors[label];
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  data.forEach(({ x, y, label }, i) => {
    const u = w / 2 + x * scale,
      v = h / 2 - y * scale;
    const wrong = Number(forward(run.net, weights, x, y, a) >= 0) !== label;
    ctx.beginPath();
    if (label)
      ctx.roundRect(u - radius, v - radius, radius * 2, radius * 2, 1.4);
    else ctx.arc(u, v, radius, 0, Math.PI * 2);
    ctx.strokeStyle = "#071526";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = colors[label];
    ctx.fill();
    if (wrong && i !== selected) {
      ctx.beginPath();
      ctx.arc(u, v, radius + 2.6, 0, Math.PI * 2);
      ctx.strokeStyle = "#ffffffb8";
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  });
  const p = data[selected];
  if (p) {
    const x = w / 2 + p.x * scale,
      y = h / 2 - p.y * scale;
    const r = radius + 7;
    const actual = Number(forward(run.net, weights, p.x, p.y, a) >= 0);
    const label = (actual === p.label ? "✓ " : "× ") + "#" + (selected + 1);
    ctx.font = "bold 13px Manrope, sans-serif";
    const width = ctx.measureText(label).width + 16;
    // Keep the annotation close without hiding neighbouring examples,
    // especially in the dense fresh set on a narrow phone.
    let end = w - width - 7,
      dy = 0,
      cost = Infinity;
    for (const sign of [x < w / 2 ? -1 : 1, x < w / 2 ? 1 : -1]) {
      const space = (sign < 0 ? x : w - x) - width - 7;
      if (space < 39) continue;
      for (const distance of [
        Math.min(space, 51),
        Math.min(space, 103),
        Math.min(space, 178),
      ]) {
        for (const offset of [-23, 23, -48, 48]) {
          if (y + offset < 15 || y + offset > h - 15) continue;
          const u = x + distance * sign;
          let penalty = distance + Math.abs(offset) * 0.55;
          for (const q of data) {
            const dx = sign * (w / 2 + q.x * scale - u);
            if (
              dx >= -6 &&
              dx <= width + 6 &&
              Math.abs(h / 2 - q.y * scale - y - offset) < 19
            )
              penalty += 200;
          }
          if (penalty < cost) {
            end = u;
            dy = offset;
            cost = penalty;
          }
        }
      }
    }
    const right = end > x,
      direction = right ? 1 : -1;
    ctx.beginPath();
    ctx.moveTo(x + direction * r, y);
    ctx.lineTo(x + direction * (r + 7), y);
    ctx.lineTo(x + direction * (r + 23), y + dy);
    ctx.lineTo(end, y + dy);
    ctx.moveTo(x + r, y);
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#071523";
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "white";
    ctx.stroke();
    // Bring the exact selected example back above any overlapping points.
    ctx.beginPath();
    if (p.label)
      ctx.roundRect(
        x - radius - 1,
        y - radius - 1,
        2 * radius + 2,
        2 * radius + 2,
        1,
      );
    else ctx.arc(x, y, radius + 1, 0, Math.PI * 2);
    ctx.strokeStyle = "#071523";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = colors[p.label];
    ctx.fill();
    const left = right ? end : end - width;
    ctx.fillStyle = "#071523";
    ctx.beginPath();
    ctx.roundRect(left, y + dy - 13, width, 26, 6);
    ctx.fill();
    ctx.fillStyle = "white";
    ctx.textAlign = "center";
    ctx.fillText(label, left + width / 2, y + dy + 4.5);
  }
}
export function Boundary({
  run,
  epoch,
  data,
  selected,
  select,
}: {
  run: Run;
  epoch: number;
  data: Point[];
  selected: number;
  select: (i: number) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const buffer = useRef<HTMLCanvasElement | null>(null);
  const update = useRef<() => void>(() => {});
  useLayoutEffect(() => {
    const canvas = ref.current!;
    const grid = (buffer.current ??= document.createElement("canvas"));
    update.current = () => paint(canvas, grid, run, epoch, data, selected);
    update.current();
  }, [run, epoch, data, selected]);
  useLayoutEffect(() => {
    const resize = () => {
      if (!document.hidden) update.current();
    };
    const obs = new ResizeObserver(resize);
    obs.observe(ref.current!);
    document.addEventListener("visibilitychange", resize);
    return () => {
      obs.disconnect();
      document.removeEventListener("visibilitychange", resize);
    };
  }, []);
  return (
    <canvas
      ref={ref}
      tabIndex={0}
      aria-label="Prediction map. Select a point or use the arrow keys to inspect it."
      aria-describedby="point-reading"
      onKeyDown={(e) => {
        const d = ["ArrowLeft", "ArrowDown"].includes(e.key)
          ? -1
          : ["ArrowRight", "ArrowUp"].includes(e.key)
            ? 1
            : 0;
        if (d) {
          e.preventDefault();
          select(
            selected === -1
              ? d > 0
                ? 0
                : data.length - 1
              : (selected + d + data.length) % data.length,
          );
        }
      }}
      onClick={(e) => {
        const { left, top, width, height } =
            e.currentTarget.getBoundingClientRect(),
          scale = fit(width, height);
        const distance = (p: Point) =>
          Math.hypot(
            e.clientX - left - width / 2 - p.x * scale,
            e.clientY - top - height / 2 + p.y * scale,
          );
        select(
          data.reduce(
            (best, p, i) => (distance(p) < distance(data[best]) ? i : best),
            0,
          ),
        );
      }}
    />
  );
}
