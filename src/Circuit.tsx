import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Camera,
  Eye,
  Flag,
  Pause,
  Play,
  RotateCcw,
  StepForward,
} from "lucide-react";
import { W, H, tracks, maxTicks, type Track } from "./driving";
import { trackArt, paint } from "./playground/asphalt";
import {
  choices,
  garage,
  evolve,
  skipHeat,
  tick,
  type Garage,
} from "./playground/grid";
import "./playground/play.css";

const pct = (v: number) => (100 * Math.min(1, v)).toFixed(1) + "%";
const seconds = (ticks: number) => (ticks / 60).toFixed(2) + " s";
const number = (id: number) => "#" + String(id + 1).padStart(2, "0");
const goals = [
  "Get one car around the harbor.",
  "Conquer the hairpin and finish a lap.",
  "Survive both chicanes in a single lap.",
];
function HeatTitle({ g }: { g: Garage }) {
  const r = g.race;
  if (r.done && r.leader.finished)
    return <>Best lap · {seconds(r.leader.finished)}</>;
  return <>Generation {r.generation}</>;
}
function TrackView({
  g,
  ghost,
  chase,
}: {
  g: Garage;
  ghost: boolean;
  chase: boolean;
}) {
  const camera = useRef({ generation: 0, tick: 0, x: 0, y: 0 });
  const ref = useRef<HTMLCanvasElement>(null),
    track = useRef<HTMLCanvasElement | null>(null);
  useLayoutEffect(() => {
    camera.current.generation = 0;
    track.current = trackArt(g.race, g.track.name);
    return () => {
      track.current = null;
    };
  }, [g]);
  useLayoutEffect(() => {
    if (!chase) camera.current.generation = 0;
    paint(
      ref.current!.getContext("2d")!,
      track.current!,
      g.race,
      ghost ? g.first : null,
      chase ? camera.current : null,
    );
  });
  return (
    <canvas
      ref={ref}
      width={W * 1.5}
      height={H * 1.5}
      role="img"
      aria-label={
        g.track.name +
        " race. Cyan shows the best driver, amber shows the pack, crosses mark eliminated cars."
      }
    />
  );
}
function historyMessage(g: Garage) {
  const { results, race: r } = g;
  const prev = results.at(-2);
  if (!prev)
    return "The top four will pass on their driving rules. Try Copies to see if the next team can improve without changing them.";
  const driver = r.leader;
  const parent =
    driver.parent === null
      ? ""
      : `${choices[results.at(-1)!.choice].label} · From ${number(driver.parent)} with ${driver.changes} of 42 settings changed. `;
  if (driver.finished && !prev.finished)
    return parent + "First full lap! Now try to cut the time.";
  const diff = driver.fitness - prev.best;
  if (!diff)
    return (
      parent +
      (results.at(-1)!.choice === 0
        ? "Exact copies repeat the same decisions. Try some variation."
        : "The record held. Try a different amount of variation.")
    );
  return (
    parent +
    (driver.finished
      ? `Faster by ${seconds(diff * maxTicks)}.`
      : `Covered another ${pct(diff)} of the track.`)
  );
}
function Records({ g }: { g: Garage }) {
  const { results } = g;
  if (!results.length) return null;
  const visible = results.slice(-18);
  return (
    <section className="pgRecords">
      <div className="pgBetween">
        <h2>Lap progress</h2>
        <span>Best / average</span>
      </div>
      <div className="pgBars">
        {visible.map((result, i) => {
          const gen = results.length - visible.length + i + 1;
          return (
            <div
              key={gen}
              aria-label={`Generation ${gen}. Best ${pct(result.best)}, average ${pct(result.average)}`}
              title={`Gen ${gen} · ${pct(result.best)} / ${pct(result.average)}`}
            >
              <div>
                <i style={{ height: pct(result.best) }} />
                <i style={{ height: pct(result.average) }} />
              </div>
              <span>{gen}</span>
            </div>
          );
        })}
      </div>
      <p>
        Each pair shows the furthest car in blue and the average of all 24 in
        orange. Once a car completes a lap, faster times win.
      </p>
    </section>
  );
}

export function Circuit({ active }: { active: boolean }) {
  const [garages] = useState(() => new Map<Track, Garage>());
  const [track, choose] = useState(tracks[0]);
  if (active && !garages.has(track)) garages.set(track, garage(track));
  const g = garages.get(track);
  const [playing, play] = useState(false),
    [speed, pace] = useState(1),
    [ghost, show] = useState(true),
    [chase, follow] = useState(false);
  const [, redraw] = useState(0);
  const [auto, batch] = useState(false);
  const refresh = () => redraw((n) => n + 1);
  useEffect(() => {
    if (!active || !g) {
      play(false);
      return;
    }
    const hidden = () => {
      if (document.hidden) play(false);
    };
    document.addEventListener("visibilitychange", hidden);
    return () => document.removeEventListener("visibilitychange", hidden);
  }, [active, g]);
  useEffect(() => {
    if (!active || !g || !playing) return;
    let id = 0,
      last = 0,
      credit = 0,
      hold = 0;
    const frame = (now: number) => {
      const dt = Math.min(80, now - (last || now));
      last = now;
      if (g.race.done) {
        if (!auto || g.race.leader.finished) {
          play(false);
          return;
        }
        hold += dt;
        if (hold >= 800) {
          evolve(g);
          hold = 0;
          credit = 0;
          refresh();
        }
      } else {
        credit += dt * 0.06 * speed;
        if (credit >= 1) {
          while (credit >= 1 && !g.race.done) {
            tick(g);
            credit--;
          }
          refresh();
        }
      }
      id = requestAnimationFrame(frame);
    };
    id = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(id);
  }, [active, g, playing, speed, auto]);
  if (!active || !g) return null;
  const r = g.race,
    driver = r.leader,
    last = g.results.at(-1);
  const count = r.cars.filter((c) => c.alive).length;
  const finished = r.cars.filter((c) => c.finished).length;
  const first = g.first;
  const course = tracks.indexOf(track),
    next = tracks.find((t) => !garages.get(t)?.results.at(-1)?.finished);
  const idle = !r.tick && r.generation === 1,
    won = !!last?.finished;
  const record =
    driver.finished && (!won || driver.finished < last!.ranking[0].finished)
      ? driver.finished
      : last?.ranking[0].finished;
  const title = idle
    ? "24 first-time drivers"
    : !r.done
      ? "Stay on the road"
      : !finished
        ? driver.reason
        : g.results.at(-2)?.finished
          ? "Lap complete"
          : "First full lap!";
  const heat = idle
    ? goals[course] +
      " Every car starts on the same spot with random controls. Start the heat and watch them scatter."
    : !r.done
      ? "The cyan car holds the best distance. Its five rays measure the road ahead. Crosses mark drivers that dropped out."
      : `${number(driver.id)} ${finished ? "completed the lap in " + seconds(driver.finished) : "made it " + pct(driver.fitness) + " around " + track.name}. ` +
        historyMessage(g);
  const ready = r.done && !playing,
    started = !!r.tick;
  const action = playing
    ? "Pause"
    : r.done
      ? "Evolve generation " + (r.generation + 1)
      : started || r.generation > 1
        ? "Resume heat"
        : "Start first heat";
  function switchTrack(t: Track) {
    play(false);
    batch(false);
    choose(t);
  }
  function reset() {
    garages.delete(track);
    play(false);
    batch(false);
    pace(1);
    refresh();
  }
  function toggle() {
    if (!playing && r.done && g) evolve(g);
    play(!playing);
  }
  return (
    <main className="wrap pgRace">
      <div className="intro">
        <div>
          <h1>Evolution circuit</h1>
          <p>Can you get one of 24 drivers around the track?</p>
        </div>
        <div className="pgCount">
          <Flag size={16} />
          {
            tracks.filter((t) => garages.get(t)?.results.at(-1)?.finished)
              .length
          }{" "}
          / 3 tracks cleared
        </div>
      </div>
      <div className="pgTasks" role="group" aria-label="Race track">
        {tracks.map((t) => (
          <button
            key={t.name}
            aria-pressed={t === track}
            onClick={() => switchTrack(t)}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 976 530"
              width="46"
              height="27"
            >
              <path
                d={"M" + t.points.map((p) => p.join(" ")).join("L") + "Z"}
                fill="none"
                stroke="currentColor"
                strokeWidth="52"
                strokeLinejoin="round"
              />
            </svg>
            {t.name}
            {!!garages.get(t)?.results.at(-1)?.finished && <Flag size={13} />}
          </button>
        ))}
      </div>
      <div className="pgGrid">
        <div className="pgLeft">
          <section className="pgBoard">
            <div className="pgBar">
              <strong>
                <HeatTitle g={g} />
              </strong>
              <span>
                {r.done
                  ? "Heat duration"
                  : idle
                    ? "On the grid"
                    : playing
                      ? "Heat time"
                      : "Paused"}{" "}
                · {seconds(r.tick)}
              </span>
            </div>
            <div className="pgRoad">
              <TrackView g={g} ghost={ghost} chase={chase} />
              <div className="pgHUD">
                {finished > 0 && <span>Gen {r.generation}</span>}
                <span>
                  {idle
                    ? "24 rookies"
                    : number(driver.id) + " · " + pct(driver.fitness)}
                </span>
                <span>{count} driving</span>
                {finished > 0 && <span>{finished} finished</span>}
              </div>
            </div>
            <div className="pgStripe">
              <i style={{ width: pct(driver.fitness) }} />
            </div>
            <p className="pgRaceCue" role="status">
              {idle
                ? "All cars start together. Watch the cyan leader."
                : ready
                  ? finished
                    ? next
                      ? "Lap complete! Check the winner’s time or try the next track below."
                      : "All three tracks cleared. Can you beat your best time?"
                    : `${title}. The best car reached ${pct(driver.fitness)}. Evolve its team to try again.`
                  : "Watch the cyan leader. A cross marks a car that dropped out."}
            </p>
            <div className="pgControls">
              <button className="primary" onClick={toggle}>
                {playing ? <Pause /> : <Play />}
                {action}
              </button>
              <button
                onClick={() => {
                  play(false);
                  skipHeat(g);
                  refresh();
                }}
              >
                <StepForward />
                {r.done ? "Next result" : "Finish heat"}
              </button>
              <div className="pgSpeeds" role="group" aria-label="Heat speed">
                {[1, 4, 16].map((n) => (
                  <button
                    key={n}
                    aria-label={"Race speed " + n}
                    aria-pressed={speed === n}
                    onClick={() => pace(n)}
                  >
                    {n}×
                  </button>
                ))}
              </div>
            </div>
            <div className="pgTools">
              <button aria-pressed={chase} onClick={() => follow(!chase)}>
                <Camera /> {chase ? "Full track" : "Follow leader"}
              </button>
              <button
                disabled={!first}
                aria-pressed={ghost && !!first}
                onClick={() => show(!ghost)}
                title="Show the first winner’s path in purple"
              >
                <Eye /> Gen 1 trail
              </button>
              <button
                title={"Reset " + track.name + " only"}
                aria-label="Reset track"
                onClick={reset}
              >
                <RotateCcw />
              </button>
            </div>
            {ready && (
              <button
                className="pgParentsLink"
                onClick={() => document.getElementById("pg-parents")?.focus()}
              >
                See parents & choose changes ↓
              </button>
            )}
          </section>
          <Records g={g} />
        </div>
        <section className="pgCoach" id="pg-parents" tabIndex={-1}>
          <div role="status" aria-live={playing ? "off" : "polite"}>
            <h2>{title}</h2>
            <p>{heat}</p>
            {r.done && driver.skipped > 0 && (
              <p>
                At the marked bend, the nearest stretch of road jumped{" "}
                {driver.skipped.toFixed(1)} units in one tick. A jump over 18
                ends the run to prevent shortcuts.
              </p>
            )}
          </div>
          <div className="pgMark">
            <strong>{pct(driver.fitness)}</strong>
            <span>{idle ? "Ready to race" : "Best this heat"}</span>
          </div>
          <div className="pgStripe">
            <i style={{ width: pct(driver.fitness) }} />
            {first && <b style={{ left: pct(first.fitness) }} />}
          </div>
          <div className="pgDelta">
            {first
              ? `Gen 1 · ${pct(first.fitness)}   /   Record · ${record ? seconds(record) : pct(Math.max(last!.best, driver.fitness))}`
              : "One generation is one heat of 24 drivers."}
          </div>
          {ready && won && next && (
            <button className="pgAdvance" onClick={() => switchTrack(next)}>
              Take on {next.name}
              <ArrowRight size={16} />
            </button>
          )}
          {won && !next && ready && (
            <div className="pgFinish">
              <h2>
                <Flag /> All tracks cleared
              </h2>
              {tracks.map((t) => (
                <div className="pgBetween" key={t.name}>
                  {t.name}
                  <span>
                    {seconds(
                      garages.get(t)!.results.at(-1)!.ranking[0].finished,
                    )}
                  </span>
                </div>
              ))}
              <p>Keep evolving any team to beat its time.</p>
            </div>
          )}
          <div className="pgRule" />
          {last ? (
            <>
              <h2>Gen {g.results.length} parents</h2>
              <div className="pgFamily">
                {last.ranking.map((c, i) => (
                  <div key={i}>
                    <strong>{number(c.id)}</strong>
                    <small>
                      {c.finished ? seconds(c.finished) : pct(c.fitness)}
                    </small>
                    <span>{i < 2 ? "Kept" : "Parent"}</span>
                  </div>
                ))}
              </div>
              <p>
                The top two return unchanged. The other 22 copy one of these
                four. White stripes mark exact copies.
              </p>
              <h3>
                {ready
                  ? "Change size for the next heat"
                  : "Change size this heat"}
              </h3>
              <div className="pgSwitch">
                {choices.map(({ label }, i) => (
                  <button
                    key={label}
                    disabled={!ready}
                    aria-pressed={g.choice === i}
                    onClick={() => {
                      g.choice = i;
                      if (i === 0) batch(false);
                      refresh();
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <p>{choices[g.choice].info}</p>
              <label className="pgAuto">
                <input
                  type="checkbox"
                  disabled={g.choice === 0 && !auto}
                  checked={auto}
                  onChange={(e) => batch(e.target.checked)}
                />
                Auto-evolve until a lap is complete
              </label>
            </>
          ) : (
            <>
              <h2>What to watch</h2>
              <p>
                Look for the cyan car. The leader’s path shows how far the next
                generation has to beat. Cars can overlap safely.
              </p>
              <p>
                When the heat ends, choose how much the next drivers change.
              </p>
            </>
          )}
          <details>
            <summary>
              Inside {number(driver.id)} · {driver.reason || "Driving rules"}
            </summary>
            <p>
              {driver.parent === null
                ? "Random starting controls."
                : `Inherited from ${number(driver.parent)}. ${driver.changes} of 42 settings changed.`}{" "}
              Five sensors feed a neural network that steers and controls speed.
            </p>
            <div className="pgSensors">
              {driver.sensors.map((s, i) => (
                <div key={i}>
                  <div>
                    <i style={{ height: pct(s) }} />
                  </div>
                  {["Left", "L ↖", "Ahead", "R ↗", "Right"][i]}
                </div>
              ))}
            </div>
            <p>
              Steering ·{" "}
              {Math.abs(driver.steer) < 0.01
                ? "straight"
                : pct(Math.abs(driver.steer)) +
                  (driver.steer < 0 ? " left" : " right")}
              . A car has 21 seconds to finish. Leaving the road, reversing too
              far or stalling ends its run.
            </p>
          </details>
        </section>
      </div>
    </main>
  );
}
