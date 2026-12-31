import {
  W,
  H,
  half,
  rays,
  type Race,
  type Car,
  type Command,
} from "../driving";
import { front, trailAt, commandAt } from "./grid";
import { random } from "../learning";
type Pen = CanvasRenderingContext2D;
const aqua = "#6ff9ea",
  gold = "#ffb465";

function path(ctx: Pen, points: number[][]) {
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x, y);
}
function scenery(ctx: Pen, location: string) {
  const rand = random(591),
    ocean = location === "Harbor",
    snow = location === "Summit";
  const gradient = ctx.createLinearGradient(0, 0, W, H);
  gradient.addColorStop(0, ocean ? "#0b233d" : snow ? "#142837" : "#34222e");
  gradient.addColorStop(0.6, ocean ? "#07566c" : snow ? "#486678" : "#89463b");
  gradient.addColorStop(1, ocean ? "#08263f" : snow ? "#263642" : "#341f2e");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 1050; i++) {
    const x = rand() * W,
      y = rand() * H;
    ctx.fillStyle = i % 2 ? "#bceaff18" : "#020a171d";
    ctx.fillRect(x, y, rand() * (ocean ? 36 : 8) + 1, 1 + rand() * 2);
  }
  ctx.save();
  ctx.globalAlpha = 0.57;
  if (ocean) {
    for (const [x, y, a] of [
      [563, 258, 0.4],
      [706, 315, 1.22],
      [66, 35, -0.3],
    ]) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      for (const sign of [-1, 1]) {
        path(ctx, [
          [-125, sign * 28],
          [-16, sign * 7],
          [9, sign * 7],
        ]);
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#a3ebff4a";
        ctx.stroke();
      }
      path(ctx, [
        [-16, -7],
        [10, -7],
        [22, 0],
        [10, 7],
        [-16, 7],
      ]);
      ctx.fillStyle = "#8cb0c0";
      ctx.fill();
      ctx.fillStyle = "#164051";
      ctx.fillRect(-11, -5, 18, 10);
      ctx.fillStyle = "#c5ebef";
      ctx.fillRect(-5, -4, 10, 8);
      ctx.restore();
    }
    for (const [x, y] of [
      [706, 180],
      [379, 444],
    ]) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.15);
      ctx.fillStyle = "#112738";
      ctx.fillRect(0, 0, 95, 59);
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 3; j++) {
          ctx.fillStyle = ["#476175", "#886351", "#22465a"][
            Math.floor(rand() * 3)
          ];
          ctx.fillRect(i * 30 + 3, j * 17 + 4, 26, 13);
          ctx.fillStyle = "#b4faff42";
          ctx.fillRect(i * 30 + 3, j * 17 + 4, 26, 2);
        }
      ctx.restore();
    }
  } else {
    for (let i = 0; i < 26; i++) {
      const x = rand() * W,
        y = rand() * H;
      for (let n = 4; n >= 1; n--) {
        ctx.fillStyle = snow
          ? ["", "#a6c2c5", "#718c9d", "#324a61", "#243548"][n]
          : ["", "#bf7851", "#9e533e", "#5d3233", "#402031"][n];
        ctx.beginPath();
        for (let k = 0; k < 9; k++) {
          let a = (k * Math.PI * 2) / 9,
            d = (12 + rand() * 6) * n;
          ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.7 + n * 6);
        }
        ctx.closePath();
        ctx.fill();
      }
    }
    for (let i = 0; i < 102; i++) {
      const x = rand() * W,
        y = rand() * H;
      for (let n = 0; n < 3; n++) {
        ctx.fillStyle = snow
          ? ["#102637", "#235564", "#6398a2"][n]
          : ["#3d2031", "#724036", "#ad6f45"][n];
        ctx.beginPath();
        ctx.arc(x, y - n * 3, 7 - n * 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}
export function trackArt(r: Race, location: string) {
  const image = document.createElement("canvas");
  image.width = W * 2;
  image.height = H * 2;
  const ctx = image.getContext("2d")!;
  ctx.scale(2, 2);
  const { line } = r.road;
  scenery(ctx, location);
  path(ctx, line);
  ctx.closePath();
  for (const [width, col, dash] of [
    [137, "#06111c55", []],
    [116, "#081421a8", []],
    [103, "#658390", []],
    [100, "#06121c", []],
    [95, "#3a4c5a", []],
    [91, "#112032", []],
    [half * 2 + 9, "#edf4ee", []],
    [half * 2 + 9, "#da6447", [16, 16]],
    [half * 2, "#0a1423", []],
    [half * 2 - 4, "#23314a", []],
    [half * 2 - 8, "#172536", []],
    [half * 2 - 12, "#1e2c41", []],
    [2.4, "#8196ab", [14, 18]],
  ] as [number, string, number[]][]) {
    ctx.setLineDash(dash);
    ctx.lineWidth = width;
    ctx.strokeStyle = col;
    ctx.stroke();
  }
  ctx.setLineDash([]);
  for (let j = 0; j < line.length; j += 120) {
    const [x, y] = line[j],
      next = line[(j + 3) % line.length];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(next[1] - y, next[0] - x));
    if (!j) {
      for (let k = 0; k < 8; k++)
        for (let i = 0; i < 2; i++) {
          ctx.fillStyle = (i + k) % 2 ? "#e7f2ff" : "#121d2b";
          ctx.fillRect(i * 9 - 9, k * 9 - 36, 9, 9);
        }
    } else {
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#8ea4ba";
      path(ctx, [
        [-5, -10],
        [5, 0],
        [-5, 10],
      ]);
      ctx.stroke();
    }
    ctx.restore();
  }
  // The start line is also the timing gate. A short pointer sits off
  // the track, inside each course, clear of both the bend and the cars.
  const [x, y] = line[0];
  ctx.translate(x, y);
  ctx.fillStyle = "#0b1928";
  ctx.beginPath();
  ctx.roundRect(-65, 67, 130, 42, 10);
  ctx.fill();
  ctx.fillStyle = "#e8f2fa";
  ctx.font = "700 29px Space, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Start →", 0, 98);
  path(ctx, [
    [-9, 68],
    [0, 51],
    [9, 68],
  ]);
  ctx.fill();
  return image;
}
function drawScan(ctx: Pen, c: Command) {
  ctx.save();
  ctx.translate(c.scanX, c.scanY);
  ctx.rotate(c.scanAngle);
  for (let i = 0; i < rays.length; i++) {
    const x = Math.cos(rays[i]) * c.sensors[i] * 150,
      y = Math.sin(rays[i]) * c.sensors[i] * 150;
    ctx.strokeStyle = "#6ff9eaa6";
    ctx.lineWidth = 1.5;
    path(ctx, [
      [0, 0],
      [x, y],
    ]);
    ctx.stroke();
    ctx.fillStyle = aqua;
    ctx.beginPath();
    ctx.arc(x, y, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function vehicle(ctx: Pen, c: Car, leader: boolean) {
  ctx.save();
  const paint = leader ? aqua : c.alive ? gold : "#ba7180";
  ctx.globalAlpha = leader ? 1 : c.alive ? 0.86 : 0.32;
  if (leader && c.alive) {
    drawScan(ctx, c);
  }
  ctx.translate(c.x, c.y);
  ctx.rotate(c.angle);
  ctx.scale(leader ? 1.72 : 1.23, leader ? 1.72 : 1.23);
  if (leader) {
    ctx.strokeStyle = "#071420";
    ctx.lineWidth = 4.4;
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1.95;
    ctx.strokeStyle = aqua;
    ctx.stroke();
  }
  ctx.fillStyle = "#050910";
  for (const x of [-10, 4]) for (const y of [-8, 4]) ctx.fillRect(x, y, 7, 4);
  ctx.fillStyle = paint;
  ctx.beginPath();
  ctx.roundRect(-12, -6, 24, 12, 4);
  ctx.fill();
  ctx.fillStyle = "#071727";
  for (const y of [-9, 5]) {
    ctx.fillRect(-10, y, 6, 4);
    ctx.fillRect(6, y, 4, 4);
  }
  ctx.fillRect(-14, -9, 3, 18);
  ctx.fillStyle = paint;
  ctx.fillRect(-13, -9, 1, 18);
  ctx.fillStyle = "#14202f";
  ctx.fillRect(-5, -5, 10, 10);
  ctx.fillRect(-12, -8, 2, 16);
  ctx.fillStyle = paint;
  ctx.fillRect(-4, -3, 5, 6);
  ctx.fillStyle = "#b6e7ef";
  ctx.fillRect(3, -4, 1, 8);
  ctx.fillStyle = "white";
  ctx.fillRect(8, -5, 2, 3);
  ctx.fillRect(8, 2, 2, 3);
  if (c.parent !== null && c.changes === 0) ctx.fillRect(-12, -2, 22, 4);
  ctx.restore();
}
export type CameraState = {
  generation: number;
  tick: number;
  x: number;
  y: number;
};
export function paint(
  ctx: Pen,
  raster: HTMLCanvasElement,
  r: Race,
  ghost: Car | null,
  camera: CameraState | null,
  inspection: number | null,
) {
  const leader = front(r);
  const [x, y] =
    inspection === null ? [leader.x, leader.y] : trailAt(leader, inspection);
  ctx.save();
  ctx.scale(ctx.canvas.width / W, ctx.canvas.height / H);
  if (camera) {
    // Smooth leader changes in simulation time. Cuts on reset and finish.
    const zoom = 2.25;
    const blend =
      camera.generation !== r.generation || r.done || r.tick <= camera.tick
        ? 1
        : 1 - Math.exp((camera.tick - r.tick) / 5);
    camera.x += (x - camera.x) * blend;
    camera.y += (y - camera.y) * blend;
    camera.generation = r.generation;
    camera.tick = r.tick;
    const left = Math.max(
      -17,
      Math.min(W - W / zoom + 17, camera.x - W / (zoom * 2)),
    );
    const top = Math.max(
      -18,
      Math.min(H - H / zoom + 18, camera.y - H / (zoom * 2)),
    );
    ctx.fillStyle = "#0b1829";
    ctx.fillRect(0, 0, W, H);
    ctx.scale(zoom, zoom);
    ctx.translate(-left, -top);
  }
  ctx.drawImage(raster, 0, 0, W, H);
  if (ghost) {
    ctx.setLineDash([13, 11]);
    ctx.strokeStyle = "#e4b2ff";
    ctx.lineWidth = 9;
    path(ctx, ghost.trail);
    ctx.lineTo(ghost.x, ghost.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#f0ceff";
    ctx.beginPath();
    const [gx, gy] =
      inspection === null ? [ghost.x, ghost.y] : trailAt(ghost, inspection);
    ctx.arc(gx, gy, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#291939";
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  for (const car of r.cars) {
    if (car === leader || !r.tick || inspection !== null) continue;
    if (car.alive) {
      path(ctx, car.trail.slice(-22));
      ctx.strokeStyle = "#ffc27477";
      ctx.lineWidth = 3;
      ctx.stroke();
      vehicle(ctx, car, false);
    } else if (!car.finished) {
      ctx.strokeStyle = "#ff8c72bc";
      ctx.lineWidth = 3;
      const { x, y } = car;
      path(ctx, [
        [x - 4, y - 4],
        [x + 4, y + 4],
      ]);
      ctx.moveTo(x + 4, y - 4);
      ctx.lineTo(x - 4, y + 4);
      ctx.stroke();
      if (!r.done && r.tick - car.stopped < 18) {
        ctx.beginPath();
        ctx.arc(x, y, 5 + r.tick - car.stopped, 0, Math.PI * 2);
        ctx.strokeStyle = "#ff995bbb";
        ctx.stroke();
      }
    }
  }
  path(ctx, leader.trail);
  ctx.lineTo(leader.x, leader.y);
  ctx.strokeStyle = "#071c2e";
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.strokeStyle = "#66fdeb";
  ctx.lineWidth = 4;
  ctx.stroke();
  if (!r.tick) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(leader.angle);
    ctx.strokeStyle = aqua;
    ctx.lineWidth = 6;
    for (const d of [55, 78, 101]) {
      path(ctx, [
        [d, -14],
        [d + 13, 0],
        [d, 14],
      ]);
      ctx.stroke();
    }
    ctx.restore();
  }
  if (inspection === null) vehicle(ctx, leader, true);
  else {
    const command = commandAt(leader, inspection);
    if (command) drawScan(ctx, command);
    ctx.fillStyle = aqua;
    ctx.strokeStyle = "#09192c";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, 15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (leader.skipped) {
    ctx.strokeStyle = "#ffbe74";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(leader.x, leader.y, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#ffcf90";
    ctx.textAlign = "center";
    ctx.font = "bold 20px Space";
    ctx.fillText("!", leader.x, leader.y + (leader.y < 52 ? 48 : -33));
  }
  ctx.restore();
}
