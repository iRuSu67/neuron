import { drawSheet } from "./sheet";
import { Vector3 } from "three";
import {
  budget,
  density,
  energy,
  project,
  pulses,
  scaleAt,
  visible,
  type Frame,
  type Painter,
} from "./paint.ts";
import type { Wire } from "./anatomy.ts";

// Shared palette for the lightweight projection and the moving highlights.
// The four ramps correspond to the same world coordinates as the GLSL.
const palette = [
  "#0ee9ff",
  "#0dafff",
  "#2684ff",
  "#4861ff",
  "#854cff",
  "#b558ff",
  "#ff891f",
];
function tone(x: number, y: number) {
  if (y < -2.02 && Math.abs(x - 0.23) < 1.19) return 6;
  return Math.max(0, Math.min(5, Math.round((x - 0.3 * y) * 0.73 + 2.5)));
}
function sprite(rgb: string) {
  const image = document.createElement("canvas");
  image.width = image.height = 120;
  const g = image.getContext("2d")!,
    gradient = g.createRadialGradient(60, 60, 0, 60, 60, 60);
  for (const [d, color] of [
    [0, "#ffffff"],
    [0.044, "#f6feff"],
    [0.063, rgb],
    [0.085, rgb + "a0"],
    [0.14, rgb + "62"],
    [0.28, rgb + "20"],
    [0.49, rgb + "0c"],
    [0.75, rgb + "04"],
    [1, rgb + "00"],
  ] as const)
    gradient.addColorStop(d, color);
  g.fillStyle = gradient;
  g.fillRect(0, 0, 120, 120);
  g.fillStyle = rgb + "32";
  g.fillRect(24, 59.6, 72, 0.8);
  g.fillRect(59.6, 39, 0.8, 42);
  return image;
}

export function canvasPaint(
  canvas: HTMLCanvasElement,
  moving: boolean,
): Painter {
  const ctx = canvas.getContext("2d")!;
  const sprites = palette.map(sprite);
  const pt = new Vector3(),
    v = new Vector3();
  function draw(f: Frame) {
    if (f.scene.graph.sheet) return drawSheet(ctx, f, moving);
    const { scene: s, focus, follow } = f;
    ctx.setTransform(f.ratio, 0, 0, f.ratio, 0, 0);
    ctx.clearRect(0, 0, f.width, f.height);
    ctx.globalCompositeOperation = "lighter";
    const area = density(f) * (s.large && f.detail > 1 ? 0.81 : 1);
    function shine(
      p: Vector3,
      brightness: number,
      size: number,
      color: number,
    ) {
      const { x, y, z } = project(f, p, pt);
      if (
        z < 0.14 ||
        x < -160 ||
        y < -160 ||
        x > f.width + 160 ||
        y > f.height + 160
      )
        return;
      const d = size * Math.sqrt(scaleAt(f, z));
      ctx.globalAlpha = Math.min(
        1,
        brightness * Math.max(0.2, Math.min(1, (20 - z) * 0.13)),
      );
      ctx.drawImage(sprites[color], x - d / 2, y - d / 2, d, d);
    }
    if (moving) {
      pulses(f, (p, e, hero) => {
        if (hero) shine(p, 1, 138, 6);
        shine(
          p,
          hero ? 1 : (0.88 * e + 0.16) * (focus ? 0.6 : 1),
          hero ? 73 : (10 + 30 * e) * area,
          hero ? 6 : tone(p.x, p.y),
        );
      });
      return;
    }

    const count = budget(f),
      dim = follow !== null ? 0.28 : focus ? 0.48 : 1;
    function fiber(w: Wire, kind: number) {
      const e = energy(s, w),
        p = w.points;
      const zoom = scaleAt(f, f.camera.position.distanceTo(w.from.p));
      ctx.lineWidth = kind
        ? kind === 2
          ? 2
          : 1.15
        : Math.min(1.75, (0.67 + 0.43 * e) * Math.sqrt(zoom));
      const alpha = kind
        ? kind === 2
          ? 0.97
          : 0.24 + 0.41 * e
        : (0.075 + 0.178 * e + (w.phase > 0.92 ? 0.19 * e : 0)) *
          (0.72 + 0.65 * w.phase) *
          dim *
          (s.large ? 0.66 * area : 1) *
          Math.pow(2200 / count, 0.54);
      // Split long links for color changes, and clip behind the eye.
      const stride = f.detail === 0 ? 4 : 2;
      let color = -1,
        open = false;
      for (let i = 0; i <= 48; i += stride) {
        v.fromArray(p, 3 * i);
        const { x, y, z } = project(f, v, pt);
        if (z < 0.15) {
          open = false;
          continue;
        }
        const c = kind === 2 ? 6 : tone(v.x, v.y);
        if (!open) {
          if (color !== -1) ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(x, y);
          color = c;
          open = true;
          ctx.globalAlpha = Math.min(
            1,
            alpha * Math.max(0.2, Math.min(1, (20 - z) * 0.13)),
          );
          ctx.strokeStyle = palette[c];
        } else {
          ctx.lineTo(x, y);
          if (c !== color && f.detail > 0) {
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.strokeStyle = palette[c];
            color = c;
          }
        }
      }
      if (open) ctx.stroke();
    }
    for (let i = 0; i < count; i++) fiber(s.graph.wires[i], 0);
    if (follow !== null) for (const w of s.route) fiber(w, 2);
    else if (focus) for (const w of s.links) fiber(w, 1);
    for (const layer of s.graph.nodes)
      for (const n of layer) {
        if (!visible(s, n, f.detail)) continue;
        const power = Math.sqrt(s.activity(n)),
          hot = s.isWinning(n);
        const color =
          n.layer === 3 ? 6 : n.layer === 2 ? 5 : tone(n.p.x, n.p.y);
        const radius = hot
          ? 121
          : ((n.layer === 0 ? 24 : 35) + (n.layer === 0 ? 55 : 66) * power) *
            area;
        const gain =
          hot || s.selected === n || (follow !== null && s.path.includes(n))
            ? 1
            : (s.large && n.layer > 0 ? 0.24 * area : 1) * Math.sqrt(dim);
        shine(n.p, gain * (0.55 + power), radius, color);
        if (power > 0.36) shine(n.p, gain * power, radius * 1.43, color);
      }
  }
  return {
    draw,
    dispose: () => {
      sprites.forEach((c) => {
        c.width = c.height = 0;
      });
    },
  };
}
