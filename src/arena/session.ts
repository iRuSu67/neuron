import {
  population,
  trainStep,
  type Config,
  type Population,
} from "./evolution.ts";
import { Match, type Pair } from "./match.ts";
import { spawn, step, TICKS, training, type Walker } from "./physics.ts";

export type Mode = "Train" | "Race" | "Tournament";
export const defaults: Pair<Config> = [
  { seed: 42, mutation: 0.36 },
  { seed: 53, mutation: 0.36 },
];

export class Session {
  labs: Pair<Population>;
  mode: Mode = "Train";
  focus: 0 | 1 = 0;
  playing = false;
  speed = 1;
  // The interactive arena requests zero. Batch callers may request a budget.
  target: number;
  wide = false;
  stopAfterHeat = false;
  replay: {
    walkers: Pair<Walker>;
    first: boolean;
    comparison: boolean;
    rank: number;
    tick: number;
  } | null = null;
  private race: Match | null = null;
  private tournament: Match | null = null;
  private gate: Pair<Walker> | null = null;

  constructor(config: Pair<Config> = defaults, budget = 8) {
    this.target = budget;
    this.labs = [population(config[0]), population(config[1])];
  }

  get completed() {
    return this.labs[0].history.at(-1)?.generation ?? 0;
  }
  get warming() {
    return this.completed < this.target;
  }
  get match() {
    return this.mode === "Race"
      ? this.race
      : this.mode === "Tournament"
        ? this.tournament
        : null;
  }
  get tick() {
    return this.match?.tick ?? this.replay?.tick ?? this.labs[0].tick;
  }
  get subject() {
    return (
      (this.replay?.walkers ?? this.gate)?.[this.focus] ??
      this.labs[this.focus].walkers[0]
    );
  }

  configure(config: Pair<Config>, generations: number) {
    this.playing = false;
    this.labs = [population(config[0]), population(config[1])];
    this.target = generations;
    this.race = this.tournament = this.replay = this.gate = null;
  }

  switchTo(mode: Mode) {
    this.playing = false;
    if (!this.completed && mode !== "Train") this.target = 1;
    this.mode = mode;
    this.replay = null;
    this.prepare();
  }

  private prepare() {
    if (this.mode === "Train" || this.match || !this.completed || this.warming)
      return;
    const [a, b] = this.labs;
    const contest = new Match(
      a.champion!.weights,
      b.champion!.weights,
      this.mode === "Tournament",
    );
    if (this.mode === "Race") this.race = contest;
    else this.tournament = contest;
  }

  reset() {
    this.playing = false;
    if (this.mode === "Train") {
      this.configure([this.labs[0].config, this.labs[1].config], 0);
    } else {
      if (this.mode === "Race") this.race = null;
      else this.tournament = null;
      this.prepare();
    }
  }

  private train() {
    this.gate = null;
    const [a, b] = this.labs;
    const starters: Pair<Walker> | null =
      a.tick === TICKS - 1 ? [a.walkers[0], b.walkers[0]] : null;
    trainStep(a);
    trainStep(b);
    if (a.tick === TICKS) {
      this.race = this.tournament = null;
      // Keep the actual contestant on screen through the result. Ranking
      // sorts the population, so index zero now belongs to a different walker.
      this.gate = starters;
      if (this.stopAfterHeat) this.playing = false;
    }
  }

  // Per-frame work limits affect wall time only, never simulated dt or selection.
  warm(budgetMs: number) {
    const end = performance.now() + budgetMs;
    while (this.warming) {
      for (let i = 0; i < 60 && this.warming; i++) this.train();
      if (performance.now() >= end) break;
    }
    if (!this.warming) this.prepare();
  }

  playReplay(first: boolean, rank = 0) {
    const [a, b] = this.labs;
    const left = first ? a.first : a.ranked[rank];
    const right = first ? b.first : b.ranked[rank];
    if (!left || !right) return;
    this.replay = {
      walkers: [spawn(left.weights), spawn(right.weights)],
      first,
      comparison: false,
      rank,
      tick: 0,
    };
    this.playing = true;
  }

  compareGenerations() {
    const lab = this.labs[this.focus];
    if (!lab.first || !lab.champion || this.completed < 2) return;
    this.replay = {
      walkers: [spawn(lab.first.weights), spawn(lab.champion.weights)],
      first: false,
      comparison: true,
      rank: 0,
      tick: 0,
    };
    this.playing = true;
  }

  toggle() {
    if (!this.playing) {
      if (this.replay?.tick === TICKS) {
        if (this.replay.comparison) this.compareGenerations();
        else this.playReplay(this.replay.first, this.replay.rank);
        return;
      }
      if (this.match?.done) this.reset();
    }
    this.playing = !this.playing;
  }

  advance() {
    if (this.match) {
      this.match.advance();
      if (this.match.done) this.playing = false;
    } else if (this.replay) {
      for (const w of this.replay.walkers) step(w, training);
      if (++this.replay.tick === TICKS) this.playing = false;
    } else if (this.mode === "Train") this.train();
  }

  finish() {
    this.playing = false;
    if (this.replay) {
      while (this.replay.tick < TICKS) this.advance();
    } else if (this.match) {
      while (!this.match.done) this.match.advance();
    } else if (this.mode === "Train") {
      this.replay = null;
      do this.train();
      while (this.labs[0].tick < TICKS);
    }
  }
}
