import { Vector3 } from "three";
import { type Frame, project, energy } from "./paint";
import { type Wire, position, type Node } from "./anatomy";

// Both the moving pulse and the inspector use the exact projected addresses.
// This is a second layout of the trained model, sharing its selection and route.
export function drawSheet(
  c: CanvasRenderingContext2D,
  f: Frame,
  moving: boolean,
) {
  const { scene: s, width: w, height: h } = f;
  const pt = new Vector3(),
    xyz = new Vector3();
  const scale = (h * f.camera.projectionMatrix.elements[5]) / 2;
  c.setTransform(f.ratio, 0, 0, f.ratio, 0, 0);
  c.clearRect(0, 0, w, h);
  c.save();
  c.globalCompositeOperation = "source-over";
  const orange = "#ff9c51",
    paper = "#fff0d2",
    sky = "#8dc9eb",
    night = "#0a1823";
  const dot = (
    x: number,
    y: number,
    r: number,
    color: string,
    stroke = false,
  ) => {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    if (stroke) {
      c.strokeStyle = color;
      c.stroke();
    } else {
      c.fillStyle = color;
      c.fill();
    }
  };
  if (moving) {
    if (s.route.length && !s.selected) {
      const at = f.follow ?? (f.time * 0.43) % s.route.length;
      const k = Math.min(s.route.length - 1, Math.floor(at));
      for (let i = 10; i >= 0; i--) {
        const t = at - k - i * 0.009;
        if (t < 0) continue;
        const { x, y, z } = project(f, position(s.route[k], t, xyz), pt);
        if (z < 0.25) continue;
        c.globalAlpha = 1 - i / 11;
        const r = Math.min(10, Math.max(4, (0.09 * scale) / z));
        if (!i) {
          c.lineWidth = 1.5;
          dot(x, y, r + 3, orange, true);
          dot(x, y, r + 1, night);
        }
        dot(x, y, r * (1 - 0.07 * i), i ? orange : paper);
      }
    }
    c.restore();
    return;
  }
  const line = (a: Wire, color: string, alpha: number, width: number) => {
    c.beginPath();
    let pen = false;
    for (let j = 0; j <= 48; j += width > 1 ? 1 : 4) {
      const { x, y, z } = project(f, xyz.fromArray(a.points, j * 3), pt);
      if (z < 0.3) {
        pen = false;
        continue;
      }
      if (pen) c.lineTo(x, y);
      else c.moveTo(x, y);
      pen = true;
    }
    c.globalAlpha = alpha;
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
  };
  const groups = s.graph.nodes;
  const here = (n: Node) => project(f, n.p, new Vector3());
  for (const group of groups.slice(1, 3)) {
    c.beginPath();
    let pen = false;
    for (const n of [...group, group[0]]) {
      const { x, y, z } = here(n);
      if (z < 0.25) {
        pen = false;
        continue;
      }
      if (!pen) c.moveTo(x, y);
      else c.lineTo(x, y);
      pen = true;
    }
    c.globalAlpha = 0.55;
    c.strokeStyle = "#678aa2";
    c.lineWidth = 1;
    c.stroke();
  }
  for (const a of s.graph.wires.slice(0, 380)) {
    const e = energy(s, a);
    if (e < 0.04) continue;
    line(
      a,
      sky,
      (s.selected ? 0.032 : 0.062) + e * (s.selected ? 0.038 : 0.16),
      0.85,
    );
  }
  for (const l of s.links)
    line(
      l,
      l.weight < 0 ? "#ffad6b" : "#7ed5ff",
      0.18 + 0.51 * energy(s, l),
      1.25,
    );
  for (const l of s.route) line(l, orange, s.selected ? 0.53 : 1, 2.25);

  const drawOrder = groups
    .flat()
    .map((n) => ({ n, p: here(n) }))
    .sort((a, b) => b.p.z - a.p.z);
  for (const {
    n,
    p: { x, y, z },
  } of drawOrder) {
    if (z < 0.25 || x < -80 || y < -80 || x > w + 80 || y > h + 80) continue;
    const unit = scale / z;
    const v = s.activity(n),
      lit = s.path.includes(n),
      selected = n === s.selected;
    const r = Math.min(24, Math.max(3, 0.102 * unit));
    c.globalAlpha = 1;
    if (n.layer === 0) {
      const edge = Math.max(2, unit * 0.213);
      c.fillStyle = "#1f394a";
      c.fillRect(x - 0.465 * edge, y - 0.485 * edge, 0.93 * edge, 0.97 * edge);
      if (v > 0) {
        c.globalAlpha = 0.1 + 0.9 * v;
        c.fillStyle = lit ? orange : paper;
        c.fillRect(
          x - 0.465 * edge,
          y - 0.485 * edge,
          0.93 * edge,
          0.97 * edge,
        );
      }
    } else if (n.layer === 3) {
      const won = s.isWinning(n);
      const size = Math.min(24, Math.max(10, unit * 0.23));
      dot(x, y, 0.85 * size, won ? orange : night);
      c.lineWidth = 1;
      dot(x, y, 0.85 * size, won ? paper : "#57758a", true);
      c.fillStyle = won ? night : "#d0dfeb";
      c.font = "bold " + size + "px Mono,monospace";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText("" + n.index, x, y + 0.05 * size);
    } else {
      const off = s.signal.disabled.includes(
        n.index + (n.layer === 1 ? 0 : 32),
      );
      dot(x, y, r + 1, night);
      c.lineWidth = 1.15;
      dot(
        x,
        y,
        r,
        lit ? orange : off ? "#ed7e57" : v ? "#9acbea" : "#557081",
        true,
      );
      if (off) {
        c.beginPath();
        c.moveTo(x - r * 0.68, y + r * 0.68);
        c.lineTo(x + r * 0.68, y - r * 0.68);
        c.stroke();
      } else if (v > 0) {
        dot(
          x,
          y,
          r * (0.29 + 0.71 * Math.sqrt(v)),
          lit ? orange : n.layer === 1 ? "#bbe4fa" : "#6bb8ef",
        );
      }
    }
    if (selected || (lit && n.layer !== 3)) {
      c.globalAlpha = 1;
      c.lineWidth = selected ? 2 : 1.3;
      dot(
        x,
        y,
        (n.layer === 3 ? 2 : 1) * r + (selected ? 7 : 4),
        selected ? paper : orange,
        true,
      );
    }
  }
  c.restore();
}
