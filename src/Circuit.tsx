import { useEffect, useRef, useState } from "react";
import {
  Gauge,
  Activity,
  Flag,
  Pause,
  Play,
  RotateCcw,
  StepForward,
  Route,
  Eye,
  EyeOff,
} from "lucide-react";
import {
  W,
  H,
  half,
  population,
  maxTicks,
  rays,
  createRace,
  newGeneration,
  stepRace,
  tracks,
  type Race,
  type Car,
  type Track,
} from "./driving";
type Pen = CanvasRenderingContext2D;
const aqua = "#6ff9ea",
  gold = "#ffb465";
const pct = (f: number) => (100 * Math.min(1, f)).toFixed(1) + "%";
function path(ctx: Pen, points: number[][]) {
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x, y);
}
function trackArt(ctx: Pen, r: Race) {
  const { line } = r.road;
  ctx.fillStyle = "#08121d";
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "#112537";
  ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 22)
    for (let y = 0; y < H; y += 22) {
      ctx.strokeRect(x, y, 22, 22);
    }
  path(ctx, line);
  ctx.closePath();
  for (const [width, col, dash] of [
    [168, "#13303c", []],
    [166, "#081721", []],
    [141, "#163343", []],
    [139, "#0b1a29", []],
    [117, "#183448", []],
    [115, "#0a1420", []],
    [94, "#234052", []],
    [91, "#0a1723", []],
    [half * 2 + 6, "#9eb6c8", []],
    [half * 2 + 6, "#e46c46", [14, 13]],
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
}
function vehicle(ctx: Pen, c: Car, leader: boolean) {
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(c.angle);
  const paint = leader ? aqua : c.alive ? gold : "#ba7180";
  ctx.globalAlpha = leader ? 1 : c.alive ? 0.86 : 0.32;
  if (leader) {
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
    ctx.shadowColor = aqua;
    ctx.shadowBlur = 13;
    ctx.strokeStyle = aqua;
    ctx.lineWidth = 1.25;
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
  ctx.restore();
}
function paint(ctx: Pen, r: Race, showGhost: boolean, first: number[][]) {
  ctx.clearRect(0, 0, W, H);
  if (first.length && showGhost) {
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = "#ccadff";
    ctx.lineWidth = 3;
    path(ctx, first);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const c of r.cars) {
    if (c === r.leader) continue;
    if (c.alive) {
      path(ctx, c.trail.slice(-20));
      ctx.strokeStyle = "#ffc27466";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    vehicle(ctx, c, false);
  }
  const leader = r.leader;
  path(ctx, leader.trail);
  ctx.strokeStyle = "#51ffedc9";
  ctx.lineWidth = 3;
  ctx.stroke();
  vehicle(ctx, leader, true);
}
const setup = (track: Track) => {
  const race = createRace(track);
  for (let i = 0; i < 23; i++) stepRace(race);
  return race;
};
export function Circuit({ active }: { active: boolean }) {
  const [track, setTrack] = useState(tracks[0]);
  const [r, replace] = useState(() => setup(track));
  const [playing, play] = useState(false),
    [speed, setSpeed] = useState(4);
  const [show, toggle] = useState(true);
  const first = useRef<number[][]>([]);
  const [, update] = useState(0);
  const background = useRef<HTMLCanvasElement>(null),
    canvas = useRef<HTMLCanvasElement>(null);
  const reset = (t: Track) => {
    play(false);
    setTrack(t);
    first.current = [];
    replace(setup(t));
  };
  function advance() {
    if (r.generation === 1) first.current = r.leader.trail;
    newGeneration(r);
    stepRace(r);
  }
  function skip() {
    play(false);
    if (r.done) advance();
    while (!r.done) stepRace(r);
    update((n) => n + 1);
  }
  useEffect(() => {
    trackArt(background.current!.getContext("2d")!, r);
  }, [r]);
  useEffect(() => {
    if (!active) {
      play(false);
      return;
    }
    if (!playing) return;
    let raf = 0,
      last = 0,
      elapsed = 0,
      held = 0;
    const loop = (t: number) => {
      if (!last) last = t;
      elapsed += Math.min(t - last, 80);
      last = t;
      if (elapsed >= 1000 / 35) {
        if (r.done) {
          held += elapsed;
          if (held > 500) {
            advance();
            held = 0;
          }
          elapsed = 0;
        } else {
          const ticks = Math.floor((elapsed * 60) / 1000);
          elapsed -= (ticks * 1000) / 60;
          for (let i = 0; i < ticks * speed && !r.done; i++) stepRace(r);
        }
        update((n) => n + 1);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing, r, speed, active]);
  useEffect(() => {
    if (active)
      paint(canvas.current!.getContext("2d")!, r, show, first.current);
  });
  const driver = r.leader;
  const live = r.cars.filter((c) => c.alive).length;
  const history = r.done
    ? [
        ...r.history,
        {
          best: driver.fitness,
          average: r.cars.reduce((s, c) => s + c.fitness, 0) / population,
        },
      ]
    : r.history;
  const shown = history.slice(-36);
  const best = Math.max(driver.fitness, r.history.at(-1)?.best ?? 0);
  return (
    <main className="wrap experiment">
      <div className="intro">
        <div>
          <div className="eyebrow">
            <i />
            NEUROEVOLUTION
          </div>
          <h1>Evolution circuit</h1>
          <p>
            Watch 24 neural drivers learn a circuit through selection and
            mutation.
          </p>
        </div>
        <div className="commands">
          <button onClick={() => reset(track)}>
            <RotateCcw />
            Reset
          </button>
          <button onClick={skip}>
            <StepForward />
            {r.done ? "Next result" : "Finish heat"}
          </button>
          <button className="primary" onClick={() => play(!playing)}>
            {playing ? (
              <>
                <Pause />
                Pause
              </>
            ) : (
              <>
                <Play />
                Evolve
              </>
            )}
          </button>
        </div>
      </div>
      <div className="racegrid">
        <section className="racetrack">
          <div className="panelHead">
            <h2>
              <Route />
              Circuit
            </h2>
            <div className="trackchoices">
              {tracks.map((t) => (
                <button
                  key={t.name}
                  aria-pressed={t === track}
                  onClick={() => t !== track && reset(t)}
                >
                  {t.name}
                </button>
              ))}
            </div>
          </div>
          <div className="road">
            <canvas ref={background} width={W} height={H} />
            <canvas
              aria-label="Evolution race. The leader is marked with a cyan ring."
              ref={canvas}
              width={W}
              height={H}
            />
          </div>
          <div className="playback">
            <button
              aria-pressed={show}
              title="Compare with the path of the first generation winner"
              onClick={() => toggle(!show)}
            >
              {show ? <Eye /> : <EyeOff />}Gen 1 trail
            </button>
            <div className="trackchoices">
              {[1, 4, 16].map((n) => (
                <button
                  key={n}
                  aria-label={"Race speed " + n}
                  aria-pressed={n === speed}
                  onClick={() => setSpeed(n)}
                >
                  {n}×
                </button>
              ))}
            </div>
          </div>
        </section>
        <section className="telemetry">
          <div className="panelHead">
            <h2>
              <Flag />
              Generation {r.generation}
            </h2>
            <small>
              {r.done ? "Heat complete" : playing ? "Racing" : "Paused"}
            </small>
          </div>
          <div className="stats">
            {[
              [pct(driver.fitness), "Leader"],
              [live + " / " + population, "On track"],
              [pct(best), "Best lap progress"],
              [
                best >= 1 ? Math.round((2 - best) * maxTicks) + " ticks" : "—",
                "Fastest lap",
              ],
            ].map(([v, k]) => (
              <div key={k}>
                <small>{k}</small>
                <strong>{v}</strong>
              </div>
            ))}
          </div>
          <div className="panelHead">
            <h2>
              <Gauge />
              Driver {String(driver.id + 1).padStart(2, "0")}
            </h2>
            <small>
              {driver.finished
                ? "Finished"
                : driver.alive
                  ? "Leading"
                  : "Off track"}
            </small>
          </div>
          <div className="sensor">
            <div className="scan">
              {driver.sensors.map((s, i) => (
                <div key={i}>
                  <div>
                    <i style={{ height: s * 100 + "%" }} />
                  </div>
                  {["L", "FL", "F", "FR", "R"][i]}
                </div>
              ))}
            </div>
            <small>Distance to edge · five sensor rays</small>
            <div className="steer">
              <i style={{ left: 50 + 48 * driver.steer + "%" }} />
            </div>
            <div className="spread">
              <small>Left</small>
              <small>Steering</small>
              <small>Right</small>
            </div>
          </div>
        </section>
      </div>
      <section className="timeline">
        <div className="timehead">
          <h2>
            <Activity />
            Generation fitness
          </h2>
          <div className="legend">
            <span>Best</span>
            <span>Mean</span>
          </div>
        </div>
        {shown.length ? (
          <div className="fitness">
            {shown.map((h, i) => (
              <div
                key={i}
                title={
                  "Generation " +
                  (history.length - shown.length + i + 1) +
                  " · Best " +
                  h.best.toFixed(3) +
                  " · Mean " +
                  h.average.toFixed(3)
                }
              >
                <i style={{ height: Math.max(1, h.best * 50) + "%" }} />
                <i style={{ height: Math.max(1, h.average * 50) + "%" }} />
                <small>{history.length - shown.length + i + 1}</small>
              </div>
            ))}
          </div>
        ) : (
          <p>
            Press Evolve to race. After each heat, the top four drivers pass
            their weights to a new generation.
          </p>
        )}
        <small>
          A full lap earns 1 point, plus a bonus for finishing early. Switching
          circuits resets the population.
        </small>
      </section>
    </main>
  );
}
