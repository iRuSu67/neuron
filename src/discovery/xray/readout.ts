import { canRecover, type Comparison, type Outcome } from "./decision";

export const id = (i: number) => String(i + 1).padStart(2, "0");
export const score = (v: number) =>
  v > 0.99995
    ? ">99.99%"
    : v > 0 && v < 0.00005
      ? "<0.01%"
      : (v * 100).toFixed(2) + "%";
export const level = (v: number) =>
  v > 0 && v < 0.005 ? "<0.01" : v.toFixed(2);
export type View = "A" | "B" | "edit";
export const color = (digit: number, target: number) =>
  digit === target ? "var(--xr-ice)" : "var(--xr-amber)";

export function clue(c: Comparison, i: number) {
  const { p, q } = c;
  const { gap, off } = c.terms[i];
  const initial = c.a.layers[2][i],
    moved = c.b.layers[2][i];
  const name = "Signal " + id(i);
  if (off) return name + " is switched off in Digit lab for both readings.";
  if (c.identical)
    return "The two grids are identical. Try changing a signal with the slider.";
  if (moved === initial)
    return (
      name +
      (moved
        ? " held steady. Mute it to test its influence."
        : " was silent in both readings. Try raising it.")
    );
  if (!gap) return name + " gives both digits the same push.";
  if (c.a.winner !== p && i === c.suggested && c.terms[i].change > 0)
    return (
      name +
      (moved > initial ? " got stronger." : " got weaker.") +
      " Its change did the most to put " +
      p +
      " ahead of " +
      q +
      "."
    );
  const favored = gap > 0 ? p : q;
  // The runner-up and several other digits can all round to <0.01%.
  const context =
    c.a.winner !== p
      ? "The AI weighs each square differently. "
      : c.b.layers[3][p] === c.b.layers[3][q]
        ? "B’s top scores tie. The lower digit wins. "
        : "The " + q + " was B’s runner-up. ";
  return (
    context +
    name +
    " favors the " +
    favored +
    " over the " +
    (favored === p ? q : p) +
    " and got " +
    (moved > initial ? "stronger." : "weaker.")
  );
}

export function verdict(c: Comparison, i: number, r: Outcome) {
  const { p, q } = c;
  const value = r.levels[i];
  const start = c.b.layers[2][i];
  const restored = value === c.a.layers[2][i];
  const action = restored
    ? "Restoring"
    : !value
      ? "Muting"
      : value > start
        ? "Raising"
        : "Lowering";
  const subject = action + " signal " + id(i);
  if (!r.edited) return aHint(c, i);
  if (restored && c.a.winner !== p && r.winner !== c.a.winner && !canRecover(c))
    return (
      "The guess is " +
      r.winner +
      ". No single signal restored to its A level brings back the " +
      c.a.winner +
      "."
    );
  if (r.winner !== p)
    return (
      subject +
      (r.winner === c.a.winner
        ? " brought back the "
        : " changed the guess to ") +
      r.winner +
      " without moving the ink."
    );
  const diff = r.scores[p] - c.b.layers[3][p];
  if (!diff || score(r.scores[p]) === score(c.b.layers[3][p]))
    return (
      subject + " left the " + p + " ahead with little change in its score."
    );
  if (diff > 0 && r.scores[q] < c.b.layers[3][q] && c.a.winner !== p)
    return (
      subject +
      " hurt the " +
      q +
      " even more, raising the " +
      p +
      " from " +
      score(c.b.layers[3][p]) +
      " to " +
      score(r.scores[p]) +
      "."
    );
  return (
    subject +
    (diff < 0 ? " lowered the " : " raised the ") +
    p +
    "’s score from " +
    score(c.b.layers[3][p]) +
    ", but it still wins."
  );
}

function aHint(c: Comparison, i: number) {
  const a = c.a.layers[2][i],
    b = c.b.layers[2][i];
  if (a === b)
    return b
      ? "Both readings match here. Try muting this signal."
      : "Both readings are zero. Drag to test a new strength.";
  if (!a)
    return "This signal was silent in A. Restore and Mute both set it to zero.";
  return "Give B the signal strength from A. The ink stays put.";
}
