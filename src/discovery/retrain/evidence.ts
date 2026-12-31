export type Guesses = { original: number; usual: number; shifted: number };
export type Trial = Guesses & {
  id: number;
  label: number;
  x: number;
  y: number;
  kept: number;
};
export const groups = ["ordinary", "moved", "intact", "clipped"] as const;
export type Group = (typeof groups)[number];
export function includes(group: Group, t: Trial) {
  const moved = !!(t.x || t.y);
  if (group === "ordinary") return !moved;
  return (
    moved &&
    (group === "moved" || (group === "intact" ? t.kept === 1 : t.kept < 1))
  );
}
export function outcome(t: Trial) {
  if (!t.kept) return "blank";
  const a = t.usual === t.label,
    b = t.shifted === t.label;
  return a ? (b ? "bothRight" : "regressions") : b ? "fixes" : "bothWrong";
}
export function counts() {
  return {
    n: 0,
    original: 0,
    usual: 0,
    shifted: 0,
    fixes: 0,
    regressions: 0,
    bothRight: 0,
    bothWrong: 0,
    blank: 0,
  };
}
export type Counts = ReturnType<typeof counts>;
export function add(c: Counts, t: Trial) {
  const kind = outcome(t);
  c[kind]++;
  if (kind === "blank") return;
  c.n++;
  c.original += Number(t.original === t.label);
  c.usual += Number(t.usual === t.label);
  c.shifted += Number(t.shifted === t.label);
}
export function partition() {
  return {
    ordinary: counts(),
    moved: counts(),
    intact: counts(),
    clipped: counts(),
  };
}
export function tally(all: ReturnType<typeof partition>, t: Trial) {
  for (const group of groups) if (includes(group, t)) add(all[group], t);
}
export function report(trials: Trial[]) {
  const totals = partition(),
    byDigit = Array.from({ length: 10 }, partition);
  for (const trial of trials) {
    tally(totals, trial);
    tally(byDigit[trial.label], trial);
  }
  return { totals, byDigit };
}
