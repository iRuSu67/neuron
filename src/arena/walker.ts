import { ground, bend, HZ, type Course, type Walker } from "./physics.ts";

type Pen = CanvasRenderingContext2D;
export const paints = ["#62f2fd", "#ffbb67"] as const;
const ink = "#050f1b",
  steel = "#495d72",
  light = "#eef7f9";
const shapes = new Map<string, Path2D>();

// The body is drawn in centimetres about the centre of the chassis. Cache only
// the fixed contours. Every leg, piston and contact is placed from physics.
function part(
  p: Pen,
  path: string,
  fill: string | CanvasGradient,
  outline = ink,
  width = 1.5,
) {
  if (!shapes.has(path)) shapes.set(path, new Path2D(path));
  const shape = shapes.get(path)!;
  p.fillStyle = fill;
  p.fill(shape);
  if (outline) {
    p.lineWidth = width;
    p.strokeStyle = outline;
    p.stroke(shape);
  }
}
function circle(
  p: Pen,
  x: number,
  y: number,
  r: number,
  fill: string | CanvasGradient,
) {
  p.fillStyle = fill;
  p.beginPath();
  p.arc(x, y, r, 0, 2 * Math.PI);
  p.fill();
}
function lamp(p: Pen, x: number, y: number, r: number, color: string) {
  const glow = p.createRadialGradient(x, y, 0, x, y, r);
  glow.addColorStop(0, color + "8a");
  glow.addColorStop(1, color + "00");
  circle(p, x, y, r, glow);
}
function hub(
  p: Pen,
  x: number,
  y: number,
  r: number,
  color: string,
  near: boolean,
) {
  circle(p, x, y, r + 1.6, ink);
  circle(p, x, y, r, near ? "#9bafbe" : steel);
  circle(p, x, y, r * 0.78, ink);
  circle(p, x, y, r * 0.6, color);
  circle(p, x, y, r * 0.38, "#1b3444");
  if (near) {
    circle(p, x - 0.4, y - 0.4, r * 0.16, light);
    lamp(p, x, y, r * 1.2, color);
  }
}

// Exact intersection of the two link circles in screen coordinates, relative
// to the hip. The front elbow and rear stifle fold in opposite directions.
export function joint(dx: number, dy: number, rear: boolean) {
  const k = bend(dx, dy, rear);
  return [dx / 2 + dy * k, dy / 2 - dx * k];
}

function leg(p: Pen, w: Walker, index: number, accent: string, c: Course) {
  const f = w.feet[index],
    near = index >= 2,
    rear = f.hip < 0;
  const color = near ? accent : "#588798",
    armor = near ? "#dbe8eb" : "#5b7186",
    trim = near ? "#7895aa" : "#304860";
  const hx = f.hip * Math.cos(w.angle),
    hy = -f.hip * Math.sin(w.angle);
  const dx = f.x - w.x - hx,
    dy = w.y - f.y - hy;
  const [kx, ky] = joint(dx, dy, rear);
  const thigh = Math.atan2(ky, kx) - Math.PI / 2;
  const shin = Math.atan2(dy - ky, dx - kx) - Math.PI / 2;
  p.save();
  p.translate(hx * 100, hy * 100);
  p.save();
  p.rotate(thigh);
  if (!rear) p.scale(-1, 1);
  part(p, "M-8 0L-3 -7 9 -5 11 20 5 39 4 57 -5 58 -10 19Z", "#172838", ink, 3);
  part(p, "M-9 3L-3 5 -1 33 -6 47 -12 14Z", trim);
  part(p, "M-3 10L12 3 10 25 2 42 -2 34Z", armor);
  part(p, "M1 15L8 12 5 26 2 30Z", color, "");
  part(p, "M-3 39L2 44 3 57 -3 57Z", trim, "");
  p.restore();

  p.save();
  p.translate(kx * 100, ky * 100);
  p.rotate(shin);
  if (!rear) p.scale(-1, 1);
  part(p, "M-6 1L6 -1 5 17 2 45 4 54 -4 55 -7 22Z", "#263b50", ink, 2.7);
  part(p, "M-6 9L-1 16 -2 42 -4 39Z", armor, "");
  part(p, "M1 4L9 1 8 16 3 30 -1 19Z", armor);
  part(p, "M2 8L7 6 4 17Z", color, "");
  part(p, "M-4 32L4 29 6 44 1 50 -5 48Z", trim);
  part(p, "M-3 36L3 34 3 37 -3 39Z", color, "");
  part(p, "M-8 13L-12 14 -8 39 -6 38Z", trim);
  hub(p, 0, 0, 6.6, color, near);
  p.restore();
  p.translate(dx * 100, dy * 100);
  const slope = (ground(c, f.x + 0.03) - ground(c, f.x - 0.03)) / 0.06;
  p.rotate(
    f.planted
      ? -Math.atan(slope)
      : Math.max(-0.62, Math.min(0.76, -f.vy * 0.13)),
  );
  part(p, "M-6 -11L1 -12 7 -6 13 -4 14 -1 -7 -1Z", trim, ink, 2);
  part(p, "M1 -8L8 -7 14 -3 6 -3Z", armor, "");
  circle(p, -1, -8, 3, ink);
  circle(p, -1, -8, 1.6, color);
  if (f.planted) {
    part(p, "M-7 -2H14V0H-7Z", accent, "");
    lamp(p, 3, -1, 10, accent);
  }
  p.restore();
}

function chassis(p: Pen, w: Walker, color: string, letter: string) {
  const vesper = letter === "B";
  const shell = p.createLinearGradient(0, -30, 1, 7);
  shell.addColorStop(0, "#ffffff");
  shell.addColorStop(0.54, "#d1dfe6");
  shell.addColorStop(1, "#8196a9");

  // Counterweight vanes deflect with body pitch and vertical inertia.
  p.save();
  p.translate(-61, -6);
  p.rotate(Math.min(0.38, Math.max(-0.4, w.angle * 0.5 - w.vy * 0.08)));
  part(
    p,
    "M4 -7L-20 -11Q-48 4 -84 -9L-112 -21 -90 -6Q-60 14 -20 3L2 4Z",
    "#17283a",
    ink,
    2,
  );
  part(p, "M-24 -9L-52 -4 -79 -9 -92 -17 -67 -11 -46 -12 -19 -18Z", "#acbfcb");
  part(p, "M-23 -3Q-72 11 -106 -18Q-73 4 -23 -8Z", color, "");
  part(p, "M-33 8L-60 7 -83 0 -64 9 -46 13Z", steel);
  part(p, "M-6 -16L-35 -11 -22 -2 8 -3Z", light);
  part(p, "M-42 -8L-37 3 -33 4 -39 -8Z", ink, "");
  if (vesper) {
    part(p, "M-9 -11L-34 -17 -80 -27 -55 -12 -26 -6Z", "#718498");
    part(p, "M-30 -13L-68 -23 -47 -14Z", color, "");
  }
  p.restore();

  part(
    p,
    "M-69 -8L-48 -21 -9 -16 20 -23 54 -22 75 -8 59 17 31 16 12 5 -26 4 -52 13Z",
    "#132334",
    ink,
    3,
  );
  part(p, "M-41 -6L6 -7 30 3 4 4 -20 0 -46 6Z", steel);
  for (let j = 0; j < 6; j++) {
    p.save();
    p.translate(-24 + j * 8, -2 + Math.abs(j - 2) * 0.9);
    part(p, "M-5 -14L1 -11 6 6 1 8Z", ink, "");
    part(p, "M-3 -10L0 -10 3 0 1 0Z", color, "");
    p.restore();
  }
  part(p, "M-52 -19L-24 -25 8 -20 38 -25 30 -13 -13 -11 -45 -13Z", shell);
  part(p, "M-21 -21L9 -18 26 -21 13 -16 -14 -16Z", "#627d91", "");
  part(p, "M-9 -14L20 -16 8 -13Z", color, "");
  part(
    p,
    "M-73 -21L-55 -26 -28 -21 -14 -7 -37 -5 -44 11 -62 14 -74 1Z",
    shell,
    ink,
    2.4,
  );
  part(p, "M-72 -13L-54 -21 -33 -15 -28 -10 -52 -15Z", light, "");
  part(p, "M-70 -9L-58 -13 -41 -10 -47 4 -58 13 -64 10Z", "#50687c");
  part(p, "M-76 -20L-67 -22 -59 -17 -72 -13Z", color);
  hub(p, -54, 0, 11, color, true);
  part(
    p,
    "M28 -17L54 -26 77 -22 73 -3 65 16 47 20 26 7 16 -8Z",
    shell,
    ink,
    2.6,
  );
  part(p, "M17 -11L41 -22 30 -9 34 5 24 -1Z", "#6b8196", "");
  part(p, "M38 4L47 -12 65 -14 70 -7 63 8 53 17Z", steel);
  part(p, "M35 -12L39 -18 59 -22 65 -18Z", light, "");
  part(p, "M22 -7L26 -5 29 4 25 2Z", color, "");
  hub(p, 54, 0, 12.4, color, true);
  if (vesper) {
    part(
      p,
      "M-50 -22L-47 -23 -38 -14 -42 -14ZM-42 -22L-38 -22 -29 -14 -34 -14Z",
      steel,
      "",
    );
    part(p, "M44 -15L56 -22 66 -19 56 -18Z", color);
  }
  p.fillStyle = ink;
  p.font = "bold 7px monospace";
  p.textAlign = "center";
  p.fillText(letter, -36, -11);

  // Raised sensor cowl and swept antennae. The gimbal takes out some pitch.
  p.translate(61, -13);
  part(p, "M-4 -5L13 -23 35 -19 24 6 4 14Z", "#1e3448", ink, 2.4);
  p.rotate(w.angle * 0.48 + Math.max(-0.16, Math.min(0.18, -w.vy * 0.045)));
  if (vesper) {
    part(p, "M14 -12L-28 -26 -34 -36 -3 -32 20 -25Z", steel, ink, 2);
    part(p, "M4 -15L-24 -26 -43 -30 -21 -18 6 -11Z", shell, ink, 2);
    part(p, "M-3 -25L-24 -30 -5 -28 9 -21Z", color, "");
  } else {
    part(p, "M17 -11L-3 -46 4 -43 30 -22Z", steel, ink, 2.2);
    part(p, "M2 -26L-22 -49 -5 -44 21 -20Z", shell, ink, 2.2);
    part(p, "M-12 -43L0 -37 12 -25 3 -27Z", color, ink, 1);
  }
  part(
    p,
    "M-7 -14L7 -28 31 -30 46 -16 58 -11 53 3 31 8 19 5 12 13Z",
    ink,
    ink,
    3,
  );
  part(
    p,
    "M-12 -10L3 -28 25 -32 38 -27 52 -13 31 -17 14 -12 7 0Z",
    shell,
    ink,
    2,
  );
  part(p, "M6 -26L23 -30 36 -26 22 -26Z", light, "");
  part(p, "M20 3L34 -2 56 -5 50 2 35 5Z", "#b6c8d1", "");
  part(p, "M19 -11L32 -14 51 -10 36 -8 27 -5Z", color, "");
  part(p, "M25 -10L33 -12 41 -10 29 -8Z", light, "");
  lamp(p, 33, -10, 18, color);
  part(p, "M-5 -9L-16 -4 1 2 9 9 10 0Z", steel);
  hub(p, 8, -12, 5.2, color, true);
}

export function walker(p: Pen, w: Walker, c: Course, team: number) {
  const accent = paints[team];
  p.save();
  p.lineJoin = "round";
  p.translate(w.x, -w.y);
  p.scale(0.01, 0.01);
  p.save();
  p.translate(0, 100 * (w.y - ground(c, w.x)));
  p.scale(1, 0.075);
  const shade = p.createRadialGradient(0, 0, 0, 0, 0, 117);
  shade.addColorStop(0, "#010916d9");
  shade.addColorStop(1, "#01091600");
  p.fillStyle = shade;
  p.fillRect(-118, -118, 236, 236);
  p.restore();
  for (let i = 0; i < 4; i++) leg(p, w, i, accent, c);
  p.save();
  p.rotate(-w.angle);
  chassis(p, w, accent, team === 0 ? "A" : "B");
  p.restore();

  if (w.contact) {
    const x = (w.contact.x - w.x) * 100,
      y = (w.y - w.contact.y) * 100;
    p.save();
    p.translate(x, y);
    p.lineWidth = 2.8;
    p.strokeStyle = "#ffefc2";
    p.fillStyle = "#9e231a";
    p.beginPath();
    p.arc(0, 0, 13, 0, 2 * Math.PI);
    p.fill();
    p.stroke();
    p.beginPath();
    p.moveTo(-5, -5);
    p.lineTo(5, 5);
    p.moveTo(5, -5);
    p.lineTo(-5, 5);
    p.stroke();
    p.restore();
  }
  // Dust fans only on measured landings. Strike position stays on the course.
  for (const f of w.feet) {
    const age = (w.tick - f.strike) / HZ;
    if (age >= 0.2) continue;
    const x = (f.strikeX - w.x) * 100,
      y = (w.y - ground(c, f.strikeX)) * 100;
    p.globalAlpha = (1 - age * 5) * Math.min(1, f.impact * 0.32);
    for (let i = 0; i < 8; i++) {
      const t = age * (1 + i * 0.06);
      const dy = (600 * t - 155 - i * 7) * t;
      if (dy < 0)
        circle(
          p,
          x + t * (i % 3 === 0 ? 75 : -95 - i * 23),
          y + dy,
          i % 2 ? 1.3 : 2.2,
          i % 3 === 0 ? accent : "#c6e3ec",
        );
    }
    p.globalAlpha = 1;
  }
  p.restore();
}
