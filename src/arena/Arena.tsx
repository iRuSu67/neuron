import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  ArrowRight,
  ListOrdered,
  ChevronDown,
  CircleHelp,
  Dna,
  Eye,
  Flag,
  Gauge,
  History,
  MapPin,
  Pause,
  Play,
  RotateCcw,
  Settings2,
  StepForward,
  Timer,
  Trophy,
  TrendingUp,
  X,
} from "lucide-react";
import { HZ, TICKS, score, training, type Walker } from "./physics.ts";
import { SIZE, type Population } from "./evolution.ts";
import { outcome, teams, type Match, type Pair } from "./match.ts";
import { defaults, Session, type Mode } from "./session.ts";
import { scene } from "./landscape.ts";
import { metres, number } from "./evidence.ts";
import { Story, Selection, Next } from "./Story";
import "./arena.css";

const paints = ["var(--kestrel)", "var(--vesper)"];

const indices = [0, 1] as const;

function Mark({ team }: { team: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill={paints[team]}
      aria-hidden="true"
    >
      {team === 0 ? (
        <path d="M1 4L10 5 15 11 11 11 9 9 5 9ZM7 11H15L21 4H24L14 20H10L13 15H10Z" />
      ) : (
        <path d="M1 5H6L12 16 18 5H23L14 21H10ZM9 5H15L12 11Z" />
      )}
    </svg>
  );
}

function Chart({ labs }: { labs: Pair<Population> }) {
  const [pick, select] = useState<number | null>(null);
  const rows = labs[0].history;
  if (!rows.length) return null;
  const at =
    pick === null
      ? rows.length - 1
      : Math.min(rows.length - 1, Math.max(0, pick - rows[0].generation));
  const readout =
    "Gen " +
    rows[at].generation +
    " · " +
    indices
      .map((i) => teams[i] + " " + metres(labs[i].history[at].best))
      .join(" · ");
  const point = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.pointerType !== "mouse" && !e.buttons && e.type !== "pointerdown")
      return;
    const matrix = e.currentTarget.getScreenCTM();
    if (!matrix) return;
    const { x } = new DOMPoint(e.clientX, e.clientY).matrixTransform(
      matrix.inverse(),
    );
    const index = Math.round(
      Math.min(1, Math.max(0, (x - 34) / 273)) * (rows.length - 1),
    );
    select(rows[index].generation);
  };
  const high = Math.max(
    100,
    ...labs.map((p) => Math.ceil(p.history.at(-1)!.best / 200) * 200),
  );
  const x = (i: number) => 34 + (273 * i) / Math.max(1, rows.length - 1);
  const y = (cm: number) => 108 - (98 * cm) / high;
  return (
    <>
      <div className="ar-label ar-scoreline">
        {pick === null ? (
          <>
            <TrendingUp />
            Best score by generation
          </>
        ) : (
          <span>{readout}</span>
        )}
      </div>
      <svg
        className="ar-chart"
        viewBox="0 0 316 135"
        role="slider"
        aria-label="Compare scores by generation"
        aria-valuemin={rows[0].generation}
        aria-valuemax={rows.at(-1)!.generation}
        aria-valuenow={rows[at].generation}
        aria-valuetext={readout}
        tabIndex={0}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          point(e);
        }}
        onPointerMove={point}
        onPointerLeave={(e) => {
          if (
            e.pointerType === "mouse" &&
            document.activeElement !== e.currentTarget
          )
            select(null);
        }}
        onFocus={() => select((current) => current ?? rows.at(-1)!.generation)}
        onBlur={() => select(null)}
        onKeyDown={(e) => {
          const targets: Record<string, number> = {
            ArrowLeft: at - 1,
            ArrowDown: at - 1,
            ArrowRight: at + 1,
            ArrowUp: at + 1,
            Home: 0,
            End: rows.length - 1,
          };
          if (e.key === "Escape") select(null);
          if (e.key in targets) {
            e.preventDefault();
            select(
              rows[Math.min(rows.length - 1, Math.max(0, targets[e.key]))]
                .generation,
            );
          }
        }}
      >
        {[0, 0.5, 1].map((t) => (
          <g key={t}>
            <path
              d={"M34 " + y(t * high) + "h273"}
              stroke="var(--edge)"
              strokeDasharray={t ? "3 4" : ""}
            />
            <text x={0} y={y(t * high) + 4}>
              {(high * t) / 100}m
            </text>
          </g>
        ))}
        {pick !== null && (
          <path
            d={"M" + x(at) + " 6V112"}
            stroke="var(--soft)"
            strokeDasharray="3 3"
          />
        )}
        {indices.map((j) => {
          const path = labs[j].history
            .map((r, i) => (i ? "L" : "M") + x(i) + " " + y(r.best))
            .join("");
          return (
            <g key={j}>
              <defs>
                <linearGradient id={"ar-fill-" + j} x1="0" x2="0" y1="0" y2="1">
                  <stop stopColor={paints[j]} stopOpacity=".15" />
                  <stop offset="1" stopColor={paints[j]} stopOpacity=".01" />
                </linearGradient>
              </defs>
              <path d={path + "V108H34Z"} fill={"url(#ar-fill-" + j + ")"} />
              <path
                d={path}
                fill="none"
                stroke={paints[j]}
                strokeWidth="2"
                strokeDasharray={j ? "5 3" : ""}
                strokeLinejoin="round"
              />
              {labs[j].history.map((r, i) => (
                <circle
                  key={i}
                  cx={x(i)}
                  cy={y(r.best)}
                  r={
                    pick !== null && i === at
                      ? 4.8
                      : i === rows.length - 1
                        ? 3.6
                        : rows.length <= 14
                          ? 2
                          : 0
                  }
                  fill={paints[j]}
                >
                  <title>
                    {teams[j] +
                      " · Gen " +
                      r.generation +
                      " · " +
                      metres(r.best)}
                  </title>
                </circle>
              ))}
            </g>
          );
        })}
        {rows.map(
          (r, i) =>
            (i === rows.length - 1 ||
              (i % Math.ceil(rows.length / 8) === 0 &&
                ((rows.length - 1 - i) * 273) / (rows.length - 1) > 25)) && (
              <text key={r.generation} x={x(i)} y="130" textAnchor="middle">
                {r.generation}
              </text>
            ),
        )}
      </svg>
    </>
  );
}

export type Controls = {
  s: Session;
  act: (fn: () => void) => void;
  canvas: React.RefObject<HTMLCanvasElement | null>;
};

function Evolution({ s, act, canvas }: Controls) {
  return (
    <>
      <div className="ar-sub">
        <strong>Generation {s.labs[0].generation}</strong>
        <span>{SIZE} per team</span>
      </div>
      <div className="ar-chartbox">
        {s.completed ? (
          <Chart labs={s.labs} />
        ) : (
          <div className="ar-learn">
            <h2>Who earns distance?</h2>
            <p>
              Two different feet must step. Forward movement counts on firm
              ground, minus foot slip. A fall scores zero.
            </p>
            <p>
              The best two will return unchanged. The rest inherit variations
              from the top six.
            </p>
          </div>
        )}
      </div>
      <div className="ar-teams">
        <p>
          {s.completed
            ? s.replay
              ? "Switch replay team · Gen " + s.completed + " best"
              : "Watch #01 · Team best in Gen " + s.completed
            : "Choose a team to watch"}
        </p>
        {indices.map((i) => (
          <button
            className="ar-lineage"
            data-team={i}
            key={i}
            aria-pressed={i === s.focus}
            aria-label={"Watch " + teams[i]}
            onClick={() =>
              act(() => {
                s.focus = i;
                if (s.replay?.comparison) s.compareGenerations();
                canvas.current?.scrollIntoView({ block: "nearest" });
              })
            }
          >
            <Mark team={i} />
            <span>{teams[i]}</span>
            <small>
              Seed {s.labs[i].config.seed}
              <br />
              Mutation {s.labs[i].config.mutation.toFixed(2)}
            </small>
            <b style={{ color: paints[i] }}>
              {s.completed ? metres(s.labs[i].history.at(-1)!.best) : "—"}
            </b>
            <Eye size={16} />
          </button>
        ))}
      </div>
      {s.completed > 1 && (
        <div className="ar-replays">
          {s.completed > 1 && (
            <button
              disabled={s.warming}
              className="ar-compare"
              onClick={() => {
                act(() => s.compareGenerations());
                canvas.current?.scrollIntoView({ block: "start" });
              }}
            >
              Compare Gen 1 vs Gen {s.completed}
            </button>
          )}
          {s.completed > 1 && (
            <button
              disabled={s.warming}
              onClick={() => {
                act(() => s.playReplay(true));
                canvas.current?.scrollIntoView({ block: "start" });
              }}
            >
              <History /> Replay Gen 1
            </button>
          )}
        </div>
      )}
    </>
  );
}

function Ranking({ match }: { match: Match }) {
  const tournament = match.courses.length > 1;
  const shown: Pair<number> = tournament
    ? match.totals
    : [score(match.runners[0]), score(match.runners[1])];
  const winner = outcome(shown);
  return (
    <>
      <div className="ar-rank">
        <div className="ar-sub">
          <strong>{tournament ? "Standings" : "Race scores"}</strong>
          <span className={match.done ? "ar-result" : undefined}>
            {match.done
              ? winner === "Tie"
                ? "Tie"
                : winner + " wins"
              : tournament
                ? match.results.length +
                  " / " +
                  match.courses.length +
                  " complete"
                : match.tick
                  ? winner === "Tie"
                    ? "Tied"
                    : winner + " leads"
                  : "At the gate"}
          </span>
        </div>
        {(match.done && shown[1] > shown[0] ? [1, 0] : indices).map((i) => (
          <div className="ar-entry" key={i}>
            <span>{shown[i] >= shown[1 - i] ? "1" : "2"}</span>
            <Mark team={i} />
            {teams[i]}
            <b style={{ color: paints[i] }}>
              {!tournament && match.runners[i].fallen ? "Fall · " : ""}
              {metres(shown[i])}
            </b>
          </div>
        ))}
      </div>
      {tournament ? (
        <div className="ar-breakdown">
          <table aria-label="Held-out scores in metres">
            <thead>
              <tr>
                <th>Course / seed</th>
                <th>Kestrel</th>
                <th>Vesper</th>
                <th>Winner</th>
              </tr>
            </thead>
            <tbody>
              {match.courses.map((c, i) => {
                const result = match.results[i];
                return (
                  <tr
                    key={c.seed}
                    aria-current={
                      i === match.index && !match.done ? "step" : undefined
                    }
                  >
                    <td>
                      {c.name}
                      <small> #{c.seed}</small>
                    </td>
                    {indices.map((j) => (
                      <td key={j}>
                        {result
                          ? result.falls[j]
                            ? "Fall"
                            : (result.scores[j] / 100).toFixed(2)
                          : "—"}
                      </td>
                    ))}
                    <td>{result ? outcome(result.scores) : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {match.results.map((result, i) =>
            result.contacts.map(
              (hit, j) =>
                hit && (
                  <p className="ar-fall" key={i + "." + j}>
                    <b>
                      {match.courses[i].name} · {teams[j]}
                    </b>{" "}
                    {hit.reason} at {(hit.tick / HZ).toFixed(2)} s. Zero metres.
                  </p>
                ),
            ),
          )}
          <p>
            Add the metres, with zero for falls. Equal totals tie. These five
            courses were excluded from training. One result can’t establish a
            best method.
          </p>
        </div>
      ) : (
        <div className="ar-racedata">
          <div className="ar-label">
            <Gauge /> Live comparison
          </div>
          <table>
            <thead>
              <tr>
                <th>Telemetry</th>
                <th>Kestrel</th>
                <th>Vesper</th>
              </tr>
            </thead>
            <tbody>
              {["Body", "Steps", "Supported", "Slip penalty"].map(
                (label, i) => (
                  <tr key={label}>
                    <td>{label}</td>
                    {match.runners.map((w, j) => (
                      <td key={j}>
                        {
                          [
                            metres(w.x * 100),
                            w.steps,
                            metres(w.progress * 100),
                            metres(w.slip * 100),
                          ][i]
                        }
                      </td>
                    ))}
                  </tr>
                ),
              )}
            </tbody>
          </table>
          <p>
            Positions show the torso. The higher score after six seconds wins. A
            fall ends that walker’s run.
          </p>
        </div>
      )}
    </>
  );
}

function Stage({
  s,
  act,
  canvas,
  rosters,
  held,
  resume,
}: Controls & { rosters: Walker[][]; held: boolean; resume: () => void }) {
  const [confirming, confirm] = useState(false);
  useEffect(() => confirm(false), [s.mode, s.labs, s.replay, s.warming]);
  const lab = s.labs[s.focus];
  const match = s.match,
    course = match?.course ?? training,
    w = s.subject;
  const replay = s.replay;
  const pair = match?.runners ?? (replay?.comparison ? replay.walkers : null);
  const gen = replay ? (replay.first ? 1 : s.completed) : lab.generation;
  const id = replay
    ? replay.first
      ? rosters[s.focus].indexOf(lab.first!) + 1
      : lab.rankedIds[replay.rank]
    : 1;
  const label = s.warming
    ? held
      ? "Resume training"
      : "Training…"
    : s.playing
      ? "Pause"
      : replay
        ? replay.tick === TICKS
          ? "Play again"
          : "Resume replay"
        : match
          ? match.done
            ? "Run again"
            : match.tick
              ? "Resume"
              : s.mode === "Race"
                ? "Start race"
                : "Run tournament"
          : s.tick > 0 && s.tick < TICKS
            ? "Resume"
            : s.completed
              ? "Watch next round"
              : "Start training";
  return (
    <section className="ar-field" aria-label="Simulation">
      <div className={"ar-stage" + (pair ? " ar-paired" : "")}>
        <canvas
          ref={canvas}
          role="img"
          aria-label={
            (match
              ? "Kestrel above, Vesper below"
              : pair
                ? "First champion above, latest champion below"
                : teams[s.focus]) +
            " on " +
            course.name +
            ". Contact lights appear under grounded feet."
          }
        />
        <div className="ar-hud">
          <span>
            <MapPin />
            {course.name}
            <em>#{course.seed}</em>
          </span>
          <span>
            <Timer />
            {(s.tick / HZ).toFixed(2)}
            <em>/ 6 s</em>
          </span>
        </div>
        {s.warming ? (
          <div className="ar-warming">
            {held ? "Paused" : "Training"} · {s.completed} / {s.target}
          </div>
        ) : pair ? (
          pair.map((agent, i) => (
            <div
              key={i}
              className={"ar-runner ar-lane" + i}
              style={{ color: paints[match ? i : s.focus] }}
            >
              <Mark team={match ? i : s.focus} />
              {match ? teams[i] : "Gen " + (i ? s.completed : 1)}{" "}
              <b>{agent.fallen ? "Fall" : metres(score(agent))}</b>
            </div>
          ))
        ) : (
          <div className="ar-readout">
            <span style={{ color: paints[s.focus] }}>
              <Mark team={s.focus} />
              {teams[s.focus]}
            </span>
            <em>
              Gen {gen} · {number(id)}
              {w.fallen ? " · Fallen" : ""}
            </em>
            <strong>Score {metres(score(w))}</strong>
          </div>
        )}
        {replay && (
          <div className="ar-event ar-film">
            Replay{replay.comparison ? " · " + teams[s.focus] : ""}
          </div>
        )}
        {match && (
          <div className="ar-event">
            {match.courses.length > 1
              ? "Course " +
                (match.index + 1) +
                " / " +
                match.courses.length +
                (match.tick === TICKS
                  ? " · " + outcome(match.results[match.index].scores)
                  : "")
              : match.done
                ? outcome(match.totals) === "Tie"
                  ? "Tie"
                  : outcome(match.totals) + " wins"
                : match.tick === 0
                  ? "6-second race"
                  : match.tick > 5 * HZ
                    ? "Final second"
                    : "Race"}
          </div>
        )}
        <div className="ar-clock">
          <div style={{ width: (100 * s.tick) / TICKS + "%" }} />
        </div>
      </div>
      {!pair && !s.warming && (
        <div className="ar-motion">
          <span>
            {number(id)} moved <b>{metres(w.x * 100)}</b>
          </span>
          <span>
            {number(id)} steps <b>{w.steps}</b>
          </span>
          <span>
            {s.completed
              ? "G" + s.completed + " best " + number(lab.rankedIds[0])
              : "Team best"}{" "}
            <b>{lab.champion ? metres(score(lab.champion)) : "pending"}</b>
          </span>
        </div>
      )}
      {!s.warming &&
        (pair ?? [w]).map(
          (runner, i) =>
            runner.contact && (
              <div className="ar-incident" key={i}>
                <span aria-hidden="true">×</span>
                {pair
                  ? (match ? teams[i] : "Gen " + (i ? s.completed : 1)) + " · "
                  : ""}
                {runner.contact.reason} at{" "}
                {(runner.contact.tick / HZ).toFixed(2)} s. Score reset to zero.
              </div>
            ),
        )}
      <Story s={s} act={act} canvas={canvas} />
      <div className="ar-controls">
        <button
          className="ar-primary"
          disabled={s.warming && !held}
          onClick={() => {
            confirm(false);
            if (s.warming) resume();
            else act(() => s.toggle());
          }}
        >
          {s.playing ? <Pause /> : <Play />}
          {label}
        </button>
        <button
          className="ar-next"
          disabled={s.warming || match?.done || replay?.tick === TICKS}
          aria-label={
            match
              ? "Finish " + s.mode
              : replay
                ? "Finish replay"
                : s.tick === TICKS
                  ? "Advance one generation"
                  : "Finish generation"
          }
          onClick={() => {
            confirm(false);
            act(() => s.finish());
          }}
        >
          <StepForward />
          {match || replay || s.tick !== TICKS
            ? "Skip to result"
            : "Skip next round"}
        </button>
        {!match && !replay && !s.warming && s.tick === TICKS && (
          <button
            className="ar-watch"
            onClick={() => {
              act(() => s.playReplay(false));
              canvas.current?.scrollIntoView({ block: "nearest" });
            }}
          >
            <Play /> Replay winner {number(lab.rankedIds[0])}
          </button>
        )}
        <div className="ar-speed" role="group" aria-label="Simulation speed">
          {[1, 4, 12].map((n) => (
            <button
              key={n}
              aria-pressed={s.speed === n}
              onClick={() =>
                act(() => {
                  s.speed = n;
                })
              }
            >
              {n}×
            </button>
          ))}
        </div>
        {!replay && (
          <button
            className="ar-reset"
            disabled={s.warming}
            aria-label={match ? "Reset event" : "Reset teams"}
            title={match ? "Restart event" : "Reset both teams"}
            onClick={() => {
              act(() => {
                s.playing = false;
              });
              confirm(!confirming);
            }}
          >
            <RotateCcw />
          </button>
        )}
      </div>
      {confirming && (
        <div className="ar-confirm">
          <p>
            {match
              ? "Clear this event? Training stays intact."
              : "Erase both teams’ progress and results? Seeds and mutation stay the same."}
          </p>
          <button onClick={() => confirm(false)}>Cancel</button>
          <button
            onClick={() => {
              act(() => s.reset());
              confirm(false);
            }}
          >
            {match ? "Restart event" : "Erase training"}
          </button>
        </div>
      )}
      <Next s={s} act={act} canvas={canvas} />
      {!pair && !s.warming && (
        <details className="ar-feet">
          <summary>Foot contact &amp; leg controls</summary>
          <Signals w={s.subject} team={s.focus} />
        </details>
      )}
    </section>
  );
}

function Signals({ w, team }: { w: Walker; team: number }) {
  return (
    <div className="ar-signals" style={{ color: paints[team] }}>
      <div className="ar-label">
        <Activity /> {w.steps} {w.steps === 1 ? "step" : "steps"}{" "}
        <small>Contact · swing / lift</small>
      </div>
      <div className="ar-motors" style={{ color: paints[team] }}>
        {["Rear L", "Front L", "Rear R", "Front R"].map((name, i) => {
          const f = w.feet[i];
          return (
            <div key={name}>
              <span>
                <i
                  style={{ color: paints[team] }}
                  data-on={f.planted}
                  aria-label={f.planted ? "On ground" : "Lifted"}
                />
                {name}
              </span>
              {[f.tx, f.ty].map((v, k) => (
                <div
                  className="ar-meter"
                  key={k}
                  aria-label={(k ? "Lift " : "Swing ") + v.toFixed(2)}
                >
                  <div
                    style={{
                      left: 50 + 50 * Math.min(0, v) + "%",
                      width: 50 * Math.abs(v) + "%",
                    }}
                  />
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Trials({ s, act, canvas }: Controls) {
  const lab = s.labs[s.focus];
  const [rank, pick] = useState(0);
  const point = lab.history.at(-1);
  if (!point)
    return (
      <div>
        <h2>
          <ListOrdered />
          Walker replays
        </h2>
        <p>Finish a generation to replay any of its 24 walkers.</p>
      </div>
    );
  return (
    <div className="ar-trials">
      <h2>
        <ListOrdered />
        Gen {point.generation} replays<small>Mean {metres(point.mean)}</small>
      </h2>
      <div>
        <select
          aria-label="Replay by rank"
          value={rank}
          onChange={(e) => pick(Number(e.currentTarget.value))}
        >
          {lab.ranked.map((w, i) => (
            <option key={i} value={i}>
              Rank {i + 1} · {number(lab.rankedIds[i])} ·{" "}
              {w.fallen ? "Fall" : metres(score(w))}
            </option>
          ))}
        </select>
        <button
          disabled={s.warming}
          onClick={() => {
            act(() => s.playReplay(false, rank));
            canvas.current?.scrollIntoView({ block: "start" });
          }}
        >
          <Play />
          Replay
        </button>
      </div>
    </div>
  );
}

function Guide({ s, act, canvas }: Controls) {
  const match = s.match;
  return (
    <section className="ar-guide">
      {!match && !s.replay?.comparison && (
        <>
          <Trials s={s} act={act} canvas={canvas} />
        </>
      )}
      <div className="ar-watch">
        <h2>
          <CircleHelp />
          {match || s.replay?.comparison
            ? "How scoring works"
            : "What to watch"}
        </h2>
        <p>
          {match || s.replay?.comparison
            ? "Two feet must step before distance counts. Only supported travel scores, up to 0.9 m per step. Foot slip costs distance. Falling scores zero. Equal scores to the centimetre tie."
            : "Lit dots show ground contact. Each bar pair shows swing above lift. A knee or body touching the ground or a tilt past 50.4° ends the run. The red cross marks where it happened."}
        </p>
      </div>
      <details>
        <summary>
          Inside the experiment <ChevronDown />
        </summary>
        <div>
          <p>
            <b>Training.</b> Both teams start with independent random weights.
            Reset starts from scratch with the same seeds. Start training
            watches a full trial. Skip to result computes the rest. Watch next
            round starts another trial. Skip next round computes that trial
            instantly.
          </p>
          <p>
            <b>Replays.</b> Choose a rank to inspect any member of the last
            completed generation. Changing teams follows the same rank. The body
            and all four legs are simulated again at the selected speed.
          </p>
          <p>
            <b>Selection.</b> Seeds set the initial weights and the mutation
            stream. Higher mutation makes larger weight changes. Each team keeps
            two elites. The other 22 inherit mutated weights from its best six.
            You see one walker per team, the returning champion after the first
            trial. The graph shows up to 64 completed generations.
          </p>
          <p>
            <b>Movement.</b> Four foot sensors, pitch, turn rate and two
            velocities feed four recurrent neurons. Eight outputs move spring
            actuators at 30 Hz. Gravity, friction and joint limits run at 120
            Hz. A speed change only groups more ticks.
          </p>
          <p>
            <b>Scoring.</b> Net centre-of-mass travel at the last firm contact,
            less average foot slip, rounded to centimetres. Two different feet
            must lift and replant. Credit is limited to 0.9 m per step. A fall
            or backward finish scores zero. The stage shows the score. The race
            table also shows torso position. Separate cameras follow the two
            runners when the gap is wide.
          </p>
          <p>
            <b>Competition.</b> Race and Tournament copy the latest completed
            champions. Five fixed test seeds never enter selection. The highest
            total wins. Set identical seeds and mutation to check a tie. Replays
            don’t train or change results. Finish a generation to enter either
            event.
          </p>
        </div>
      </details>
    </section>
  );
}

function Setup({
  s,
  act,
  close,
}: Omit<Controls, "canvas"> & { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [config, edit] = useState(() =>
    s.labs.map((lab) => ({ ...lab.config, seed: String(lab.config.seed) })),
  );
  const budget = s.completed > 0 && s.completed <= 48 ? s.completed : 0;
  const [target, setTarget] = useState(budget);
  const options = Array.from(new Set([0, 1, 4, 8, 12, 24, 48, budget])).sort(
    (a, b) => a - b,
  );
  useEffect(() => {
    const d = dialog.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog ref={dialog} aria-labelledby="ar-title" onCancel={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const config = (i: number) => ({
            seed: Number(data.get("seed" + i)),
            mutation: Number(data.get("mutation" + i)),
          });
          act(() => {
            s.switchTo("Train");
            s.configure(
              [config(0), config(1)],
              Number(data.get("generations")),
            );
          });
          close();
        }}
      >
        <div className="ar-row">
          <h2 id="ar-title">Team setup</h2>
          <button type="button" aria-label="Close setup" onClick={close}>
            <X />
          </button>
        </div>
        <p>
          A seed sets the starting controls and random choices. Higher mutation
          makes larger changes to inherited settings. It first matters in
          generation 2.
        </p>
        <div className="ar-presets">
          <button
            type="button"
            onClick={() => {
              edit(
                config.map((c, i) => ({
                  ...c,
                  seed: config[0].seed,
                  mutation: i ? 0.7 : 0.15,
                })),
              );
              setTarget(8);
            }}
          >
            Vary only mutation
          </button>
          <button
            type="button"
            onClick={() => {
              edit([config[0], { ...config[0] }]);
              setTarget(8);
            }}
          >
            Identical teams
          </button>
        </div>
        {indices.map((i) => (
          <fieldset key={i}>
            <legend style={{ color: paints[i] }}>{teams[i]}</legend>
            <label>
              Seed
              <input
                type="number"
                name={"seed" + i}
                aria-label={teams[i] + " seed"}
                required
                min={0}
                max={999999}
                step={1}
                value={config[i].seed}
                onChange={(e) =>
                  edit(
                    config.map((c, j) =>
                      j === i ? { ...c, seed: e.target.value } : c,
                    ),
                  )
                }
              />
            </label>
            <label>
              Mutation
              <select
                name={"mutation" + i}
                aria-label={teams[i] + " mutation"}
                value={config[i].mutation}
                onChange={(e) =>
                  edit(
                    config.map((c, j) =>
                      j === i ? { ...c, mutation: +e.target.value } : c,
                    ),
                  )
                }
              >
                <option value="0.15">Low · 0.15</option>
                <option value="0.36">Medium · 0.36</option>
                <option value="0.7">High · 0.70</option>
              </select>
            </label>
          </fieldset>
        ))}
        <label className="ar-budget">
          Fast-forward
          <select
            name="generations"
            value={target}
            onChange={(e) => setTarget(+e.target.value)}
          >
            {options.map((n) => (
              <option key={n} value={n}>
                {n
                  ? n + (n === 1 ? " generation" : " generations")
                  : "Start from zero"}
              </option>
            ))}
          </select>
        </label>
        <p>
          Applying replaces both teams and clears results. Choose zero to watch
          their first steps.
        </p>
        <div className="ar-row">
          <button
            type="button"
            onClick={() => {
              edit(defaults.map((c) => ({ ...c, seed: String(c.seed) })));
              setTarget(0);
            }}
          >
            Restore defaults
          </button>
          <button type="submit" className="ar-primary">
            Apply setup
            <ArrowRight />
          </button>
        </div>
      </form>
    </dialog>
  );
}

const modes: { mode: Mode; Icon: typeof Dna; description: string }[] = [
  {
    mode: "Train",
    Icon: Dna,
    description:
      "You train two teams to walk farther. Each machine controls its own legs.",
  },
  {
    mode: "Race",
    Icon: Flag,
    description:
      "Which team walks farther? Race both champions on the same new ground.",
  },
  {
    mode: "Tournament",
    Icon: Trophy,
    description: "Does their walk hold up across five unfamiliar courses?",
  },
];

export function Arena({ active }: { active: boolean }) {
  const [s] = useState(() => {
    const session = new Session(defaults, 0);
    session.stopAfterHeat = true;
    session.wide = true;
    return session;
  });
  // Ranking reorders the walkers. Retain the starting roster across route
  // switches, including when a fast-forward spans the first selection.
  const rosters = useMemo(() => s.labs.map((p) => p.walkers.slice()), [s.labs]);
  const [setup, showSetup] = useState(false);
  const [held, hold] = useState(false);
  const [, refresh] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const draw = useRef<ReturnType<typeof scene> | null>(null);
  const act = (fn: () => void) => {
    fn();
    draw.current?.(s);
    refresh((n) => n + 1);
  };
  const { playing, warming, speed } = s;
  useLayoutEffect(() => {
    if (!active) {
      s.playing = false;
      if (s.warming) hold(true);
      showSetup(false);
      return;
    }
    const el = canvas.current!;
    draw.current = scene(el);
    const resize = () => {
      if (!document.hidden) draw.current?.(s);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    resize();
    const hidden = () => {
      if (!document.hidden) {
        resize();
        return;
      }
      if (s.warming) hold(true);
      s.playing = false;
      refresh((n) => n + 1);
    };
    document.addEventListener("visibilitychange", hidden);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
      observer.disconnect();
      draw.current = null;
    };
  }, [active, s]);

  useEffect(() => {
    if (!active || held || (!playing && !warming)) return;
    let raf = 0,
      last = 0,
      credit = 0,
      intermission = 0,
      ui = 0;
    const frame = (now: number) => {
      if (document.hidden) return;
      if (s.warming) s.warm(7);
      else if (s.playing) {
        if (s.match?.tick === TICKS && !s.match.done && intermission < 950) {
          intermission += Math.min(100, now - last);
          last = now;
          raf = requestAnimationFrame(frame);
          return;
        }
        intermission = 0;
        credit += (Math.min(64, last ? now - last : 0) * speed * HZ) / 1000;
        while (credit >= 1 && s.playing) {
          s.advance();
          credit--;
          if (s.match?.tick === TICKS) {
            credit = 0;
            break;
          }
        }
      }
      last = now;
      draw.current?.(s);
      if (now - ui >= 65 || !s.playing) {
        refresh((n) => n + 1);
        ui = now;
      }
      if (s.playing || s.warming) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [active, s, playing, warming, speed, held]);

  if (!active) return null;
  const match = s.match;
  return (
    <main className="wrap arena-page">
      <div className="ar-intro">
        <div>
          <h1>Walker arena</h1>
          <p>{modes.find((m) => m.mode === s.mode)!.description}</p>
        </div>
        <div className="ar-modebox">
          <div className="ar-modes" role="group" aria-label="Arena mode">
            {modes.map(({ mode, Icon }) => (
              <button
                key={mode}
                aria-pressed={mode === s.mode}
                disabled={s.warming || (!s.completed && mode !== "Train")}
                title={
                  !s.completed && mode !== "Train"
                    ? "Train one generation to enter"
                    : undefined
                }
                onClick={() =>
                  act(() => {
                    if (mode !== s.mode || s.replay) {
                      s.switchTo(mode);
                    }
                  })
                }
              >
                <Icon />
                {mode === "Train" ? "Training" : mode}
              </button>
            ))}
          </div>
          {!s.completed && (
            <small>One round unlocks Race and Tournament.</small>
          )}
        </div>
      </div>
      <div className="ar-grid">
        <Stage
          s={s}
          act={act}
          canvas={canvas}
          rosters={rosters}
          held={held}
          resume={() => hold(false)}
        />
        <section className="ar-side">
          <div className="ar-row ar-sidehead">
            <h2>
              {match ? (
                <>
                  <Trophy />
                  Generation {s.completed}
                </>
              ) : (
                <>
                  <Dna />
                  Teams
                </>
              )}
            </h2>
            <button
              disabled={warming}
              onClick={() => {
                act(() => {
                  s.playing = false;
                });
                showSetup(true);
              }}
            >
              <Settings2 />
              Team setup
            </button>
          </div>
          {match ? (
            <>
              <p className="ar-fair">
                {s.labs[0].config.seed === s.labs[1].config.seed
                  ? s.labs[0].config.mutation === s.labs[1].config.mutation
                    ? "Same seed and mutation on both teams."
                    : "Same seed. Kestrel mutation " +
                      s.labs[0].config.mutation.toFixed(2) +
                      ", Vesper " +
                      s.labs[1].config.mutation.toFixed(2) +
                      "."
                  : s.labs[0].config.mutation === s.labs[1].config.mutation
                    ? "Different starting seeds, same mutation. Try varying only mutation in Team setup."
                    : "Both seed and mutation differ. Try changing just one in Team setup."}
              </p>
              <Ranking match={match} />
            </>
          ) : (
            <Evolution s={s} act={act} canvas={canvas} />
          )}
        </section>
      </div>
      {!match && !s.replay && !warming && (
        <Selection s={s} act={act} canvas={canvas} />
      )}
      <Guide s={s} act={act} canvas={canvas} />
      {setup && <Setup s={s} act={act} close={() => showSetup(false)} />}
    </main>
  );
}
