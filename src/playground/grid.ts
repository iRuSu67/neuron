import {
  createRace,
  newGeneration,
  stepRace,
  type Car,
  type Track,
  type Race,
} from "../driving.ts";
export const choices = [
  {
    label: "Copies",
    amount: 0,
    info: "Change nothing. The same controllers should hit the same limits.",
  },
  {
    label: "Fine",
    amount: 0.3,
    info: "Make smaller changes to each selected setting. Useful near a record.",
  },
  {
    label: "Mixed",
    amount: 1,
    info: "Try a mix of small and large changes to the driving rules.",
  },
  {
    label: "Bold",
    amount: 2.8,
    info: "Bigger changes per setting. Risk more crashes to find a new route.",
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
