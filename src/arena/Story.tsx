import {
  ArrowRight,
  Camera,
  Flag,
  GitBranch,
  Play,
  Trophy,
} from "lucide-react";
import { outcome, teams, type Match, type Pair } from "./match.ts";
import { credit, metres, number, verdict } from "./evidence.ts";
import { score, TICKS, type Walker } from "./physics.ts";
import type { Session } from "./session.ts";
import type { Controls } from "./Arena.tsx";

const result = (w: Walker) => (w.fallen ? "Fall" : metres(score(w)));
function trainingNote(s: Session) {
  const lab = s.labs[s.focus],
    walker = s.subject;
  if (s.replay?.comparison) {
    const [a, b] = s.replay.walkers;
    return s.tick === TICKS
      ? `Gen 1 scored ${metres(score(a))}. Gen ${s.completed} scored ${metres(score(b))}. ${score(b) === score(a) ? "The scores match." : "That’s a gain of " + metres(score(b) - score(a)) + " on the same ground."}`
      : "Top lane shows the first champion. Bottom lane shows the latest one. Both repeat the same training course.";
  }
  if (s.replay)
    return (
      "Replay only. " +
      credit(walker) +
      " Training stays at Gen " +
      s.completed +
      "."
    );
  if (s.warming)
    return "Both teams get the same six seconds per generation. The strongest two on each team return unchanged.";
  if (!s.tick)
    return "Watch #01. All 24 run together. Only steps with a firm foothold count. A fall wipes out the score.";
  if (s.tick === TICKS) {
    const best = score(lab.champion!),
      last = lab.history.at(-2);
    const gain = last ? best - last.best : 0;
    return (
      (walker.fallen
        ? "You watched #01 fall. That cancels its distance, so it scores zero."
        : "You watched #01. " + credit(walker)) +
      " " +
      number(lab.rankedIds[0]) +
      " ranked first at " +
      metres(best) +
      ". " +
      (last
        ? gain > 0
          ? "Up " + metres(gain) + " from Gen " + last.generation + "."
          : "No new record this time."
        : "All 24 ran together.")
    );
  }
  return (
    credit(walker) +
    (walker.fallen
      ? " The others are still being tested."
      : s.completed
        ? " #01 is the last champion."
        : "")
  );
}
function matchNote(m: Match) {
  const cup = m.courses.length > 1;
  if (!m.tick)
    return cup
      ? "Same five courses, no more training. Add each champion’s scores to decide."
      : "Same start and six seconds. Most credited distance wins. A fall costs the whole score.";
  const scores: Pair<number> = [score(m.runners[0]), score(m.runners[1])];
  const winner = outcome(m.done ? m.totals : scores);
  const lead = Math.abs(scores[0] - scores[1]);
  if (!m.done) {
    const prefix = cup ? `Course ${m.index + 1} of ${m.courses.length} · ` : "";
    if (m.runners.every((w) => w.fallen))
      return prefix + "Both fell. Neither earns distance on this course.";
    return (
      prefix +
      (winner === "Tie"
        ? "Level on credited distance."
        : `${winner} leads this course by ${metres(lead)}. A fall costs the entire run.`)
    );
  }
  return verdict(m);
}
export function Story({ s, act }: Controls) {
  const m = s.match;
  const label = m
    ? m.done
      ? outcome(m.totals) === "Tie"
        ? "Tie"
        : outcome(m.totals) + (m.courses.length > 1 ? " wins overall" : " wins")
      : m.tick
        ? m.course.name
        : "Meet the champions"
    : s.replay
      ? s.replay.comparison
        ? teams[s.focus] + " · Compare"
        : "Replay"
      : s.tick === TICKS
        ? "Selection"
        : s.completed
          ? "New generation"
          : "First trial";
  return (
    <div className="ar-story">
      <div role="status" aria-live={s.playing || s.warming ? "off" : "polite"}>
        <strong>{label}</strong>
        <p>{m ? matchNote(m) : trainingNote(s)}</p>
      </div>
      {(m || s.replay?.comparison) && (
        <button
          aria-pressed={s.wide}
          onClick={() =>
            act(() => {
              s.wide = !s.wide;
            })
          }
        >
          <Camera />
          {s.wide ? "Follow" : "Wide view"}
        </button>
      )}
    </div>
  );
}

export function Selection({ s, act, canvas }: Controls) {
  const lab = s.labs[s.focus];
  if (!lab.ranked.length) return null;
  const falls = lab.ranked.filter((w) => w.fallen).length;
  const scored = lab.ranked.filter((w) => score(w) > 0).length;
  return (
    <section className="ar-selection">
      <div>
        <h2>
          <GitBranch /> {teams[s.focus]} · Gen {s.completed} selection
        </h2>
        <p>
          {scored} scored, {falls} fell and {lab.ranked.length - falls - scored}{" "}
          earned no distance. The best two return unchanged. The other 22
          inherit controls from the top six with random changes.{" "}
          {scored < 6
            ? "Fewer than six scored, so lower walker numbers take the tied places."
            : ""}
        </p>
      </div>
      <div className="ar-survivors" aria-label="Replay a parent">
        {lab.ranked.slice(0, 6).map((w, i) => (
          <button
            key={i}
            disabled={s.warming}
            onClick={() => {
              act(() => s.playReplay(false, i));
              canvas.current?.scrollIntoView({ block: "start" });
            }}
          >
            <span>
              <Play />
              {number(lab.rankedIds[i])}
            </span>
            <b>{result(w)}</b>
            <small>{i < 2 ? "Kept" : "Parent"}</small>
          </button>
        ))}
      </div>
    </section>
  );
}

export function Next({ s, act, canvas }: Controls) {
  const match = s.match;
  const mode = s.mode === "Race" ? "Tournament" : "Train";
  const leaveReplay = () =>
    act(() => {
      s.replay = null;
      s.playing = false;
    });
  const switchMode = () => {
    act(() => s.switchTo(mode));
    canvas.current?.closest("main")?.scrollIntoView({ block: "start" });
  };
  if (match)
    return match.done ? (
      <button className="ar-call" onClick={switchMode}>
        {mode === "Tournament" ? <Trophy /> : <ArrowRight />}
        {mode === "Tournament" ? "Try five new courses" : "Back to training"}
      </button>
    ) : null;
  if (s.replay)
    return (
      <button className="ar-call" onClick={leaveReplay}>
        Back to training <ArrowRight />
      </button>
    );
  if (s.warming || s.tick !== TICKS) return null;
  return (
    <div className="ar-options">
      <button
        onClick={() =>
          act(() => {
            s.target = s.completed + 4;
          })
        }
      >
        Train 4 more
      </button>
      <button
        onClick={() => {
          act(() => s.switchTo("Race"));
          canvas.current?.closest("main")?.scrollIntoView({ block: "start" });
        }}
      >
        <Flag />
        Race champions
      </button>
    </div>
  );
}
