import { W, H, half, rays, type Race, type Car } from "../driving";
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
  if (ocean) {
    for (const [x, y, a] of [
      [420, 209, -0.2],
      [563, 258, 0.4],
      [321, 254, -0.45],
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
      [195, 198],
      [612, 159],
      [712, 184],
      [379, 444],
      [532, 471],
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
    for (let i = 0; i < 53; i++) {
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
    for (let i = 0; i < 195; i++) {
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
    [103, "#97c1c9", []],
    [100, "#06121c", []],
    [95, "#3a4c5a", []],
    [91, "#112032", []],
    [half * 2 + 6, "#9eb6c8", []],
    [half * 2 + 6, "#e46c46", [12, 12]],
    [half * 2, "#0a1423", []],
    [half * 2 - 4, "#23314a", []],
    [half * 2 - 8, "#172536", []],
    [half * 2 - 12, "#1e2c41", []],
    [2, "#5a7186", [12, 16]],
  ] as [number, string, number[]][]) {
    ctx.setLineDash(dash);
    ctx.lineWidth = width;
    ctx.strokeStyle = col;
    ctx.stroke();
  }
  ctx.setLineDash([]);
  for (let j = 0; j < line.length; j += 120) {
    const [x, y] = line[j],
      next = line[j + 3];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(next[1] - y, next[0] - x));
    if (!j) {
      for (let k = 0; k < 12; k++)
        for (let i = 0; i < 2; i++) {
          ctx.fillStyle = (i + k) % 2 ? "#e7f2ff" : "#121d2b";
          ctx.fillRect(i * 6 - 6, k * 6 - 36, 6, 6);
        }
    } else {
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#8ea4ba";
      path(ctx, [
        [-3, -6],
        [3, 0],
        [-3, 6],
      ]);
      ctx.stroke();
    }
    ctx.restore();
  }
  return image;
}
function vehicle(ctx: Pen, c: Car, leader: boolean) {
  ctx.save();
  const paint = leader ? aqua : c.alive ? gold : "#ba7180";
  ctx.globalAlpha = leader ? 1 : c.alive ? 0.86 : 0.32;
  if (leader && c.alive) {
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
  ctx.translate(c.x, c.y);
  ctx.rotate(c.angle);
  ctx.scale(1.16, 1.16);
  if (leader) {
    ctx.shadowColor = aqua;
    ctx.shadowBlur = 13;
    ctx.strokeStyle = aqua;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.arc(0, 0, 19, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = "#050910";
  for (const x of [-10, 4]) for (const y of [-8, 4]) ctx.fillRect(x, y, 7, 4);
  ctx.fillStyle = paint;
  ctx.beginPath();
  ctx.roundRect(-12, -6, 24, 12, 4);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#14202f";
  ctx.fillRect(-5, -5, 10, 10);
  ctx.fillRect(-12, -8, 2, 16);
  ctx.fillStyle = paint;
  ctx.fillRect(-4, -3, 5, 6);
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
) {
  const leader = r.leader;
  ctx.save();
  ctx.scale(ctx.canvas.width / W, ctx.canvas.height / H);
  if (camera) {
    // Smooth leader changes in simulation time. Cuts on reset and finish.
    const zoom = 2.25;
    const blend =
      camera.generation !== r.generation || r.done || r.tick <= camera.tick
        ? 1
        : 1 - Math.exp((camera.tick - r.tick) / 5);
    camera.x += (leader.x - camera.x) * blend;
    camera.y += (leader.y - camera.y) * blend;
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
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = "#e4b2ff";
    ctx.lineWidth = 5;
    path(ctx, ghost.trail);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#f0ceff";
    ctx.beginPath();
    ctx.arc(ghost.x, ghost.y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = "bold 16px Space";
    ctx.textAlign = "center";
    ctx.fillText("G1", ghost.x, ghost.y + (ghost.y < 35 ? 28 : -14));
  }
  for (const car of r.cars) {
    if (car === leader) continue;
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
      if (r.tick - car.stopped < 18) {
        ctx.beginPath();
        ctx.arc(x, y, 5 + r.tick - car.stopped, 0, Math.PI * 2);
        ctx.strokeStyle = "#ff995bbb";
        ctx.stroke();
      }
    }
  }
  path(ctx, leader.trail);
  ctx.strokeStyle = "#66fdeb";
  ctx.lineWidth = 3.5;
  ctx.stroke();
  vehicle(ctx, leader, true);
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
