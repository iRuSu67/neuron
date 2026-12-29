import { useLayoutEffect, useRef } from "react";
import { forward, scratch, type Point, type Run } from "../learning.ts";

const colors = ["#5ee6ff", "#ffae56"];
export function guess(run: Run, epoch: number, point: Point) {
  const z = forward(
    run.net,
    run.history[epoch].w,
    point.x,
    point.y,
    scratch(run.net),
  );
  return Number(z >= 0);
}
function fit(w: number, h: number) {
  return Math.min(w, h) * 0.475;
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
  const yCount = Math.min(92, Math.round(Math.sqrt((12000 * h) / w))),
    xCount = Math.round((yCount * w) / h);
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
  data.forEach(({ x, y, label }) => {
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
    if (wrong) {
      ctx.beginPath();
      ctx.arc(u, v, radius + 2.6, 0, Math.PI * 2);
      ctx.strokeStyle = "#ffffffdb";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  });
  const p = data[selected];
  if (p) {
    ctx.beginPath();
    ctx.arc(
      w / 2 + p.x * scale,
      h / 2 - p.y * scale,
      radius + 8,
      0,
      Math.PI * 2,
    );
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#061321";
    ctx.stroke();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "white";
    ctx.stroke();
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
    const obs = new ResizeObserver(() => update.current());
    obs.observe(ref.current!);
    return () => obs.disconnect();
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
