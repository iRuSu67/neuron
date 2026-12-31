import { score, HZ, type Walker } from "./physics.ts";
import { outcome, teams, type Match } from "./match.ts";

export const metres = (cm: number) => (cm / 100).toFixed(2) + " m";
export const number = (id: number) => "#" + String(id).padStart(2, "0");

// Read the solver's stored credit. Torso x and step count alone cannot
// reconstruct supported centre-of-mass travel or identify a slip penalty.
export function credit(w: Walker) {
  if (w.fallen)
    return (
      "Fell at " + (w.tick / HZ).toFixed(2) + " s. A fall cancels all credit."
    );
  const feet = w.feet.filter((f) => f.steps > 0).length;
  if (feet < 2)
    return feet === 0
      ? "No steps yet. Two different feet must lift and replant."
      : "Only one foot has stepped. A second foot must replant.";
  if (w.progress <= 0)
    return "No forward distance banked. A firm foot must support the body.";
  if (w.progress <= w.slip)
    return (
      "Slip of " + metres(100 * w.slip) + " used up the supported distance."
    );
  if (!score(w)) return "After slip, the distance rounds to zero centimetres.";
  const penalty =
    w.slip < 0.005 ? "under 0.01 m" : "about " + metres(100 * w.slip);
  return (
    "Supported travel was " +
    metres(100 * w.progress) +
    " including the feet. Slip cost " +
    penalty +
    "."
  );
}

export function verdict(m: Match) {
  const winner = outcome(m.totals),
    cup = m.courses.length > 1;
  if (winner === "Tie") {
    if (m.entrants[0].every((weight, i) => weight === m.entrants[1][i]))
      return (
        "Identical controls on identical ground. Both earned " +
        metres(m.totals[0]) +
        "."
      );
    if (m.totals[0] === 0)
      return !cup && m.runners.every((w) => w.fallen)
        ? "Both fell. Neither keeps any distance."
        : "Neither kept any credit. Train another generation and race again.";
    return "Different controls, equal totals to the centimetre. Both share first place.";
  }
  const i = m.totals[0] > m.totals[1] ? 0 : 1,
    j = 1 - i;
  const gap = metres(m.totals[i] - m.totals[j]);
  if (cup) {
    const wins = m.results.filter((r) => outcome(r.scores) === winner).length;
    const ties = m.results.filter((r) => outcome(r.scores) === "Tie").length;
    return (
      metres(m.totals[i]) +
      " to " +
      metres(m.totals[j]) +
      " overall. " +
      winner +
      " won " +
      wins +
      " of " +
      m.courses.length +
      " courses" +
      (ties ? " with " + ties + " tied" : "") +
      ". Margin of " +
      gap +
      " on these courses."
    );
  }
  const a = m.runners[i],
    b = m.runners[j];
  if (!score(b))
    return teams[j] + " · " + credit(b) + " " + winner + " kept " + gap + ".";
  return (
    winner +
    " won " +
    metres(m.totals[i]) +
    " to " +
    metres(m.totals[j]) +
    " after slip, a " +
    gap +
    " lead. " +
    (a.progress > b.progress
      ? "It covered more distance on planted feet."
      : "It lost less distance to slipping.")
  );
}
