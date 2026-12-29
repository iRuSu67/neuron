# NEURON

**[Open the live lab](https://irusu67.github.io/neuron/)** · [Model internals](docs/CONTRACT.md) · [Release status](docs/STATUS.md)

Fly through a working digit classifier. Silence one neuron and see a 4 turn into an 8. Train your own network or race two teams of evolving walkers across five unseen courses. The whole lab runs in one HTML file with no account, external fonts, API keys or inference service. Save a training run on your device or send a link that reconstructs it. Digit drawings stay in memory in the current tab.

[![NEURON training lab showing a trained spiral classifier and its network and history](docs/training.jpg)](https://irusu67.github.io/neuron/)

## Try the lab

| Experiment | Try this | What to watch |
| --- | --- | --- |
| [Training lab](https://irusu67.github.io/neuron/#training) | Press **Watch training**. Rotate the 3D surface and tap a point to inspect its prediction. | The model bends its decision boundary around two intertwined spirals. |
| [Neural atlas](https://irusu67.github.io/neuron/#brain) | Select **H2 · 08** on the opening digit. Choose **Mute unit**, then **Restore unit**. | One hidden unit changes the winner. **Follow signal** traces a chain of contributions to the output. |
| [Digit lab](https://irusu67.github.io/neuron/#digits) | Choose **Mute two neurons** and then **Restore pair**. | The same drawing changes from a 7 to a 3 and back. Inspect the incoming weights to see what reaches each neuron. |
| [Evolution circuit](https://irusu67.github.io/neuron/#circuit) | Choose Harbor and press **Evolve**. Turn on the first-generation trail for comparison. | New drivers inherit variations of successful steering and throttle policies. |
| [Walker arena](https://irusu67.github.io/neuron/#arena) | Compare **Gen 1** with **Replay champion** and run a **Tournament**. | Two populations learn on one course. Each champion then faces five courses that played no part in selection. |
| [Academy](https://irusu67.github.io/neuron/#academy) | Start with **Wake a neuron**. Change one weight to reach the target output. | Five graded experiments lead from activation to overfitting. Your progress stays on this device. |

## Trace one training step

1. In **Training lab**, select a hidden neuron and open **Trace gradient**. Choose a weight and tap a training point to see its contribution to the gradient.
2. Expand **Numerical check** to compare backpropagation with a measured slope. Read the predicted weight and select **Apply one step** to verify it.
3. Open **Compare** and slide the divider. The two surfaces use the same camera so you can see exactly where the classifier changed. The counts beneath them measure predictions on held-out examples.
4. In **Saved runs**, choose **Share link** to let someone reproduce the timeline, or **Export JSON** for an offline copy.

## How it works

| Component | Implementation |
| --- | --- |
| Training | TypeScript dense network, manual backpropagation and Adam, verified with central differences |
| Time travel | Immutable weights and optimizer states, scrubbing, replay and branching |
| Inference | Rust compiled to WebAssembly, 5,338 parameters in the digit classifier |
| Visualization | React, SVG, Three.js projection, WebGL 2, Canvas fallback and depth-sorted surfaces |
| Driving | Fixed simulation steps, five range sensors per agent and evolutionary selection |
| [Atlas](docs/BRAIN.md) | Trained 202-unit classifier and an optional 4,250-unit network with generated weights and sampled connections |
| [Walkers](docs/ARENA.md) | Recurrent controllers, seeded mutation, 120 Hz planar physics and head-to-head tests |
| Delivery | Single-file Vite build with offline browser checks and GitHub Pages deployment |

The training lab starts with 80 epochs computed on the device. Reset to build a model from scratch. For a simple comparison, select XOR, remove all hidden layers and train. Repeat with a hidden layer. Compare performance on the 256 held-out points.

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

Open dist/index.html offline or use npm run dev during development. Set CHROMIUM_PATH to use an existing browser executable.

To rebuild the engine, install Rust 1.90.0 with the wasm32-unknown-unknown target and run npm run engine. To retrain, install training/requirements.txt in a Python environment, run OPENBLAS_NUM_THREADS=1 python training/train.py and rebuild the engine. The training step regenerates weights and independent reference fixtures.

## Release

The workflow checks the committed engine against a clean Rust build, tests inference, builds the page and exercises the lab offline at desktop and mobile widths. A successful main run deploys the tested artifact to GitHub Pages when GitHub Actions is the Pages source and the PAGES_ENABLED repository variable is true.

See [the computation contract](docs/CONTRACT.md), [release status and limits](docs/STATUS.md) and [contributor roles](AGENTS.md).
