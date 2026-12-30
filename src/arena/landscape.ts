import {
  DENSITY,
  random,
  ground,
  training,
  type Course,
  type Walker,
} from "./physics.ts";
import { walker } from "./walker.ts";
import type { Session } from "./session.ts";

type Pen = CanvasRenderingContext2D;
const tau = 2 * Math.PI;
function polygon(p: Pen, color: string, ...points: number[]) {
  p.beginPath();
  for (let i = 0; i < points.length; i += 2) p.lineTo(points[i], points[i + 1]);
  p.closePath();
  p.fillStyle = color;
  p.fill();
}
function haze(p: Pen, x: number, y: number, r: number, color: string) {
  const gradient = p.createRadialGradient(x, y, 0, x, y, r);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, color.slice(0, 7) + "00");
  p.fillStyle = gradient;
  p.fillRect(x - r, y - r, 2 * r, 2 * r);
}

function sky(p: Pen, w: number, h: number) {
  const rng = random(7439);
  const grad = p.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, "#070f20");
  grad.addColorStop(0.36, "#193854");
  grad.addColorStop(0.68, "#407489");
  grad.addColorStop(0.87, "#81b1bb");
  grad.addColorStop(1, "#f4d6b1");
  p.fillStyle = grad;
  p.fillRect(0, 0, w, h);
  const x = w * 0.815,
    y = h * (w < h * 2.2 ? 0.382 : 0.403),
    r = Math.min(h * 0.212, w * 0.098);
  haze(p, x + r, y + r, 3.5 * r, "#fca46968");
  haze(p, 0.26 * w, 0.74 * h, h * 0.63, "#52d2da4a");
  for (let i = 0; i < w * 0.65; i++) {
    const sx = rng() * w,
      sy = rng() * h * 0.7;
    p.fillStyle = "rgba(223,252,253," + rng() * 0.74 + ")";
    const size = 0.2 + rng() ** 5 * 1.45;
    p.fillRect(sx, sy, size, size);
    if (size > 1.3) haze(p, sx, sy, 4, "#b5e7fc65");
  }
  for (let i = 0; i < 3; i++) {
    const tx = rng() * w,
      ty = (0.13 + rng() * 0.33) * h;
    polygon(p, "#bfd4e392", tx, ty, tx + 65, ty - 19, tx + 2, ty + 0.6);
  }
  p.save();
  p.translate(x, y);
  p.rotate(-0.34);
  p.scale(r, r);
  function rings(front: boolean) {
    for (let i = 0; i < 52; i++) {
      const d = 1.26 + i * 0.023;
      if ((i > 7 && i < 11) || (i > 32 && i < 45)) continue;
      p.lineWidth = i === 49 ? 0.012 : 0.021;
      p.strokeStyle =
        "rgba(255,212,170," + (rng() * 0.19 + (i > 45 ? 0.11 : 0.04)) + ")";
      p.beginPath();
      p.ellipse(
        0,
        0,
        d,
        d * 0.149,
        0,
        front ? 0 : Math.PI,
        front ? Math.PI : tau,
      );
      p.stroke();
    }
  }
  rings(false);
  p.save();
  p.beginPath();
  p.arc(0, 0, 1, 0, tau);
  p.clip();
  const sphere = p.createRadialGradient(-0.55, 0.33, 0, -0.43, 0.22, 1.55);
  sphere.addColorStop(0, "#173249");
  sphere.addColorStop(0.54, "#263b54");
  sphere.addColorStop(0.72, "#705869");
  sphere.addColorStop(0.86, "#da8b6b");
  sphere.addColorStop(0.955, "#ffd6a2");
  sphere.addColorStop(1, "#fff4c7");
  p.fillStyle = sphere;
  p.fillRect(-1, -1, 2, 2);
  for (let i = 0; i < 112; i++) {
    const v = rng() * 2 - 1;
    p.strokeStyle = i % 3 ? "#171e3822" : "#ffdfbf16";
    p.lineWidth = rng() ** 4 * 0.07 + 0.005;
    p.beginPath();
    p.ellipse(0, v - 0.2, 1.9, 0.23, 0, 0, Math.PI);
    p.stroke();
  }
  p.restore();
  p.beginPath();
  p.arc(0, 0, 1, 3.72, 6.59);
  p.lineWidth = 0.015;
  p.strokeStyle = "#ffe9bfac";
  p.stroke();
  rings(true);
  p.restore();
  haze(p, x + r * 0.84, y - r * 0.57, r * 0.58, "#ffbc7244");
  // Windblown horizontal haze over the lower limb of the planet.
  for (let i = 0; i < 145; i++) {
    const a = rng() * w,
      b = h * (0.43 + rng() * 0.56);
    const length = (0.04 + rng() * 0.25) * w;
    polygon(
      p,
      i % 3 ? "#fdd0aa0f" : "#c8effb14",
      a - length,
      b + 2,
      a,
      b - rng() * 4,
      a + length * 0.2,
      b,
      a + length,
      b - 3,
      a,
      b + 2,
    );
  }
}

// A repeatable strip of folded rock faces. Generate each ridge once, then move
// whole layers at different fractions of camera travel.
function ridge(p: Pen, w: number, h: number, near: boolean) {
  const rng = random(near ? 53 : 8);
  const q = near
    ? [0.61, 0.73, 0.55, 0.72, 0.84, 0.76, 0.81, 0.9, 0.73, 0.77, 0.71, 0.61]
    : [0.53, 0.6, 0.48, 0.35, 0.53, 0.62, 0.65, 0.72, 0.68, 0.58, 0.61, 0.53];
  const scale = w / (q.length - 1);
  // Subdivide a few broad faces. Neighbours share both the ridge and the toe
  // of the fold so the peaks have continuous slopes rather than pickets.
  const ridge: number[][] = [];
  const n = near ? 6 : 9;
  for (let i = 0; i < q.length - 1; i++) {
    const v = q[i],
      next = q[i + 1];
    for (let k = 0; k < n; k++) {
      const t = (k + (k ? (rng() - 0.5) * 0.83 : 0)) / n;
      const a = (i + t) * scale;
      const rough = k ? (rng() - 0.5) * 0.057 : 0;
      const b = (v + (next - v) * t + rough) * h;
      const u = a + scale * ((next > v ? -0.52 : 0.42) + (rng() - 0.5) * 0.85);
      ridge.push([a, b, u, Math.min(h, b + h * (0.11 + rng() * 0.3))]);
    }
  }
  ridge.push([w, q[0] * h, w, h]);
  p.fillStyle = near ? "#27465e" : "#527289";
  p.beginPath();
  p.moveTo(0, h);
  for (const v of ridge) p.lineTo(v[0], v[1]);
  p.lineTo(w, h);
  p.closePath();
  p.fill();
  p.save();
  p.clip();
  for (let i = 1; i < ridge.length; i++) {
    const [a, b, u, z] = ridge[i];
    const [x, y, j, k] = ridge[i - 1];
    const bright = b > y;
    const tint = bright
      ? near
        ? "#61829984"
        : "#bcccd580"
      : near
        ? "#10294285"
        : "#203b5573";
    const shift = (rng() - 0.5) * scale * 0.63;
    const v = (z + k) * 0.5;
    const cx = (a + x) * 0.5,
      cy = (y + b) * 0.5;
    const mx = (u + j) * 0.5 + shift;
    polygon(p, tint, x, y, a, b, u, z, mx, v, j, k);
    polygon(p, near ? "#0e273d4a" : "#2b41583d", x, y, cx, cy, mx, v, j, k);
    if (bright && !near) {
      const snow = rng() * 0.26;
      polygon(
        p,
        "#fff0d89c",
        x,
        y,
        a,
        b,
        a + (u - a) * snow,
        b + (z - b) * snow,
        cx,
        cy + 1,
        x + (j - x) * 0.15,
        y + (k - y) * 0.15,
      );
    }
  }
  const fog = p.createLinearGradient(0, h * 0.37, 0, h);
  fog.addColorStop(0, "#467e9600");
  fog.addColorStop(near ? 0.55 : 0.4, near ? "#6286a148" : "#8099aa6a");
  fog.addColorStop(1, near ? "#80b8beef" : "#c6dad9");
  p.fillStyle = fog;
  p.fillRect(0, 0, w, h);
  p.restore();
}

function relays(p: Pen, w: number, h: number) {
  const rng = random(869);
  const dark = "#112b3e";
  p.fillStyle = dark;
  for (let i = 0; i < w * 0.075; i++) {
    const x = rng() * w,
      y = h * (0.968 - rng() ** 3 * 0.119);
    p.fillStyle = dark;
    p.fillRect(x, y, rng() * 0.023 * w + 4, h - y);
    p.fillRect(x + 2, y - rng() * 10, 1, 14);
    p.fillStyle = "#ffc684bd";
    p.fillRect(x + 2, y + 4, rng() * 5, 1.4);
  }
  for (const [tx, ty, scale] of [
    [0.091, 0.51, 1.2],
    [0.203, 0.76, 0.62],
    [0.84, 0.77, 0.51],
    [0.932, 0.55, 1],
  ]) {
    p.save();
    p.translate(tx * w, ty * h);
    const s = Math.min(h / 310, w / 680) * scale;
    p.scale(s, s);
    for (const side of [-1, 1]) {
      p.save();
      p.scale(side, 1);
      polygon(p, dark, 2, 10, 6, 30, 8, 71, 22, 169, 10, 171, 3, 79);
      polygon(p, dark, 2, 58, 14, 52, 12, 69, 0, 82);
      p.fillStyle = dark;
      p.fillRect(1, 0, 1.6, 89);
      p.fillRect(6, 13, 1, 40);
      p.fillRect(-1, 36, 10, 13);
      p.fillStyle = "#709ba8";
      p.fillRect(2, 69, 3, 7);
      p.fillStyle = "#ffab57";
      p.fillRect(1, 29, 4, 2.5);
      p.restore();
    }
    p.fillStyle = "#ffd888";
    p.fillRect(-1.5, -1, 3, 2.5);
    haze(p, 0, 0, 9, "#ff903d8c");
    p.restore();
  }
  p.strokeStyle = dark;
  p.lineWidth = 1;
  for (let i = 0; i < 2; i++) {
    p.beginPath();
    p.moveTo(0, h * 0.68 + i * 6);
    p.quadraticCurveTo(w * 0.047, h * 0.712, w * 0.091, h * 0.633 + i * 6);
    p.quadraticCurveTo(
      w * 0.142,
      h * 0.85 + i * 20,
      w * 0.203,
      h * 0.79 + i * 6,
    );
    p.quadraticCurveTo(w * 0.29, h * 0.95, w * 0.5, h * 1.06);
    p.moveTo(w * 0.65, h);
    p.quadraticCurveTo(w * 0.78, h * 0.9, w * 0.84, h * 0.83 + i * 3);
    p.quadraticCurveTo(
      w * 0.898,
      h * 0.83 + i * 21,
      w * 0.932,
      h * 0.689 + i * 6,
    );
    p.quadraticCurveTo(w * 0.976, h * 0.77, w, h * 0.78 + i * 5);
    p.stroke();
  }
}

// The elevated lane is a bridge. Its supports belong to the far course.
function bridge(p: Pen, c: Course, left: number, right: number) {
  for (let m = Math.floor(left) - 1; m <= right + 1; m++) {
    const y = -ground(c, m) + 0.24,
      end = -ground(c, m + 1) + 0.24;
    polygon(p, "#0d2135", m, y, m + 1, end, m + 1, end + 0.06, m, y + 0.06);
    polygon(
      p,
      "#62859a",
      m,
      y + 0.06,
      m + 1,
      end + 0.06,
      m + 1,
      end + 0.073,
      m,
      y + 0.073,
    );
    if (m % 3 === 0) {
      polygon(
        p,
        "#172e42",
        m - 0.11,
        y,
        m + 0.11,
        y,
        m + 0.07,
        2.5,
        m - 0.07,
        2.5,
      );
      polygon(
        p,
        "#233c51",
        m - 0.54,
        y,
        m - 0.37,
        y,
        m + 0.1,
        y + 0.6,
        m + 0.1,
        y + 0.86,
      );
      polygon(
        p,
        "#233c51",
        m + 0.54,
        y,
        m + 0.37,
        y,
        m - 0.1,
        y + 0.6,
        m - 0.1,
        y + 0.86,
      );
      p.fillStyle = "#7392a380";
      p.fillRect(m + 0.07, y + 0.28, 0.024, 1.8);
      p.fillStyle = "#ffb977bb";
      p.fillRect(m - 0.046, y + 0.12, 0.092, 0.025);
    }
  }
}

function track(
  p: Pen,
  c: Course,
  left: number,
  width: number,
  scale: number,
  depth: number,
  back: boolean,
) {
  // The visible running edge and collision test use exactly the same profile.
  const right = left + width / scale;
  if (back) bridge(p, c, left, right);
  const start = Math.floor(left * DENSITY),
    end = Math.ceil(right * DENSITY);
  p.beginPath();
  for (let i = start; i <= end; i++)
    p.lineTo(i / DENSITY, -ground(c, i / DENSITY));
  p.lineWidth = 2.8 / scale;
  p.strokeStyle = "#9dbec8";
  p.stroke();
  if (back) {
    for (let i = end; i >= start; i--)
      p.lineTo(i / DENSITY, -ground(c, i / DENSITY) + 0.26);
  } else {
    p.lineTo(right + 1, depth + 1);
    p.lineTo(left - 1, depth + 1);
  }
  const top = p.createLinearGradient(0, -0.09, 0, depth);
  top.addColorStop(0, back ? "#192f45" : "#243d4d");
  top.addColorStop(0.43, back ? "#1c384e" : "#0d1b2c");
  top.addColorStop(1, back ? "#548294" : "#060d1a");
  p.fillStyle = top;
  p.fill();
  p.save();
  p.clip();
  // Batch gravel by fill. Long shots need fewer subpixel details.
  const gravel = [new Path2D(), new Path2D()];
  const stones = scale < 60 ? 9 : 22;
  for (let m = Math.floor(left) - 1; m <= right + 1; m++) {
    const rng = random(m + 8394);
    const y = -ground(c, m);
    for (let i = 0; i < stones; i++) {
      const x = m + rng(),
        a = -ground(c, x) + rng() ** 3 * depth;
      const size = (a + 0.02 > y + 0.15 ? 0.105 : 0.032) * rng();
      const path = gravel[i % 3 === 0 ? 0 : 1];
      path.moveTo(x - size, a + 0.013);
      path.lineTo(x, a - size * 0.21);
      path.lineTo(x + size * 2, a - size * 0.56);
      path.lineTo(x + size * 0.72, a + size * 0.35);
      path.closePath();
    }
  }
  p.fillStyle = "#86b1b42b";
  p.fill(gravel[0]);
  p.fillStyle = "#020c1c55";
  p.fill(gravel[1]);
  p.restore();
  const step = scale > 70 ? 1 : scale > 34 ? 2 : 4;
  for (let m = Math.floor(left) - 1; m <= right + 1; m++) {
    const y = -ground(c, m);
    for (let i = 0; i < 10; i++) {
      const x = m + i * 0.1;
      p.fillStyle = i === 0 ? "#f6dfb6c9" : "#a3d6e680";
      p.fillRect(x, -ground(c, x), 1.4 / scale, i === 0 ? 0.085 : 0.035);
    }
    if (m >= 0 && m % step === 0) {
      p.save();
      p.translate(m, y);
      p.scale(1 / scale, 1 / scale);
      p.font = (scale < 80 ? "11" : "13") + "px Mono, monospace";
      p.textAlign = "center";
      const baseLine = 0.065 * scale + 12;
      p.fillStyle = m === 0 ? "#061321" : "#071423ab";
      p.fillRect(m === 0 ? -30 : -16, baseLine - 11, m === 0 ? 60 : 32, 15);
      p.fillStyle = "#f5fcff";
      p.fillText(m === 0 ? "Start →" : m + " m", 0, baseLine);
      p.restore();
    }
  }
}

export function scene(canvas: HTMLCanvasElement) {
  const p = canvas.getContext("2d", { alpha: false })!;
  let layers: HTMLCanvasElement[] = [];
  let width = 0,
    height = 0,
    dpr = 0,
    dual = false;
  function rebuild(w: number, h: number, r: number, pair: boolean) {
    width = w;
    height = h;
    dpr = r;
    dual = pair;
    canvas.width = Math.round(w * r);
    canvas.height = Math.round(h * r);
    p.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
    const horizon = h * (pair ? 0.485 : 0.743);
    layers = [
      sky,
      (g: Pen, a: number, b: number) => ridge(g, a, b, false),
      (g: Pen, a: number, b: number) => ridge(g, a, b, true),
      relays,
    ].map((draw) => {
      const tile = document.createElement("canvas");
      tile.width = canvas.width;
      tile.height = Math.ceil((horizon + 5) * r);
      const g = tile.getContext("2d")!;
      g.scale(r, r);
      draw(g, w, horizon + 5);
      return tile;
    });
  }
  function draw(session: Session) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      match = session.match,
      pair =
        match?.runners ??
        (session.replay?.comparison ? session.replay.walkers : null);
    if (w <= 0 || h <= 0) return;
    const r = Math.max(
      1,
      Math.min(2, window.devicePixelRatio, Math.sqrt(1120000 / (w * h))),
    );
    if (w !== width || h !== height || dpr !== r || dual !== !!pair)
      rebuild(w, h, r, !!pair);
    const [a, b] = pair ?? [session.subject, undefined];
    const course = match?.course ?? training;
    const center = b ? (a.x + b.x) / 2 : a.x;
    // Leave room for the raised tail and forebody during a tumble.
    const headroom = (agent: Walker) =>
      agent.y -
      ground(course, agent.x) +
      0.32 +
      Math.abs(Math.sin(agent.angle)) * (agent.angle < 0 ? 1.65 : 1.2);
    const top = Math.max(headroom(a), b ? headroom(b) : 0);
    const baseScale = Math.min(
      h * (b ? 0.203 : 0.342),
      w / (b ? 5.4 : 4.65),
      (h * (b ? 0.36 : 0.7)) / top,
    );
    // A shared camera in wide view keeps both bodies in frame on long leads.
    const scale =
      b && session.wide
        ? Math.min(baseScale, (w * 0.88) / (Math.abs(a.x - b.x) + 3.1))
        : baseScale;
    const horizon = h * (b ? 0.485 : 0.743);
    const base = p.createLinearGradient(0, horizon, 0, h);
    base.addColorStop(0, "#0b1b2e");
    base.addColorStop(0.72, "#45677b");
    base.addColorStop(1, "#5a889a");
    p.fillStyle = base;
    p.fillRect(0, 0, w, h);
    layers.forEach((tile, i) => {
      const shift =
        (((center * scale * [0, 0.025, 0.061, 0.145][i]) % w) + w) % w;
      p.globalAlpha = i === 3 ? 0.63 : 1;
      p.drawImage(tile, -shift, 0, w, horizon + 5);
      if (shift > 0) p.drawImage(tile, w - shift - 0.5, 0, w, horizon + 5);
    });
    p.globalAlpha = 1;
    function lane(agent: Walker, index: number, y: number, back: boolean) {
      // Keep a common scale. Once the gap exceeds the viewport, let the
      // trailing camera follow its own runner. Metre marks remain world-fixed.
      const focus = w * (b ? 0.5 : 0.435);
      const room = Math.max(0, w * 0.475 - scale * 1.73);
      const x =
        focus + Math.min(room, Math.max(-room, (agent.x - center) * scale));
      const origin = x - agent.x * scale;
      const offset = ground(course, agent.x) * scale;
      p.save();
      p.translate(origin, y + offset);
      p.scale(scale, scale);
      track(
        p,
        course,
        -origin / scale,
        w,
        scale,
        (h - y - offset) / scale,
        back,
      );
      // A notch at the torso's world position moves over the fixed ruler.
      // It deliberately tracks physical travel, independent of score.
      p.save();
      p.translate(agent.x, -ground(course, agent.x));
      p.scale(1 / scale, 1 / scale);
      polygon(p, "#ffffff", -5, 1, 5, 1, 0, 7);
      p.restore();
      walker(
        p,
        agent,
        course,
        session.replay?.comparison ? session.focus : index,
      );
      p.restore();
    }
    lane(a, b ? 0 : session.focus, horizon, !!b);
    if (b) lane(b, 1, h * 0.88, false);
    const vignette = p.createLinearGradient(0, 0, 0, h);
    vignette.addColorStop(0, "#010817a3");
    vignette.addColorStop(0.24, "#08172c00");
    vignette.addColorStop(0.8, "#08172c00");
    vignette.addColorStop(1, b ? "#060e1933" : "#060e19e6");
    p.fillStyle = vignette;
    p.fillRect(0, 0, w, h);
  }
  return draw;
}
