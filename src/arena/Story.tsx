import {
  ArrowRight,
  Camera,
  Flag,
  GitBranch,
  Play,
  Trophy,
} from "lucide-react";
import { outcome, teams, type Match, type Pair } from "./match.ts";
import { score, TICKS, type Walker } from "./physics.ts";
import type { Session } from "./session.ts";
import type { Controls } from "./Arena.tsx";

const metres = (cm: number) => (cm / 100).toFixed(2) + " m";
const number = (id: number) => "#" + String(id).padStart(2, "0");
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
    return `Replaying ${teams[s.focus]} · ${s.replay.first ? "first champion" : "rank " + (s.replay.rank + 1) + " in generation " + s.completed}. No new walkers are born during replay.`;
  if (s.warming)
    return "Both teams are training separately. Each gets the same time and terrain.";
  if (!s.completed && !s.tick)
    return "Watch walker #01. Its controls start at random. Finish one generation to pick two champions and unlock racing.";
  if (s.tick === TICKS) {
    const first = score(lab.first!),
      champion = score(lab.champion!);
    const improved = champion - first;
    return `#01 ${walker.fallen ? "fell and scored zero" : "scored " + metres(score(walker))}. ${number(lab.rankedIds[0])} ranked first at ${metres(champion)}. ${s.completed === 1 ? "Breed a new generation from the top six." : improved > 0 ? metres(improved) + " ahead of the first champion." : "No gain yet. Try more variation in team setup."}`;
  }
  if (walker.fallen)
    return "A fall erases the score. The rest of the team still has time to finish.";
  return s.completed
    ? "The previous champion is back unchanged. Its team is testing new ways to move."
    : "Watch the feet light up on contact. A walker needs two different feet to step and must stay upright for six seconds.";
}
function matchNote(m: Match) {
  const cup = m.courses.length > 1;
  if (!m.tick)
    return cup
      ? "Five unfamiliar courses. Both champions keep their training unchanged. The highest total distance wins."
      : "One fresh course. The champions have six seconds to travel as far as they can without falling.";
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
        ? "Level on scored distance."
        : `${winner} leads this course by ${metres(lead)}. A fall costs the entire run.`)
    );
  }
  if (winner === "Tie")
    return m.totals[0] === 0
      ? "Neither champion earned distance. Train another generation and try again."
      : "The scores match to the centimetre. Both champions share first place.";
  const i = m.totals[0] > m.totals[1] ? 0 : 1;
  if (cup) {
    const wins = m.results.filter((r) => outcome(r.scores) === winner).length;
    const falls = m.results.filter((r) => r.falls[i]).length;
    return `${winner} won ${wins} of ${m.courses.length} courses and fell ${falls} time${falls === 1 ? "" : "s"}. Total distance decided it by ${metres(Math.abs(m.totals[0] - m.totals[1]))}.`;
  }
  const loser = m.runners[1 - i];
  if (loser.fallen)
    return `${teams[1 - i]} fell at ${((loser.tick * 6) / TICKS).toFixed(2)} s and lost its distance. ${winner} stayed up and scored ${metres(lead)}.`;
  return `${winner} earned ${metres(lead)} more after slip penalties. It took ${m.runners[i].steps} steps and lost ${metres(m.runners[i].slip * 100)} to slipping.`;
}
export function Story({ s, act }: Controls) {
  const m = s.match;
  const label = m
    ? m.done
      ? outcome(m.totals) === "Tie"
        ? "Tie"
        : outcome(m.totals) + " wins"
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
      <div role="status" aria-live={s.playing ? "off" : "polite"}>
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
          {s.wide ? "Wide view" : "Follow"}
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
              canvas.current?.scrollIntoView({ block: "nearest" });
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
    canvas.current?.scrollIntoView({ block: "nearest" });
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
          canvas.current?.scrollIntoView({ block: "nearest" });
        }}
      >
        <Flag />
        Race champions
      </button>
    </div>
  );
}
