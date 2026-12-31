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
import { W, H, tracks, rays, type Track } from "./driving";
import { trackArt, paint } from "./playground/asphalt";
import {
  choices,
  commandAt,
  front,
  gain,
  garage,
  evolve,
  skipHeat,
  tick,
  testDriver,
  type Garage,
} from "./playground/grid";
import "./playground/play.css";

const pct = (v: number) => (100 * Math.min(1, v)).toFixed(1) + "%";
const seconds = (ticks: number) => (ticks / 60).toFixed(2) + " s";
const number = (id: number) => "#" + String(id + 1).padStart(2, "0");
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
  inspection,
}: {
  g: Garage;
  ghost: boolean;
  chase: boolean;
  inspection: number | null;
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
  const render = useRef<() => void>(() => {});
  useLayoutEffect(() => {
    render.current = () => {
      if (document.hidden) return;
      const canvas = ref.current!;
      const resolution = Math.max(
        0.75,
        Math.min(1.5, (canvas.clientWidth * devicePixelRatio) / W),
      );
      const width = Math.round(W * resolution);
      if (canvas.width !== width) {
        canvas.width = width;
        canvas.height = Math.round(H * resolution);
      }
      if (!chase) camera.current.generation = 0;
      paint(
        canvas.getContext("2d", { alpha: false })!,
        track.current!,
        g.race,
        ghost ? g.first : null,
        chase ? camera.current : null,
        inspection,
      );
    };
    render.current();
  });
  useLayoutEffect(() => {
    const redraw = () => render.current();
    const obs = new ResizeObserver(redraw);
    obs.observe(ref.current!);
    document.addEventListener("visibilitychange", redraw);
    return () => {
      obs.disconnect();
      document.removeEventListener("visibilitychange", redraw);
    };
  }, []);
  return (
    <canvas
      ref={ref}
      width={W * 1.5}
      height={H * 1.5}
      role="img"
      aria-label={
        g.track.name +
        " race. A ring marks the front car while moving, then the best run. Crosses mark exits. " +
        (ghost ? "Dashes show the first winner’s path." : "")
      }
    />
  );
}
function Records({ g }: { g: Garage }) {
  const { results } = g;
  const [selected, select] = useState<number | null>(null);
  if (!results.length) return null;
  const gen =
    selected === null ? results.length : Math.min(results.length, selected);
  const entry = results[gen - 1],
    prior = results[gen - 2];
  const offset = Math.min(
    Math.max(0, results.length - 18),
    Math.max(0, gen - 10),
  );
  const visible = results.slice(offset, offset + 18);
  function inspectGeneration(position: number) {
    select(position === results.length ? null : position);
  }
  return (
    <section className="pgRecords">
      <div className="pgBetween">
        <h2>Lap progress</h2>
        <span>Best / average</span>
      </div>
      <div className="pgBars">
        {visible.map((result, i) => {
          const position = offset + i + 1;
          return (
            <button
              key={position}
              aria-label={"Inspect generation " + position}
              aria-current={position === gen}
              onClick={() => inspectGeneration(position)}
            >
              <span className="pgColumns">
                <i style={{ height: pct(result.best) }} />
                <i style={{ height: pct(result.average) }} />
              </span>
              <span>{position}</span>
            </button>
          );
        })}
      </div>
      <label>
        Inspect generation {gen} ·{" "}
        {gen === 1 ? "Random" : choices[entry.choice].label}
        <input
          type="range"
          min={1}
          max={results.length}
          value={gen}
          disabled={results.length === 1}
          onChange={(e) => inspectGeneration(+e.target.value)}
        />
      </label>
      <p>
        {gen !== results.length && (
          <>Chart only. The track and parents stay on the current heat. </>
        )}
        Best on the left · {pct(entry.best)}
        {entry.finished ? " in " + seconds(entry.ranking[0].finished) : ""}.
        Average on the right · {pct(entry.average)} of a lap
        {prior ? " vs " + pct(prior.average) + " the heat before" : ""}.
      </p>
    </section>
  );
}

function RoadTest({
  original,
  trial,
  close,
  train,
  resume,
}: {
  original: Garage;
  trial: Garage;
  close: () => void;
  train: () => void;
  resume: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const winner = original.race.leader,
    driver = trial.race.leader;
  const [time, seek] = useState(driver.stopped);
  const [playing, play] = useState(false);
  // Replay the recorded test at the simulation's 60 ticks per second.
  // No training or car physics run while scrubbing or replaying.
  const from = useRef(0);
  useEffect(() => {
    if (!playing) return;
    const started = performance.now();
    let frame = 0;
    const advance = (now: number) => {
      const tick = from.current + Math.floor(Math.max(0, now - started) * 0.06);
      seek(Math.min(tick, driver.stopped));
      if (tick >= driver.stopped) play(false);
      else frame = requestAnimationFrame(advance);
    };
    const pause = () => {
      if (document.hidden) play(false);
    };
    document.addEventListener("visibilitychange", pause);
    frame = requestAnimationFrame(advance);
    return () => {
      document.removeEventListener("visibilitychange", pause);
      cancelAnimationFrame(frame);
    };
  }, [driver.stopped, playing]);
  useLayoutEffect(() => {
    dialog.current?.showModal();
  }, []);
  const result = (d: typeof driver) =>
    d.finished ? seconds(d.finished) : pct(d.fitness) + " of a lap";
  return (
    <dialog
      ref={dialog}
      aria-labelledby="pg-transfer-title"
      className="pgTransfer"
      onClose={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) dialog.current?.close();
      }}
    >
      <article>
        <div className="pgTransferHead">
          <h2 id="pg-transfer-title">
            Driver {number(winner.id)} on {trial.track.name}
          </h2>
          <button onClick={() => dialog.current?.close()}>Close</button>
        </div>
        <p>
          Same steering rules, different track. This is a single test. Both
          training runs stay as you left them.
        </p>
        <div className="pgRoad">
          <TrackView
            g={trial}
            ghost={false}
            chase={false}
            inspection={time === driver.stopped ? null : time}
          />
        </div>
        <div className="pgReplay">
          <button
            onClick={() => {
              from.current = time === driver.stopped ? 0 : time;
              if (!playing) seek(from.current);
              play(!playing);
            }}
          >
            {playing ? <Pause size={15} /> : <Play size={15} />}
            {playing
              ? "Pause replay"
              : time === driver.stopped
                ? "Play replay"
                : "Play"}
          </button>
          <label>
            {seconds(time)}
            <input
              aria-label="Test drive time"
              type="range"
              min={0}
              max={driver.stopped}
              value={time}
              aria-valuetext={seconds(time) + " of " + seconds(driver.stopped)}
              onChange={(e) => {
                play(false);
                seek(+e.target.value);
              }}
            />
          </label>
        </div>
        <div className="pgTransferStats">
          <span>
            {original.track.name}
            <b>{result(winner)}</b>
          </span>
          <span>
            {trial.track.name}
            <b>{result(driver)}</b>
          </span>
        </div>
        <p>
          {driver.finished
            ? "The same driver finished both tracks without more training."
            : driver.skipped
              ? "Missed the bend. This simulation stops a car when its measured position jumps between sections of road, even if the car still looks on track."
              : driver.reason +
                ". Winning on " +
                original.track.name +
                " didn’t teach this driver every turn on " +
                trial.track.name +
                "."}
        </p>
        <button className="primary" onClick={train}>
          {resume ? "Resume training on " : "Train new drivers on "}
          {trial.track.name} <ArrowRight size={16} />
        </button>
      </article>
    </dialog>
  );
}
export function Circuit({ active }: { active: boolean }) {
  const [trial, setTrial] = useState<Garage | null>(null);
  useEffect(() => {
    if (!active) setTrial(null);
  }, [active]);
  const [garages] = useState(() => new Map<Track, Garage>());
  const [track, choose] = useState(tracks[0]);
  if (active && !garages.has(track)) garages.set(track, garage(track));
  const g = garages.get(track);
  const [playing, play] = useState(false),
    [playbackRate, pace] = useState(0.5),
    [ghost, show] = useState(true),
    [chase, follow] = useState(false);
  const [, redraw] = useState(0);
  const [auto, batch] = useState(false);
  const [inspect, scrub] = useState<number | null>(null);
  const [backup, remember] = useState<Garage | null>(null);
  const board = useRef<HTMLDivElement>(null);
  const slider = useRef<HTMLInputElement>(null);
  const reviewing = inspect !== null;
  useLayoutEffect(() => {
    if (!active || !reviewing) return;
    slider.current?.focus({ preventScroll: true });
    // Scroll after the review controls take up space in the sticky column.
    // Measuring on click leaves the top bend offscreen on short laptops.
    const top = board.current?.getBoundingClientRect().top;
    if (top !== undefined) window.scrollBy(0, top - 12);
  }, [active, reviewing]);
  function seeRoad() {
    board.current?.scrollIntoView({ block: "nearest" });
  }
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
      if (document.hidden) {
        play(false);
        return;
      }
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
        credit += dt * 0.06 * playbackRate;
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
  }, [active, g, playing, playbackRate, auto]);
  if (!active || !g) return null;
  const r = g.race,
    driver = r.leader,
    car = front(r),
    last = g.results.at(-1);
  const count = r.cars.filter((c) => c.alive).length,
    finished = r.cars.filter((c) => c.finished).length,
    out = r.cars.length - count - finished;
  const next = tracks.find((t) => !garages.get(t)?.results.at(-1)?.finished);
  const testTrack =
    next && next !== track
      ? next
      : tracks[(tracks.indexOf(track) + 1) % tracks.length];
  const idle = !r.tick && r.generation === 1,
    won = !!last?.finished,
    ready = r.done && !playing;
  const first = r.generation > 1 ? g.first : null;
  const setup = r.generation === 1 ? "Random" : choices[g.applied].label;
  const action = playing
    ? "Pause"
    : r.done
      ? "Evolve generation " + (r.generation + 1)
      : idle
        ? "Start first heat"
        : "Resume heat";
  const outcome = !r.done
    ? idle
      ? "Watch one generation"
      : playing
        ? "Follow the ring"
        : "Heat paused"
    : finished
      ? g.results.at(-2)?.finished
        ? "Lap complete"
        : "First full lap!"
      : driver.reason;
  const delta = gain(g);
  const tied = r.cars.filter((c) => c.fitness === driver.fitness).length;
  const terminal =
    first && ghost ? Math.max(first.stopped, driver.stopped) : driver.stopped;
  const inspection =
    ready && inspect !== null ? Math.min(inspect, terminal) : null;
  const command = inspection === null ? car : commandAt(car, inspection);
  function switchTrack(t: Track) {
    play(false);
    batch(false);
    scrub(null);
    setTrial(null);
    choose(t);
    seeRoad();
  }
  function reset() {
    remember(g!);
    garages.delete(track);
    play(false);
    batch(false);
    scrub(null);
    show(true);
    follow(false);
    refresh();
    seeRoad();
  }
  function start(instant: boolean) {
    scrub(null);
    seeRoad();
    if (instant) {
      skipHeat(g!);
      play(false);
      refresh();
    } else {
      if (!playing && r.done) evolve(g!);
      play(!playing);
    }
  }
  return (
    <main className="wrap pgRace">
      {trial && (
        <RoadTest
          original={g}
          trial={trial}
          resume={!!garages.get(trial.track)?.race.tick}
          close={() => setTrial(null)}
          train={() => switchTrack(trial.track)}
        />
      )}
      <div className="intro">
        <h1>Train a driver</h1>
        <p>
          Get one car around the track. Cars steer themselves. You choose how
          the next drivers change.
        </p>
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
        <div className="pgCourseView">
          <div className="pgBoard" ref={board}>
            <div className="pgBar">
              <div className="pgHeatName">
                <strong>
                  <HeatTitle g={g} />
                </strong>
                <span>
                  {r.done && finished ? "Gen " + r.generation + " · " : ""}
                  {setup} · {playbackRate}×
                  {!r.done &&
                    !idle &&
                    " · " + (playing ? seconds(r.tick) : "Paused")}
                </span>
              </div>{" "}
              <button
                className="pgCamera"
                aria-pressed={chase}
                onClick={() => {
                  follow(!chase);
                  seeRoad();
                }}
              >
                <Camera />
                {chase ? "Full track" : "Follow leader"}
              </button>
            </div>
            <div className="pgRoad">
              <TrackView
                g={g}
                ghost={ghost && !!first}
                chase={chase}
                inspection={inspection}
              />
              <div className="pgHUD">
                {idle ? (
                  <span>24 cars share the start · Watch the ring</span>
                ) : inspection !== null ? (
                  <>
                    <span>Path review · {seconds(inspection)}</span>
                    <span>Best {number(driver.id)}</span>
                  </>
                ) : r.done ? (
                  <>
                    <span>
                      Best {number(driver.id)} · {seconds(driver.stopped)}
                    </span>
                    <span>
                      {finished ? finished + " finished" : out + " out"}
                    </span>
                  </>
                ) : (
                  <>
                    <span>Front {number(car.id)}</span>
                    <span>
                      {count} driving · {out} out
                      {finished ? " · " + finished + " home" : ""}
                    </span>
                  </>
                )}
              </div>
            </div>
            <div className="pgStripe">
              <i style={{ width: pct(driver.fitness) }} />
              {first && ghost && <b style={{ left: pct(first.fitness) }} />}
            </div>
            {inspection !== null && (
              <div className="pgReview">
                <label>
                  {first && ghost ? "Compare paths" : "Best path"} ·{" "}
                  {seconds(inspection)}
                  <input
                    ref={slider}
                    aria-valuetext={seconds(inspection)}
                    aria-label="Time along best path"
                    type="range"
                    min={0}
                    max={Math.ceil(terminal / 3)}
                    value={Math.ceil(inspection / 3)}
                    onChange={(e) => scrub(+e.target.value * 3)}
                  />
                </label>
                <button onClick={() => scrub(null)}>Exit review</button>
                <p>
                  The ring follows this heat.{" "}
                  {first && ghost && "The dot follows Gen 1."} Samples every
                  0.05 s. A marker stays where the car stopped.
                </p>
              </div>
            )}
          </div>
          <details
            className="pgTelemetry"
            onToggle={(e) => {
              if (
                e.currentTarget.open &&
                matchMedia("(max-width:980px)").matches
              )
                board.current?.scrollIntoView({ block: "start" });
            }}
          >
            <summary>
              {idle
                ? "How sensors work"
                : "Inside " + number(car.id) + " · Sensors"}
            </summary>
            {!!r.tick && (
              <>
                <div className="pgSensors">
                  {rays.map((ray, i) => (
                    <div key={i}>
                      <div>
                        {command && (
                          <i
                            style={{ height: pct(command.sensors[i]) }}
                            aria-label={pct(command.sensors[i]) + " clear"}
                            role="img"
                          />
                        )}
                      </div>
                      {ray === 0
                        ? "Ahead"
                        : Math.round((Math.abs(ray) * 180) / Math.PI) +
                          "° " +
                          (ray < 0 ? "L" : "R")}
                    </div>
                  ))}
                </div>
                <p className="pgCommand">
                  {!command ? (
                    "At the start. Move forward to see the first recorded command."
                  ) : (
                    <>
                      {inspection === null
                        ? "Last steering command"
                        : "Steering at " +
                          seconds(Math.min(inspection, car.stopped))}{" "}
                      ·{" "}
                      {Math.abs(command.steer) < 0.01
                        ? "straight"
                        : pct(Math.abs(command.steer)) +
                          (command.steer < 0 ? " left" : " right")}
                      .{" "}
                      {car.parent === null
                        ? "Random start."
                        : "From " +
                          number(car.parent) +
                          " with " +
                          car.changes +
                          " of 42 settings changed."}
                    </>
                  )}
                </p>
              </>
            )}
            <p>
              Taller bars mean more open road. The five readings guide steering
              and speed.
            </p>
          </details>
          <div className="pgTools">
            <button
              aria-label="Reset track"
              title={"Reset " + track.name + " only"}
              onClick={reset}
            >
              <RotateCcw />
              Reset {track.name}
            </button>
            {first && (
              <button
                aria-pressed={ghost}
                onClick={() => {
                  show(!ghost);
                  seeRoad();
                }}
              >
                <Eye />
                Gen 1 trail
              </button>
            )}
            {ready && inspection === null && (
              <button
                onClick={() => {
                  scrub(0);
                  show(true);
                }}
              >
                Review best path
              </button>
            )}
          </div>
        </div>
        <div className="pgRight">
          <div className="pgCoach">
            <div
              className="pgResult"
              role="status"
              aria-live={playing ? "off" : "polite"}
            >
              <div className="pgBetween">
                <h2>{outcome}</h2>
                {!idle && (
                  <div className="pgMark">
                    <strong>{pct(driver.fitness)}</strong>
                    <span>{r.done ? "of lap" : "best"}</span>
                  </div>
                )}
              </div>
              <p>
                {idle
                  ? "Watch 24 drivers race, or skip straight to the result."
                  : !r.done
                    ? "× marks exits. Best keeps the furthest distance, even after a crash."
                    : (finished
                        ? number(driver.id) +
                          (tied > 1 ? " tied at " : " won in ") +
                          seconds(driver.finished) +
                          ". "
                        : (driver.skipped
                            ? "Track position jumped at a bend. This can end a run even on asphalt. "
                            : "") +
                          pct(1 - driver.fitness) +
                          " of the lap left. ") +
                      (delta ?? "The best four pass on their rules.")}
              </p>
              {first && (
                <div className="pgDelta">
                  Gen 1 · {pct(first.fitness)} {ghost && "· dashed path"}{" "}
                  {r.done && tied > 1 && "· " + tied + " tied for best"}
                </div>
              )}
            </div>
            {r.done && (
              <div className="pgPlan">
                <h3>How much should the next drivers change?</h3>
                <div
                  className="pgSwitch"
                  role="group"
                  aria-label="Change inherited rules next heat"
                >
                  {choices.map(({ label }, i) => (
                    <button
                      key={label}
                      disabled={!ready}
                      aria-pressed={g.choice === i}
                      onClick={() => {
                        g.choice = i;
                        if (!i) batch(false);
                        refresh();
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <p role="status">{choices[g.choice].info}</p>
              </div>
            )}
            <div className="pgControls">
              <button className="primary" onClick={() => start(false)}>
                {playing ? <Pause /> : <Play />}
                {action}
              </button>
              <button
                aria-label={r.done ? "Next result" : "Finish heat"}
                onClick={() => start(true)}
              >
                <StepForward />
                {r.done ? "Next result" : "Finish heat"}
              </button>
            </div>
            <div className="pgSpeeds" role="group" aria-label="Heat speed">
              <span>Speed</span>
              {[0.5, 1, 4, 16].map((n) => (
                <button
                  key={n}
                  aria-label={"Race speed " + n}
                  aria-pressed={playbackRate === n}
                  onClick={() => pace(n)}
                >
                  {n}×
                </button>
              ))}
            </div>
            {ready && won && (
              <>
                <button
                  className="pgAdvance"
                  onClick={() => setTrial(testDriver(testTrack, driver))}
                >
                  Test {number(driver.id)} on {testTrack.name}
                  <ArrowRight size={16} />
                </button>
                {next && (
                  <button
                    className="pgAdvance"
                    onClick={() => switchTrack(next)}
                  >
                    {garages.get(next)?.race.tick
                      ? "Resume training on "
                      : "Train new drivers on "}
                    {next.name}
                  </button>
                )}
              </>
            )}
            {last && (
              <p className="pgInheritance">
                {r.done && driver.parent !== null && (
                  <>
                    {number(driver.id)} inherited{" "}
                    {driver.genes.length - driver.changes} of{" "}
                    {driver.genes.length} settings unchanged from{" "}
                    {number(driver.parent)}.{" "}
                  </>
                )}
                {driver.parent === null &&
                  "The top two return. The other 22 inherit from the best four."}
              </p>
            )}
            {last && (
              <label className="pgAuto">
                <input
                  type="checkbox"
                  disabled={!g.choice}
                  checked={auto}
                  onChange={(e) => batch(e.target.checked)}
                />
                <span>
                  Auto-evolve until a lap is complete
                  {auto && !playing && (
                    <small>
                      {r.done
                        ? "Press Evolve to start the next heat."
                        : "Resume this heat to keep evolving."}
                    </small>
                  )}
                </span>
              </label>
            )}
            {backup?.track === track && (
              <button
                onClick={() => {
                  garages.set(track, backup);
                  remember(null);
                  scrub(null);
                  play(false);
                  batch(false);
                  refresh();
                }}
              >
                Undo {track.name} reset
              </button>
            )}
          </div>
          <div className="pgNotes">
            <div className="pgCount">
              <Flag size={16} />
              {
                tracks.filter((t) => garages.get(t)?.results.at(-1)?.finished)
                  .length
              }{" "}
              / 3 tracks cleared
            </div>
            {won && !next && ready && (
              <div className="pgFinish">
                <h2>
                  <Flag /> All tracks cleared
                </h2>
                {tracks.map((t) => (
                  <div key={t.name} className="pgBetween">
                    {t.name}
                    <span>
                      {seconds(
                        garages.get(t)!.results.at(-1)!.ranking[0].finished,
                      )}
                    </span>
                  </div>
                ))}
                <p>Keep evolving to beat these times.</p>
              </div>
            )}
            <details>
              <summary>How the cars drive</summary>
              <p>
                Five sensors look ahead, left and right. Taller bars mean more
                open road. The network turns these readings into steering and
                speed. Its 42 settings stay fixed during a heat.
              </p>
              <p>
                Drive furthest along the road in 21 seconds. A full lap beats
                any shorter run. Among finishers, fastest wins. Leaving the
                road, reversing too far or stalling ends the run.
              </p>
              {car.skipped > 0 && (
                <p>
                  The nearest road position jumped {car.skipped.toFixed(1)}{" "}
                  units in one tick. A jump above 18 counts as cutting a corner.
                </p>
              )}
            </details>
            {last && (
              <details>
                <summary>
                  Gen {g.results.length} · Parents &amp; records
                </summary>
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
                  {r.done && (
                    <>Heat time · {seconds(r.tick)} for all 24 to stop. </>
                  )}
                  White stripes mark unchanged copies. The road and starting
                  positions stay fixed. Keeping the leaders protects the best
                  result, but the average can fall.
                </p>
                <Records key={track.name} g={g} />
              </details>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
