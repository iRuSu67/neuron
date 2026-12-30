import {
  heldOut,
  raceCourse,
  score,
  spawn,
  step,
  TICKS,
  type Course,
  type Walker,
  type FallContact,
} from "./physics.ts";
export type Pair<T> = [T, T];
export const teams = ["Kestrel", "Vesper"] as const;
export type Result = {
  scores: Pair<number>;
  falls: Pair<boolean>;
  contacts: Pair<FallContact | null>;
};
export const outcome = ([a, b]: Pair<number>) =>
  a === b ? "Tie" : teams[a > b ? 0 : 1];

// Independent worlds, identical geometry and initial state. The evaluator has
// neither a reference to a population nor access to its random stream.
export class Match {
  readonly entrants: Pair<Float64Array>;
  readonly courses: Course[];
  runners: Pair<Walker>;
  tick = 0;
  index = 0;
  results: Result[] = [];
  totals: Pair<number> = [0, 0];

  constructor(a: Float64Array, b: Float64Array, tournament: boolean) {
    this.entrants = [a.slice(), b.slice()];
    this.courses = tournament ? heldOut : [raceCourse];
    this.runners = [spawn(this.entrants[0]), spawn(this.entrants[1])];
  }

  get done() {
    return this.results.length === this.courses.length;
  }
  get course() {
    return this.courses[this.index];
  }

  advance() {
    if (this.done) return;
    if (this.tick === TICKS) {
      this.index++;
      this.runners = [spawn(this.entrants[0]), spawn(this.entrants[1])];
      this.tick = 0;
    }
    const [a, b] = this.runners;
    step(a, this.course);
    step(b, this.course);
    if (++this.tick === TICKS) {
      const scores: Pair<number> = [score(a), score(b)];
      this.results.push({
        scores,
        falls: [a.fallen, b.fallen],
        contacts: [a.contact, b.contact],
      });
      this.totals[0] += scores[0];
      this.totals[1] += scores[1];
    }
  }
}
