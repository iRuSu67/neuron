# What can two pixels change?

[Try the experiment](https://irusu67.github.io/neuron/#digits/shift/9/2/0) · [See the counterexample](https://irusu67.github.io/neuron/#digits/shift/6/-3/-1/centered) · [Run the evaluation](../scripts/positions.mjs)

The classifier recognizes a centered **9**. Shift every pixel two columns right. No ink disappears, but the model gives **5** a score of **83.8%**. Press **Try auto-centering** and it reads **9** again. The weights stay fixed throughout.

[![The same raster before and after translation, then after centering](position.svg)](https://irusu67.github.io/neuron/#digits/shift)

The diagram groups ink intensity into four bands for print. The model reads the full floating-point raster. Each percentage is the largest softmax score for that input.

## Why this happens

In the [first layer](../engine/lib.rs), each of 32 neurons owns a different weight for each of 144 input positions. Moving a stroke changes which weights multiply its pixels. The [training generator](../training/train.py) varies position around the center, but a dense layer has no built-in guarantee that two translations get the same answer.

The proposed fix finds the smallest box around nonzero pixels and moves that box to the middle. It uses only the visible input. The procedure takes no class label, original coordinates or model scores. If the spare space is odd, the extra pixel goes to the right or bottom. This choice keeps movement integer-valued, so interpolation cannot blur a stroke.

## Run a paired test

For each of [ten stroke templates](../training/paths.json), try every horizontal and vertical offset from −4 to +4, including zero. Crop at the 12 × 12 boundary and fill empty locations with zero. Run two predictions on each placement, once as moved and once after centering. Compare both predictions with the template label.

| Cases | Placements | Correct as moved | Correct centered | Fixed | Broken |
| --- | ---: | ---: | ---: | ---: | ---: |
| Original positions | 10 | 10 | 10 | 0 | 0 |
| Moved with every pixel intact | 25 | 20 | 25 | 5 | 0 |
| Some ink clipped | 775 | 148 | 440 | 312 | 20 |
| **All positions** | **810** | **178** | **475** | **317** | **20** |

**Fixed** counts wrong guesses that became correct. **Broken** counts the reverse. The net improvement is 297 correct answers. Looking at that number alone would hide all 20 regressions.

Only the 25 intact moves isolate the effect of position. Most of the sweep also removes ink. Every placement comes from one of the ten templates used by the training generator, and nearby placements are related. This is a stress test on known shapes. It cannot estimate accuracy on new handwriting.

### Why leave centering optional?

Take [the 6 moved three left and one up](https://irusu67.github.io/neuron/#digits/shift/6/-3/-1/centered). About 24% of its ink intensity falls outside the frame. The original guess is **6** at **88.2%**. Centering the remaining stroke changes the guess to **5** at **99.8%**. A more confident model can be more wrong.

A sensible next test would freeze the centering rule, collect a separate consented set of labelled handwriting from different writers, and compare the paired outcomes by digit and distance from the edge. No visitor drawings are collected in this app.

## Reproduce the numbers

With Node 24 in the repository root, use the checked-in WebAssembly module.

```sh
npm ci
npm run evaluate
npm run --silent evaluate -- --csv > positions.csv
node --test tests/shift.test.mjs
```

The CSV contains the digit, signed x and y offsets, retained ink fraction, then the top guess and score for each condition. Right and down are positive. Scores are fractions before display rounding. **Download all 810 trials** in the app exports the same rows, even when you are inspecting a private drawing.

| Decision | Implementation | Check |
| --- | --- | --- |
| Run the same code in the UI and the terminal | [Bind a WebAssembly instance](../src/inference.ts) separately from Vite asset loading | [Compare with scikit-learn fixtures](../tests/model.test.mjs) |
| Keep pointer movement independent of inference | [Precompute the paired grid](../src/discovery/shift.ts) on entry, then [select a cell](../src/discovery/PositionLab.tsx) while dragging | [Exercise mouse, keyboard and touch offline](../tests/position-browser.mjs) |
| Verify outputs independently | [Reconstruct the network in TypeScript](../src/brain/network.ts) and implement a separate pixel scatter in the test | [Compare 3,240 predictions](../tests/shift.test.mjs) across both conditions and two neuron masks |
| Make results portable | A case link encodes a template number, two offsets and the centering choice | All 1,620 built-in views round-trip. The browser test checks the entire CSV against the CLI implementation. |

A personal drawing has no known label. Its map measures agreement with the first guess. It never enters the labelled comparison, a share link or local storage.
