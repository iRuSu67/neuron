import {
  createRace,
  newGeneration,
  stepRace,
  type Car,
  type Command,
  type Track,
  type Race,
} from "../driving.ts";
export const choices = [
  {
    label: "Copies",
    amount: 0,
    info: "Exact copies. Can the same rules beat the same road?",
  },
  {
    label: "Fine",
    amount: 0.3,
    info: "Nudge the inherited rules with smaller changes.",
  },
  {
    label: "Mixed",
    amount: 1,
    info: "Vary the driving rules by small and large amounts.",
  },
  {
    label: "Bold",
    amount: 2.8,
    info: "Larger changes can find a new path or cause early exits.",
  },
];
export function garage(track: Track) {
  return {
    race: createRace(track),
    track,
    choice: 2,
    applied: 2,
    first: null as Car | null,
    results: [] as ReturnType<typeof result>[],
  };
}
export type Garage = ReturnType<typeof garage>;
function result(r: Race, choice: number) {
  const ranking = r.cars.slice().sort((a, b) => b.fitness - a.fitness);
  return {
    ranking: ranking
      .slice(0, 4)
      .map(({ id, fitness, finished, changes, parent }) => ({
        id,
        fitness,
        finished,
        changes,
        parent,
      })),
    finished: r.cars.filter((c) => c.finished).length,
    best: r.leader.fitness,
    choice,
    average:
      r.cars.reduce((sum, c) => sum + Math.min(c.fitness, 1), 0) /
      r.cars.length,
  };
}
export function evolve(g: Garage) {
  if (!g.race.done) return;
  g.applied = g.choice;
  newGeneration(g.race, choices[g.applied].amount);
}
export function tick(g: Garage) {
  const r = g.race;
  if (r.done) return;
  stepRace(r);
  if (r.done) {
    g.first ??= r.leader;
    g.results.push(result(r, g.applied));
  }
}
export function skipHeat(g: Garage) {
  evolve(g);
  while (!g.race.done) tick(g);
}

// The score remembers a peak, even after its car leaves the road. The
// camera follows the car furthest around the circuit that's still driving.
export function front(race: Race) {
  let moving: Car | null = null;
  for (const c of race.cars)
    if (c.alive && (!moving || c.progress > moving.progress)) moving = c;
  return moving ?? race.leader;
}

// The engine samples on-road positions every third tick. Include its final
// pose, even if the elimination tick didn't produce a normal trail sample.
export function trailAt(c: Car, tick: number) {
  if (c.stopped && tick >= c.stopped) return [c.x, c.y];
  return c.trail[Math.min(Math.floor(tick / 3), c.trail.length - 1)];
}

// Trail zero predates the first command. The stopped car keeps the last
// scan even when it went out between the regular three-tick samples.
export function commandAt(car: Car, tick: number): Command | null {
  if (car.stopped && tick >= car.stopped) return car;
  return car.commands[Math.floor(tick / 3) - 1] ?? null;
}

export function gain(g: Garage) {
  const last = g.results.at(-1),
    prev = g.results.at(-2);
  if (!last || !prev) return null;
  const lap = last.ranking[0].finished,
    previous = prev.ranking[0].finished;
  if (lap && !previous) return "Now the fastest lap wins.";
  if (lap && previous && lap !== previous)
    return (
      (Math.abs(lap - previous) / 60).toFixed(2) +
      " s " +
      (lap < previous ? "faster" : "slower") +
      " than last heat."
    );
  if (last.best === prev.best)
    return last.choice === 0
      ? "Exact copies repeated the best run."
      : "Same best. No variation beat the returning driver.";
  const change = (last.best - prev.best) * 100;
  return (
    Math.abs(change).toFixed(1) +
    "% of a lap " +
    (change > 0 ? "farther" : "shorter") +
    " than last heat."
  );
}

// A single held-out drive, with no population, selection or mutation. Never
// insert a transfer score into either track's training history.
export function testDriver(track: Track, driver: Car) {
  const trial = garage(track);
  const r = trial.race;
  r.cars = [r.leader];
  r.leader.genes = driver.genes.slice();
  r.leader.id = driver.id;
  while (!r.done) stepRace(r);
  return trial;
}
