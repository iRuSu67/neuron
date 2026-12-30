# NEURON playground

All three experiments open before training. A successful run is a measurement a visitor can repeat, inspect and change. All computation and rendering stay in the single HTML file. Navigating away pauses playback. Challenge, track and team state lasts for the open tab. The free lab retains the existing save, share and JSON tools.

## What to try

| Experiment | First action | Check the result | Change one thing |
| --- | --- | --- | --- |
| Training lab | Choose **One pass**. Watch the white error ring disappear from circle #9. | Switch to fresh points. Compare the same examples before and after training. | Change the learning rate, try XOR with a hidden layer or choose when to stop on noisy spirals. |
| Evolution circuit | Start the first heat. Follow the ring as the cars separate. | Compare the next heat with the dashed first-generation path and the parent list. | Try Copies, then Mixed. Finish a lap on each track, then race the clock. |
| Walker arena | Watch #01 for a full six seconds. Check which walkers scored. | Breed another generation, choose a team and compare its first and latest champions. | Use the same starting seed and different mutation sizes. Race the champions, then test both on five new courses. |

Buttons work with touch, Enter and Space. In the guided map, tap a point or focus the canvas and use the arrows. The free lab can open a copy of the displayed clean model at its selected pass. Its later steps and checkpoints are independent of the challenge. The intentionally noisy lesson stays in the guided lab because the portable run format reconstructs clean labels from a seed.

## What the displays measure

### Training

The map samples a grid of network outputs. It interpolates zero crossings for the white boundary. Every point, prediction, loss and accuracy uses the actual network at the selected pass. Color and shape distinguish the two classes. White rings identify mistakes. The pointer tracks the selected point. Dashed lines in XOR connect examples from the map. The tiny pattern icons use smaller samples.

One pass is one full-batch Adam update over 128 practice examples. The separate set of 256 points never contributes to parameter updates. The loss plot shows cross-entropy on both sets. The exercise stops are short observation windows. Free lab supports the original 600-pass timeline, model builder, 3D surface, neuron probes, gradient tracing and branching.

With seed 42, Tanh and a rate of 0.03, the default runs produced these measurements.

| Challenge | Passes | Practice correct | Fresh correct |
| --- | ---: | ---: | ---: |
| Rings, initial | 0 | 66 | 130 |
| Rings, two hidden layers | 30 | 128 | 256 |
| XOR, straight line | 100 | 68 | 124 |
| XOR, four hidden units | 100 | 128 | 254 |
| Spirals | 100 | 127 | 249 |
| Noisy spirals | 200 | 103 | 252 |
| Noisy spirals | 600 | 110 | 227 |

The noisy exercise flips 26 practice labels. Its answer is computed from the lowest fresh loss among the three offered checkpoints. From pass 200 to 600 practice loss fell from 0.495 to 0.331, while fresh loss rose from 0.251 to 0.380. Because the visitor uses these points to select a checkpoint, this is a validation demonstration. It does not estimate performance on a separate final test set.

### Circuit

All 24 cars start together. Each sees five ranges at its own pre-movement position. Crosses mark eliminations. A controller stays fixed throughout a heat. Selection rewards furthest progress, then faster completed laps. The chart caps each car at 100% before averaging. Heat duration includes every car, so the winning lap can be shorter. An abrupt jump of more than 18 units in nearest road distance disqualifies a shortcut, including some tight inside turns.

The best two return unchanged. Each other driver samples one of the top four. Variation scales the size of weight changes. The number actually changed comes from comparing the child's 42 values with its parent's. Copies sets the scale to zero. The default Mixed setting preserves the original random stream. The result records the applied setting separately from the next choice. **Next result** runs the selected variation immediately. The ring follows the front car until the end, then marks the best run, even if the car stopped earlier. **Review best path** compares positions at the same time. Each track retains its own population. Reset affects only that track and can be undone once. The display shows up to 18 recent generations and keeps the actual first winner's path.

| Track | First heat best | First complete lap with Mixed | Time |
| --- | ---: | ---: | ---: |
| Harbor | 17.6% | Gen 5 | 11.22 s |
| Summit | 40.5% | Gen 12 | 14.83 s |
| Switchback | 16.0% | Gen 9 | 8.58 s |

### Arena

The page requests a zero-generation budget. No warmup occurs on entry. Start training watches a heat and stops on the actual contestant. **Skip to result** computes the remaining ticks. **Watch next round** shows the returning champion while all 48 walkers are evaluated. **Skip next round** computes the same generation immediately. **Train 4 more** computes four further generations. **Apply setup** replaces both populations and uses the requested starting budget.

The top two per team survive and the remaining 22 draw from the top six. Starting numbers resolve equal scores in stable order. These numbers differ from team seeds. The first and latest champion comparison re-simulates both controllers on training ground in the selected team's livery. Replays preserve partial training and do not consume the selection random stream.

Both competition modes copy the most recently completed champions. A race uses seed 43. The tournament uses seeds 121, 317, 508, 661 and 983. Only seed 17 enters training. Scores count supported travel, require two different feet to step, cap credit at 0.9 m per step, subtract slip and round to centimetres. Falling scores zero. Equal totals share first place. The camera and the brief pause at course transitions affect only presentation.

Under the default team settings, Kestrel improved from 0.39 m to 7.79 m and Vesper from 4.20 m to 8.09 m in eight generations. With both seeds set to 42, low versus high mutation yielded 24.63 m versus 36.43 m over five courses. Matching both mutations at low yielded five ties. One pairing cannot establish that a mutation size is generally better.

## Research and review

- [PhET's implicit scaffolding research](https://arxiv.org/abs/1306.6544), [Brilliant](https://brilliant.org/tech/) and [George Fan's game onboarding talk](https://www.gdcvault.com/play/1015541/Playtesting-for-Game) informed the first action, immediate visible evidence and short explanations after a result.
- [Bret Victor](https://worrydream.com/ExplorableExplanations/) and [Nicky Case](https://blog.ncase.me/how-i-make-an-explorable-explanation/) informed the question-led challenges. A visitor can hold the data fixed and change a single assumption.
- [TensorFlow Playground](https://playground.tensorflow.org/) and its [design paper](https://arxiv.org/abs/1708.03788) informed the paired loss curves and the path from an observable mistake to editable network structure.
- [Genetic cars](https://rednuht.org/test/simulator/), [Walking EA](https://matsemann.github.io/walkingea/), [Gridworld](https://cs.stanford.edu/people/karpathy/reinforcejs/gridworld_dp.html) and the [interactive terrain demo](https://developmentalsystems.org/Interactive_DeepRL_Demo/) informed the seeded comparisons, explicit stepping and visible outcomes. NEURON's two population experiments evolve controllers between trials. The lab uses supervised learning.

Three independent, blind agent playthroughs used the rendered app with goals only. The lab review led to mobile instructions next to the map and captions tied to the selected pass. The circuit review separated heat time from lap time and previous results from future choices. The arena review led to same-team comparison colors, labeled seeds, scoring on the stage and contact indicators beside the action. These sessions did not include human participants.

## Integration checks

Run from a Node 24 checkout with installed dependencies and a Playwright Chromium binary.

```sh
npm test
npm run build
node tests/playground-browser.mjs
```

Set CHROMIUM_PATH if Chromium is installed outside Playwright's cache. The browser check opens dist/index.html offline at 390 and 1440 pixels, captures intermediate screens, checks actual scores and rejects external requests. The numerical suite includes an independent forward pass, mutation and inheritance checks, replay isolation and reproducible tournament outcomes.

The release command `npm run smoke` includes this suite, the cross-experiment flows, discovery and viewport checks. It also runs the recovery and comparison checks in `tests/experiments-browser.mjs`. Shared links bypass the introduction and load Free lab directly.
