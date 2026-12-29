import { forward, scratch, type Frame, type Run } from "./learning";
type Unit = { layer: number; index: number };
const cold = [66, 199, 255],
  hot = [255, 129, 69];
type Vertex = { x: number; y: number; h: number; d: number };
export type Pin = Vertex & { index: number; label: number };
const rgb = (color: number[], a: number) =>
  "rgba(" + color.join(",") + "," + a + ")";

// The model is sampled in input space. Keep the camera and height transform
// independent of the current weights so the comparison uses one coordinate system.
export function surface(
  ctx: CanvasRenderingContext2D,
  run: Run,
  f: Frame,
  unit: Unit | null,
  angle: number,
  compact = false,
) {
  const a = scratch(run.net);
  const sample = (x: number, y: number) => {
    const z = forward(run.net, f.w, x, y, a);
    return unit ? Math.tanh(a[unit.layer][unit.index]) : Math.tanh(z / 6);
  };
  const c = Math.cos(angle),
    s = Math.sin(angle);
  function project(x: number, y: number, h: number): Vertex {
    const u = x * c + y * s,
      d = x * s - y * c;
    const scale = 1 / (1 - d * 0.071);
    return {
      x: 500 + u * 313 * scale,
      y:
        (compact ? 318 : 308) +
        (d * 105 - h * 93) * scale * (compact ? 0.79 : 1),
      h,
      d,
    };
  }
  const n = 54;
  const grid = Array.from({ length: n + 1 }, (_, j) =>
    Array.from({ length: n + 1 }, (_, i) => {
      const x = ((2 * i) / n - 1) * (s < 0 ? -1 : 1),
        y = (1 - (2 * j) / n) * (c < 0 ? -1 : 1);
      return project(x, y, sample(x, y));
    }),
  );
  const pinHeight = compact ? 14 : 13;
  const pins: Pin[] = run.data
    .map(({ x, y, label }, index) => {
      const p = project(x, y, sample(x, y));
      return { ...p, y: p.y - pinHeight, index, label };
    })
    .sort((a, b) => a.d - b.d);
  ctx.save();
  ctx.setTransform(
    ctx.canvas.width / 1000,
    0,
    0,
    ctx.canvas.height / 620,
    0,
    0,
  );
  ctx.clearRect(0, 0, 1000, 620);
  // A faint coordinate plane, with an edge scale at a constant input interval.
  const floor = (x: number, y: number) => project(x, y, -1.13);
  function line(from: Vertex, to: Vertex) {
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
  }
  ctx.lineWidth = 1;
  for (let i = 0; i <= 20; i++) {
    const u = i * 0.1 - 1;
    ctx.strokeStyle =
      i % 10 === 0 ? "#4b688590" : i % 5 === 0 ? "#42638687" : "#41688e44";
    ctx.beginPath();
    line(floor(-1, u), floor(1, u));
    line(floor(u, -1), floor(u, 1));
    ctx.stroke();
  }
  ctx.lineWidth = 1.15;
  ctx.strokeStyle = "#8dadce91";
  ctx.beginPath();
  const frontX = Math.sign(s) || 1,
    frontY = -Math.sign(c) || -1;
  for (let i = 0; i <= 40; i++) {
    const u = i / 20 - 1;
    const mark = i % 10 === 0 ? 0.055 : 0.02;
    line(floor(u, frontY), floor(u, frontY * (1 + mark)));
    line(floor(frontX, u), floor(frontX * (1 + mark), u));
  }
  ctx.stroke();
  if (!compact) {
    ctx.fillStyle = "#98b2ca";
    ctx.textAlign = "center";
    ctx.font = "16px Mono";
    const X = floor(0, frontY * 1.12),
      Y = floor(frontX * 1.12, 0);
    ctx.fillText("x", X.x, X.y + 8);
    ctx.fillText("y", Y.x, Y.y + 8);
  }
  // A point is anchored at the exact prediction, independent of mesh density.
  function pin(p: Pin) {
    const col = p.label ? hot : cold;
    const rad = (compact ? 7.3 : 5.3) * (1 + p.d * 0.06);
    ctx.strokeStyle = "#f1f8ff9c";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y + rad);
    ctx.lineTo(p.x, p.y + pinHeight);
    ctx.stroke();
    const halo = ctx.createRadialGradient(
      p.x,
      p.y,
      rad * 0.55,
      p.x,
      p.y,
      rad * 3.5,
    );
    halo.addColorStop(0, rgb(col, 0.44));
    halo.addColorStop(1, rgb(col, 0));
    ctx.fillStyle = halo;
    ctx.fillRect(p.x - rad * 3.5, p.y - rad * 3.5, rad * 7, rad * 7);
    ctx.beginPath();
    if (p.label)
      ctx.roundRect(
        p.x - rad * 0.9,
        p.y - rad * 0.9,
        rad * 1.8,
        rad * 1.8,
        1.6,
      );
    else ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
    ctx.fillStyle = p.label ? "#ff8745" : "#50ceff";
    ctx.fill();
    ctx.lineWidth = 1.7;
    ctx.strokeStyle = p.label ? "#fff1d8" : "#e2fcff";
    ctx.stroke();
  }
  // Sort both the surface and the samples along the same camera axis.
  const cells = [];
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) cells.push({ i, j, d: grid[j][i].d });
  cells.sort((a, b) => a.d - b.d);
  let k = 0;
  for (const { i, j, d } of cells) {
    while (k < pins.length && pins[k].d < d - 0.04) pin(pins[k++]);
    const p = grid[j][i],
      q = grid[j][i + 1],
      r = grid[j + 1][i + 1],
      t = grid[j + 1][i];
    const h = (p.h + q.h + r.h + t.h) / 4,
      mag = Math.abs(h);
    const mx = (Math.tanh(h * 6) + 1) / 2;
    const slope = p.h - r.h;
    const light = Math.min(
      1,
      0.16 +
        mag * 0.52 +
        Math.max(0, slope) * 0.85 +
        Math.abs(q.h - t.h) * 0.35,
    );
    const red = 5 + light * (13 + mx * 212),
      green = 15 + light * (93 - mx * 44),
      blue = 30 + light * (180 - mx * 177);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(q.x, q.y);
    ctx.lineTo(r.x, r.y);
    ctx.lineTo(t.x, t.y);
    ctx.closePath();
    ctx.fillStyle =
      "rgb(" +
      Math.round(red) +
      "," +
      Math.round(green) +
      "," +
      Math.round(blue) +
      ")";
    ctx.fill();
    ctx.lineWidth = 1.35;
    ctx.strokeStyle = ctx.fillStyle;
    ctx.stroke();
    const highlight = Math.min(
      0.95,
      0.39 + 0.2 * mag + 0.43 * Math.abs(q.h - t.h) + 0.6 * Math.abs(p.h - r.h),
    );
    ctx.lineWidth = 1.03;
    ctx.strokeStyle =
      h > 0 ? rgb([255, 151, 79], highlight) : rgb([75, 191, 255], highlight);
    ctx.beginPath();
    ctx.moveTo(t.x, t.y);
    ctx.lineTo(p.x, p.y);
    ctx.lineTo(q.x, q.y);
    ctx.stroke();

    // Trace the actual zero crossing rather than coloring a whole cell.
    if (Math.min(p.h, q.h, r.h, t.h) < 0 && Math.max(p.h, q.h, r.h, t.h) >= 0) {
      const corners = [p, q, r, t, p];
      let drawing = false;
      ctx.beginPath();
      for (let z = 1; z < 5; z++) {
        const a = corners[z - 1],
          b = corners[z];
        if (a.h < 0 === b.h < 0) continue;
        const fraction = a.h / (a.h - b.h);
        const x = a.x + (b.x - a.x) * fraction,
          y = a.y + (b.y - a.y) * fraction;
        if (drawing) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
        drawing = !drawing;
      }
      ctx.lineWidth = 2.1;
      ctx.strokeStyle = "#fff4d0";
      ctx.stroke();
    }
  }
  while (k < pins.length) pin(pins[k++]);
  ctx.restore();
  return pins;
}
