# NEURON

**[Follow the 9](https://irusu67.github.io/neuron/#story)** · [Six experiments](https://irusu67.github.io/neuron/#explore) · [Move a 9](https://irusu67.github.io/neuron/#digits/shift/9/2/0) · [Train two copies](https://irusu67.github.io/neuron/#digits/retrain/9/2/0) · [Reproduce the results](docs/RETRAIN.md)

NEURON is an interactive neural network lab that fits in one offline HTML file. Draw a digit, trace its signals in 3D, train a network or evolve a driver. Digit inference runs in Rust compiled to WebAssembly. Training and simulation run in TypeScript. No account, API key or inference server is required.

## Can a 9 fool an AI?

[Open the interactive story](https://irusu67.github.io/neuron/#story) and slide the divider across the 9. Pick a pixel and follow its contribution through two layers. Or choose **Move it now** to place your bet. One square right keeps the guess. Two change it. On the signal graph, try steps **22** and **23**. The scores cross while the ink stays still.

Choose **Draw** to try your handwriting. For a repeatable example, use **Use sample 9 → Cover part of it → Find smallest cover**. A 5 × 5 cover can turn this 9 into a 2. Move the same cover and it can stay a 9. Open **How do we know?** to see which placements were checked. [The search](src/discovery/practice/cover.ts) tests square covers that hide some ink and leave at least ten inked cells. Other masks could change the answer with fewer cells.

## Why did a 9 become a 5?

[Move the 9 two pixels right](https://irusu67.github.io/neuron/#digits/shift/9/2/0). Every pixel of ink survives. The model now reads **5** at **83.82%**.

1. Choose **Why did it change?** and **Restore this signal**. The ink stays put. Putting signal 01 back at its original strength brings **9** to the front at **97.37%**. Open [the calculation](docs/XRAY.md) to see how one activation changes all ten scores.
2. Choose **Train two copies**. Both start from the original weights. Only one practices on shifted digits. **Train both** for 24 passes. The shifted copy gets this 9 right on pass 11, loses it on 12, then recovers.
3. Choose **Test on fresh digits** and **See a regression**. The 9 above was excluded from all training and scoring. How often did the change help other digits, and what did it cost?

| Correct on 400 held-out synthetic shapes | Original | Usual practice | Shifted practice |
| --- | ---: | ---: | ---: |
| Moved | 146 | 148 | **216** |
| In place | 397 | **400** | 384 |

Shifted practice fixed 88 moved examples and broke 20 compared with usual practice. It cost 16 correct answers in place. These paired measurements come from a fixed synthetic test set. They cannot predict accuracy on human handwriting. [Training protocol, controls and limits](docs/RETRAIN.md) · [Run the comparison offline](scripts/retrain.mjs)

## What if we center the input instead?

Choose **Try auto-centering** on the [position map](https://irusu67.github.io/neuron/#digits/shift/9/2/0). The weights stay fixed.

[![A 9 becomes a 5 after a two-pixel shift and a 9 again after centering](docs/position.svg)](https://irusu67.github.io/neuron/#digits/shift/9/2/0)

In a [separate position study](docs/POSITION.md), centering fixed **317** mistakes and broke **20** correct guesses across **810** placements of ten synthetic digits. Most placements cut off part of a stroke. On the 25 moves that kept every pixel, correct guesses rose from 20 to 25. [Watch centering fail on a 6](https://irusu67.github.io/neuron/#digits/shift/6/-3/-1/centered), [inspect the code](src/discovery/shift.ts) or reproduce the table with Node 24.

```sh
npm ci
npm run evaluate
npm run retrain
```

## Follow the computation

| Question | Working demo | Source |
| --- | --- | --- |
| Which neuron changed the answer? | [Turn a 4 into an 8](https://irusu67.github.io/neuron/#intro) with the ink held fixed. | [Rust inference](engine/lib.rs) · [Score differences](src/discovery/understand/evidence.ts) |
| Did the optimizer take the expected step? | [Train on Rings](https://irusu67.github.io/neuron/#training), then compare a gradient with a numerical slope. | [Backpropagation and Adam](src/learning.ts) · [Gradient tracing](src/studio/trace.ts) |
| Can a result survive a new environment? | [Train a driver](https://irusu67.github.io/neuron/#circuit) and run the winner on a different circuit. | [Driving physics and selection](src/driving.ts) · [Tests](tests/driving.test.mjs) |
| How does the 3D view scale? | [Inspect the Atlas](https://irusu67.github.io/neuron/#brain), a view that can evaluate a large network while drawing a subset of connections. | [WebGL](src/brain/gl.ts) · [Canvas fallback](src/brain/canvas.ts) |

<details>
<summary>All six experiments and a training walkthrough</summary>

## Pick an experiment

Try [your own drawing](https://irusu67.github.io/neuron/#digits/draw). The model tests each active neuron to find a switch that changes the guess or lowers its score. Open **Why** to inspect the evidence. **Digits** and **Atlas** keep the same drawing and switches while the tab stays open.

The first three activities show how a prediction is made. The other three let you change how a system learns. Choose **Guide** in any experiment for help with the controls and results.

| Experiment | Start here | What to watch |
| --- | --- | --- |
| [Digits](https://irusu67.github.io/neuron/#digits) | Choose **Mute two neurons**, then **Compare 01 & 16**. [Try your handwriting](https://irusu67.github.io/neuron/#digits/draw). | Either signal alone keeps the 7 ahead. Switch both off and the AI reads it as 3. |
| [Atlas](https://irusu67.github.io/neuron/#brain) | Choose **Follow signal**. Find the highlighted square of ink and open **Signal math**. | The orange path shows one contribution. Step through it or press Play. |
| [Puzzles](https://irusu67.github.io/neuron/#academy) | Turn the dial or slide the weight until the output reaches 0.70. | Five puzzles introduce signals, layers, learning, interventions and new data. |
| [Train](https://irusu67.github.io/neuron/#training) | Choose **One pass** and watch circle #9. | Switch to **Fresh** to test new points. Drag along the loss chart to revisit a pass. |
| [Cars](https://irusu67.github.io/neuron/#circuit) | Start the first heat. Compare **Copies** with **Mixed** in the next generations. | Small changes to a driver’s controls can help or hurt. Once a car completes a lap, test the winner on a different track. |
| [Walkers](https://irusu67.github.io/neuron/#arena) | Watch #01, replay the winner and race the champions. | The red mark shows where a fall erased the score. Trace the graph to compare both teams at any recorded generation. |

## Trace one training step

1. In **Train**, finish **Rings** and choose **Copy to Free lab**. This copies your run so you can keep experimenting without changing the challenge.
2. Select a hidden neuron, expand **Edit network & learning rate** and open **Trace gradient**. Choose a weight and tap a training point to see its contribution to the gradient.
3. Expand **Numerical check** to compare backpropagation with a measured slope. Read the predicted weight and select **Apply one step** to verify it.
4. Open **Compare** and slide the divider. Both surfaces use the same camera. The counts show which predictions changed on held-out examples.
5. In **Saved runs**, choose **Share link** to reproduce the timeline or **Export JSON** for an offline copy.

</details>

## How it works

| Component | Implementation |
| --- | --- |
| [Digit training](src/discovery/retrain) | Paired training in an inline Web Worker, cooperative fallback, reproducible JSON and checkpoint replay |
| Training | TypeScript dense network, manual backpropagation and Adam, verified with central differences |
| Time travel | Immutable weights and optimizer states, scrubbing, replay and branching |
| Inference | Rust compiled to WebAssembly, 5,338 parameters in the digit classifier |
| Visualization | React, SVG, Three.js projection, WebGL 2, Canvas fallback and depth-sorted surfaces |
| Driving | Fixed simulation steps, five range sensors per agent and evolutionary selection |
| [Atlas](docs/BRAIN.md) | Trained 202-unit classifier and an optional 4,250-unit network with generated weights and sampled connections |
| [Walkers](docs/ARENA.md) | Recurrent controllers, seeded mutation, 120 Hz planar physics and head-to-head tests |
| Delivery | Single-file Vite build with offline browser checks and GitHub Pages deployment |

The [guided training challenges](docs/PLAYGROUND.md) start with untrained weights. In XOR, try a straight line, then train with a hidden layer. Compare performance on 256 held-out points.

The separate digit model learned from 12,000 procedurally varied examples drawn from original stroke templates. It recognized 1,993 of 2,000 additional generated examples in the initial training run. Those examples share the generator and templates. This measures performance on synthetic strokes only. Softmax scores can be high even for incorrect answers.

## Reproduce in a development checkout

Use Node 24. The repository includes the Wasm module, so a frontend build requires no Rust toolchain.

```sh
npm ci
npm test
npm run build
npx playwright install --with-deps chromium --only-shell
npm run smoke
```

Open `dist/index.html` offline or use `npm run dev` during development. Set `CHROMIUM_PATH` to use an existing browser executable. The offline suites cover all six experiments, the opening, saved runs, transfers between labs and interaction across 14 viewport sizes. The [retraining suite](tests/retrain-browser.mjs) follows a signal edit into training, checks the per-shift comparison and browser Back, and matches the exported run against the CLI. The [position suite](tests/position-browser.mjs) checks its primary action at 12 sizes, reopens a specific regression and compares the browser CSV byte for byte with the command-line output.

To rebuild the engine, install Rust 1.90.0 with the wasm32-unknown-unknown target and run `npm run engine`. To regenerate the original digit classifier, install `training/requirements.txt` in a Python environment, run `OPENBLAS_NUM_THREADS=1 python training/train.py` and rebuild the engine. The training step regenerates weights and independent reference fixtures.

## Release

The workflow checks the committed engine against a clean Rust build, tests inference, builds the page and exercises the lab offline at desktop and mobile widths. A successful main run deploys the tested artifact to GitHub Pages when GitHub Actions is the Pages source and the PAGES_ENABLED repository variable is true.

See [the first visit](docs/DISCOVERY.md), [the computation contract](docs/CONTRACT.md), [release status and limits](docs/STATUS.md) and [contributor roles](AGENTS.md).
