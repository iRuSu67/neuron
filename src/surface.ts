import { forward, scratch, type Frame, type Run } from "./learning";
type Unit = { layer: number; index: number };
// Transform the input plane about its vertical axis. Use a fixed, monotone
// mapping for height so training steps can be visually compared.
export function surface(
  ctx: CanvasRenderingContext2D,
  run: Run,
  f: Frame,
  unit: Unit | null,
  angle: number,
) {
  const a = scratch(run.net);
  const sample = (x: number, y: number) => {
    const z = forward(run.net, f.w, x, y, a);
    return unit ? Math.tanh(a[unit.layer][unit.index]) : Math.tanh(z / 6);
  };
  const c = Math.cos(angle),
    s = Math.sin(angle);
  function project(x: number, y: number, h: number) {
    const u = x * c + y * s,
      d = x * s - y * c,
      scale = 1 / (1 - d * 0.077);
    return {
      x: 500 + u * 334 * scale,
      y: 287 + (d * 119 - h * 92) * scale,
      d,
      h,
    };
  }
  const track = (x: number, y: number) => {
    const p = project(x, y, -1.04);
    ctx.lineTo(p.x, p.y);
  };
  ctx.clearRect(0, 0, 1000, 620);
  ctx.lineWidth = 1.25;
  ctx.strokeStyle = "#25405b";
  for (let i = 0; i <= 10; i++) {
    const u = i * 0.2 - 1;
    ctx.beginPath();
    track(-1, u);
    track(1, u);
    ctx.stroke();
    ctx.beginPath();
    track(u, -1);
    track(u, 1);
    ctx.stroke();
  }
  const n = 54;
  const grid = Array.from({ length: n + 1 }, (_, j) =>
    Array.from({ length: n + 1 }, (_, i) => {
      const x = ((2 * i) / n - 1) * (s < 0 ? -1 : 1),
        y = (1 - (2 * j) / n) * (c < 0 ? -1 : 1);
      return project(x, y, sample(x, y));
    }),
  );
  const pins = run.data
    .map((p) => ({ ...project(p.x, p.y, sample(p.x, p.y)), label: p.label }))
    .sort((a, b) => a.d - b.d);
  function pin(p: (typeof pins)[number]) {
    const y = p.y - 16;
    ctx.strokeStyle = "#d7efff9c";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x, y);
    ctx.stroke();
    ctx.beginPath();
    if (p.label) ctx.roundRect(p.x - 5, y - 5, 10, 10, 2);
    else ctx.arc(p.x, y, 5.4, 0, Math.PI * 2);
    ctx.fillStyle = p.label ? "#ffb15c" : "#65f7ff";
    ctx.fill();
    ctx.strokeStyle = "#f6fdff";
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  // Both grid indices increase toward the camera. Sort the strips by
  // depth to interleave data markers with the opaque mesh.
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
    const h = (p.h + q.h + r.h + t.h) / 4;
    const light = Math.min(
      1,
      0.2 +
        Math.abs(h) * 0.47 +
        (p.h - r.h) * 0.27 +
        Math.abs(p.h - r.h) * 0.32,
    );
    const mix = (Math.tanh(h * 7) + 1) / 2;
    const rgb = [4 + 208 * mix, 127 - 45 * mix, 169 - 138 * mix];
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(q.x, q.y);
    ctx.lineTo(r.x, r.y);
    ctx.lineTo(t.x, t.y);
    ctx.closePath();
    ctx.fillStyle =
      "rgb(" +
      rgb.map((v, i) => Math.round(v * light + 12 + i * 7)).join(",") +
      ")";
    ctx.fill();
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.strokeStyle =
      Math.abs(h) < 0.08 ? "#d5ceff9a" : h > 0 ? "#ffb874a6" : "#64e9ffa6";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(t.x, t.y);
    ctx.lineTo(p.x, p.y);
    ctx.lineTo(q.x, q.y);
    ctx.stroke();
  }
  while (k < pins.length) pin(pins[k++]);
}
