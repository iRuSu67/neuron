# NEURON

An interactive lab for exploring what happens inside a neural network. Draw a digit, watch the hidden layers light up, then turn off a bright neuron and see whether the prediction changes.

## First experiment

The browser turns each stroke into a 12 × 12 grid and passes it through two hidden layers. Select a unit to inspect its activation. Disable several units, check the scores for all ten digits and use **Restore all** to compare against the original network.

NEURON runs from a single HTML file. It needs no account, API key, hosted inference service or external font requests. Drawings stay in memory on the visitor’s device.

## How it works

| Component | Implementation |
| --- | --- |
| Interface | React and TypeScript |
| Network view | Three.js vector projection and two Canvas layers |
| Inference | Rust compiled to WebAssembly, 5,338 parameters |
| Model fitting | Python, NumPy and scikit-learn, during development |
| Delivery | Vite single-file build with offline browser checks |

The model learned from 12,000 procedurally varied examples drawn from original stroke templates. It recognized 1,993 of 2,000 additional generated examples in the initial training run. Those examples share the generator and templates. This measures performance on synthetic strokes only. Softmax scores can be high even for incorrect answers.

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

The workflow checks the committed engine against a clean Rust build, tests inference, builds the page and exercises the offline experience. To enable publishing for a repository, select GitHub Actions as the Pages source and set the repository variable PAGES_ENABLED to true. A successful main run can then publish the artifact.

See [the computation contract](docs/CONTRACT.md), [current limits and next milestone](docs/STATUS.md) and [contributor roles](AGENTS.md).
