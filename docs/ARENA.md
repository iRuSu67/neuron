# Walker arena

[Open Walker arena](https://irusu67.github.io/neuron/#arena). The app keeps `Arena` mounted between experiments to retain the session. On departure it pauses and releases its canvas, observer, frame request and visibility listener. Returning keeps the populations and paused event. No storage, workers, external art, fonts or network requests are required by the arena.

## Try it

1. Open the Training tab in the arena. The device computes eight generations for Kestrel and Vesper, with 24 walkers in each population. The gate shows a fresh instance of the selected champion. Switch teams by selecting a score.
2. Compare Gen 1 with Replay champion, or replay any rank from the last completed population. Lit dots indicate contact. The two bars per foot show the network's horizontal and vertical commands. The stage shows torso position in metres. Its timer covers one six-second trial.
3. Reset to see the first attempts. Train advances both populations. Pause, use +1 gen to finish a trial, or change playback to 1×, 4× or 12×. During a trial the camera follows member one, the previous winner after the first generation. The chart holds the last 64 completed results.
4. Open Setup to change either population's seed and mutation scale. The training budget is common to both. Train teams restarts both populations, clearing previous events. Identical settings test the tie rule. Restore defaults recreates the opening run.
5. Race compares the latest completed champions on Relay ridge. Tournament uses five other courses. Switching to an event before generation one completes finishes that generation. Otherwise an unfinished training trial stays paused. Finish runs the remaining ticks immediately. Event reset rewinds just that event. Completing a new training generation invalidates earlier competition results.

## Computation and display

Each team has its own seeded random stream. Each 92-parameter recurrent controller updates at 30 Hz. Its eight inputs are four contacts, pitch, angular velocity and two linear velocities. Four recurrent tanh units blend 40% previous state with 60% new activation. Eight tanh outputs command swing and lift. The motor receives no clock, terrain index, reference gait or opponent information.

Each generation keeps the two best genomes. Each of the other 22 copies a parent from the best six with rank sampled as the integer part of six times a squared uniform draw. Each parameter has a 26% mutation chance. The perturbation is the sum of three uniform draws minus 1.5, multiplied by the team's mutation scale and an offspring factor of 0.35, 0.8 or 1.6. Weights stay within ±4. Selection sees only the training course.

The planar model steps at 120 Hz for up to 720 ticks. A free torso and four feet carry mass. Bounded, damped spring actuators apply reaction forces and moments to the torso. Two 0.58 m links per leg meet at the analytic knee intersection. Reach limits, gravity, traction-limited drives, static friction and damped kinetic friction govern support. The canvas samples the same height field as the solver. Armor, vanes, shadows and impact dust are illustrative. The two lanes share a scale and separate their cameras when needed.

A step requires more than 3.2 cm of clearance and over 6.5 cm of horizontal replanting. At least two different feet must step. Score starts with signed centre-of-mass progress at firm contact, limited to 0.9 m per counted step. Unsupported motion cannot increase it. Deduct cumulative horizontal slip averaged across all four feet, clamp at zero and round to centimetres. Excessive pitch, low hip clearance or a knee strike ends that walker’s trial and scores zero. The display holds the failure pose. The event clock continues for the other walker.

| Purpose    | Course seeds                                                                  |
| ---------- | ----------------------------------------------------------------------------- |
| Selection  | Lunar basin 17                                                                |
| Race       | Relay ridge 43                                                                |
| Tournament | Salt flats 121, Blue dunes 317, Shale pass 508, North rim 661, Fault line 983 |

Events copy weights and reset all physical and neural state on every course. Both lanes use the same generated geometry and can never collide. Sum integer centimetres across courses. Equal course scores tie that course and equal totals share first place. Neither event consumes training randomness. The fixed suite tests transfer to those profiles only. Repeated manual configuration after seeing the results can bias comparisons.

## Verification and limits

Use Node 24 and run `npm test`, `npm run build` and `npm run smoke`. The offline browser test opens Setup, switches teams, finishes the race and tournament, and checks that all five results survive a visit to the atlas. For additional manual checks, open the single-file build offline at `#arena`, compare the same seed pair at all three speeds on both screen sizes, then check identical settings, navigation mid-run and reset. The separate arena test files exercise the controller against an independent matrix calculation, reach and ground constraints, motion and reward bounds, selection, replay identity, actual displacement improvement, isolation from evaluation geometry, lane symmetry and repeatable totals.

The model has massless links and no limb self-collision. The decorative shell has no collision geometry. Reproducibility assumes the same JavaScript math implementation. Timing and draw frequency depend on the device. Slower devices can take longer to complete a run without changing the physics step. Reloading discards the session.
