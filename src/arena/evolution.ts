import {
  genome,
  random,
  score,
  spawn,
  step,
  TICKS,
  training,
  type Walker,
} from "./physics.ts";

export const SIZE = 24;
export type Config = { seed: number; mutation: number };
export type RecordPoint = { generation: number; best: number; mean: number };

export function population(config: Config) {
  const rng = random(config.seed);
  return {
    config,
    rng,
    walkers: Array.from({ length: SIZE }, () => spawn(genome(rng))),
    generation: 1,
    tick: 0,
    ranked: [] as Walker[],
    rankedIds: [] as number[],
    history: [] as RecordPoint[],
    champion: null as Walker | null,
    first: null as Walker | null,
  };
}
export type Population = ReturnType<typeof population>;

function breed(p: Population) {
  const { rng, walkers } = p;
  p.walkers = Array.from({ length: SIZE }, (_, i) => {
    if (i < 2) return spawn(walkers[i].weights);
    const parent = walkers[Math.floor(rng() ** 2 * 6)];
    const scale = p.config.mutation * [0.35, 0.8, 1.6][i % 3];
    const weights = parent.weights.slice();
    for (let k = 0; k < weights.length; k++) {
      if (rng() < 0.26)
        weights[k] = Math.max(
          -4,
          Math.min(4, weights[k] + scale * (rng() + rng() + rng() - 1.5)),
        );
    }
    return spawn(weights);
  });
  p.tick = 0;
  p.generation++;
}

export function trainStep(p: Population) {
  if (p.tick === TICKS) breed(p);
  for (const w of p.walkers) step(w, training);
  if (++p.tick === TICKS) {
    const starters = p.walkers.slice();
    p.walkers.sort((a, b) => score(b) - score(a));
    p.ranked = p.walkers;
    p.rankedIds = p.ranked.map((w) => starters.indexOf(w) + 1);
    p.champion = p.walkers[0];
    p.first ??= p.champion;
    p.history.push({
      generation: p.generation,
      best: score(p.champion),
      mean: p.walkers.reduce((sum, w) => sum + score(w), 0) / SIZE,
    });
    if (p.history.length > 64) p.history.shift();
  }
}

export function finishGeneration(p: Population) {
  do trainStep(p);
  while (p.tick < TICKS);
}
