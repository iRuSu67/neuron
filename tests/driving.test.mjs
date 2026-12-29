import test from "node:test";
import assert from "node:assert/strict";
import { createRace, stepRace, newGeneration, tracks } from "../src/driving.ts";
for (const track of tracks)
  test(track.name + " evolves a better controller from the seed", () => {
    const race = createRace(track);
    let first = 0;
    for (let n = 1; n <= 12; n++) {
      while (!race.done) stepRace(race);
      const best = race.leader.fitness;
      if (n === 1) first = best;
      assert.ok(
        race.cars.every(
          (c) =>
            Number.isFinite(c.fitness) &&
            c.sensors.every((v) => v >= 0 && v <= 1),
        ),
      );
      assert.ok(best >= (race.history.at(-1)?.best ?? 0));
      newGeneration(race);
    }
    assert.ok(race.history.at(-1).best > first);
  });
test("seeded elite finishes Harbor and retains its controller", () => {
  const race = createRace(tracks[0]);
  for (let i = 0; i < 5; i++) {
    while (!race.done) stepRace(race);
    if (i === 0) assert.ok(race.leader.fitness < 0.25);
    if (i === 4) {
      assert.ok(race.leader.finished > 0);
      const genes = race.leader.genes;
      newGeneration(race);
      assert.deepEqual(race.cars[0].genes, genes);
    } else newGeneration(race);
  }
});
