# Can a copy learn to read a moving digit?

## Fixed protocol, version 1

Set before the first test evaluation. Seed 42, 1,000 practice, 200 development and 400 test shapes. Each class has 100, 20 and 40 respectively. Compare a copy that sees the usual position to one that sees a fixed nonzero integer move per shape, uniformly sampled from the 24 neighbours within two pixels on each axis. Development and test use the same distribution independently of the chosen practice radius. Both copies see the same shapes and labels in the same order, for 24 passes of 25 batches of 40, with Adam at 0.003. Update only the last two layers. No auto-centering, early stopping, data-dependent normalization, checkpoint selection or tuning on the test set.

The primary comparison is the difference in correct answers on the 400 moved test marks, using the last pass. Also check the same shapes in place, and partition the moves by ink survival. Show the untouched model separately. One moved view per shape. Two views of the same shape are related. Neither view represents an independent human writer. The example from the map is a probe only.

## Try it in 30 seconds

Open `#digits/shift/9/2/0` and choose **Train a copy**. The demo is the 9 that the model reads as 5 at 83.8%. Compare the two strips of practice digits. Choose **Train both**. Each filled square is an actual guess on that same 9. Pause and choose **One pass** to make 25 updates. Resume, then use **First change** to see pass 11. The shifted copy gets the 9, loses it on 12, then recovers on 15. **Replay passes** only reads the saved history. **Train from here** takes real updates again.

At pass 24, choose **Test on fresh digits**. Compare **See a fix** and **See a regression**. Switch to **All ink kept** to isolate position. Change the practice shift to zero and choose **Reset & train both** to check that the copies agree. The results compare every tested practice radius for this example, with moved and in-place counts side by side. The standard test always uses the original held-out cases. Comparing several radii on it is exploratory.

A centered source such as `#digits/retrain/6/-3/-1/centered` shows the map’s centered prediction in text and the raw move on the grid. The back link restores the flag and exact offsets. Reset restores the current recipe at pass zero. A rerun replaces the checkpoints and retains final counts for earlier practice radii on the same case. A new case clears both. Leaving the lab pauses it. Reloading clears it.

## Reproduce

Use Node 24 in a checkout with `npm ci` completed.

```sh
npm run retrain
node scripts/retrain.mjs --json
node scripts/retrain.mjs --recipe '{"version":1,"seed":42,"radius":2,"source":"#digits/retrain/9/2/0"}'
npm run evaluate
npm test
npm run build
npm run smoke
```

The browser suite takes the same optional `CHROMIUM_PATH` as the other suites. The shared smoke command includes [the retraining suite](../tests/retrain-browser.mjs).

**Copy or rerun this recipe** accepts only the four recipe fields in up to 256 characters of JSON. The version fixes the seed, model, generator and budget. Radius is an integer from 0 through 3. Only validated built-in inputs are accepted. Pass the recipe object alone to replay. The full export is evidence, never an input. It has the model SHA-256, recipe, policy, split IDs, 25 probe and development checkpoints, totals and per-class counts by split, and 800 test views with ID, label, offsets, retained fraction and all three guesses. Training uses full precision. Exported checkpoint scores and losses use nine significant digits to avoid reporting insignificant math-library differences. The browser and CLI matched on the complete standard JSON.

## What happened

Correct counts from the locked standard recipe. Usual and shifted refer to **practice**. Both copies and the original see the same test marks.

| Test view | N | Original | Usual | Shifted | Fixes | Regressions | Both right | Both wrong |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| In place | 400 | 397 | 400 | 384 | 0 | 16 | 384 | 0 |
| Moved | 400 | 146 | 148 | 216 | 88 | 20 | 128 | 164 |
| Moved intact | 161 | 81 | 88 | 114 | 32 | 6 | 82 | 41 |
| Clipped | 239 | 65 | 60 | 102 | 56 | 14 | 46 | 123 |

Shifted practice gained 68 moved answers over usual practice, including 26 when every pixel survived. It lost 16 in place. A fix means usual was wrong and shifted was right. A regression is the reverse. Confidence changes and swaps between wrong guesses add nothing. Subtracting regressions from fixes gives the signed difference. No blank views were excluded. The intact and clipped rows partition the moved row, so do not sum all four.

For the demo at pass 24, usual practice still chose 5 at 99.9%. Shifted practice chose 9 at 40.9%, with 5 at 27.9%. This is one uncertain win. In the separate development check the two copies read 83 and 116 of 200 moves correctly. These samples come from the same template families used to train the original. The result says nothing about accuracy on new human writers. The [810-placement study](POSITION.md) remains a different experiment on the original templates.

## Data and exclusions

- The [original project strokes](../training/paths.json) are the only source. ID runs from 0 through 1599, label is ID modulo 10. Shuffle the ranks of each class separately. Ranks 0–99 go to practice, 100–119 to development and 120–159 to test. Both views stay in one split.
- Reuse the project's seeded 32-bit generator. Add 10000 to the seed for split ranks, 20000 for vector variation, 30000 for practice placement, 30001 for evaluation placement and 40000 plus the one-based pass for each Fisher–Yates order. Both arms share a single order. The schedule draws one fixed offset per practice shape. Sample the integer square uniformly, skipping the origin except for radius zero. Changing practice radius cannot change the evaluation moves.
- About the point (6, 6), draw scale uniformly in [0.71, 0.99). Add independent symmetric uniform variations up to 0.06 horizontally and 0.03 vertically. Add horizontal shear up to 0.105 and vertical tilt up to 0.055. Perturb each distinct vertex by up to 0.21 and 0.20 pixels respectively. Repeated vertices stay joined. Smaller digits leave room to move. In place means rendered about the usual origin, without auto-centering the visible box.
- Compute the existing distance falloff on the 12 × 12 grid. Reject a duplicate raster within or across splits or against the 810 original placements. The intentional radius-zero pair shares a view. Hash buckets use an exact pixel check. The fixed recipe had no collisions requiring rejection. Abort on an invalid practice mark. A blank evaluation mark counts as excluded. Retained ink is the full shifted intensity sum divided by the original sum. Only an exact 1 is intact. Faint occupied pixels are lifted for display alone.

## Computation and checks

The [adapter](../src/brain/network.ts) reads output-major matrices followed by bias blocks from the Wasm weight export. Of 5,338 parameters, 4,640 remain frozen. The first ReLU output for each raster is therefore safe to cache. Private 698-parameter heads use Float64 arithmetic for the second ReLU layer and linear output. With logits z, target y and m the maximum logit, the loss is m − z[y] + log Σ exp(z − m). The output derivative is softmax(z) minus the one-hot label. Multiply by the transposed output matrix, then zero nonpositive ReLU derivatives. Weight gradients are outer products and bias gradients are the deltas. Average by batch before bias-corrected Adam with β₁ = 0.9, β₂ = 0.999 and ε = 10⁻⁸ outside the square root. Failures stop the run. Reset makes fresh copies.

- The independent 2 → 2 → 3 fixture checks all 15 derivatives away from corners by central differences with step 10⁻⁵ and verifies a full Adam step. Tests cover extreme logits, nonfinite inputs, unchanged feature weights, all 1,600 optimized rasters against the original kernel, and interrupted batches.
- At pass zero 16,200 probabilities across raw and centered placements agreed with Wasm within 10⁻⁵. The largest measured absolute difference was 1.47 × 10⁻⁶. All winners agreed, including 23 views with less than 0.05 between first and second. Rank before rounding and break exact ties by lowest digit. Near ties can differ across runtimes.
- A separate scratch check in NumPy 2.3.5 read the binary as little-endian float32, took only the clean rasters, labels and offsets as data, rebuilt moves by padding and cropping, regenerated batch order and trained each head with matrix operations. Across all 24 completed passes the largest absolute parameter difference was 6.20 × 10⁻¹³ for usual and 3.89 × 10⁻¹⁶ for shifted. All 1,600 arm-by-view test predictions agreed. NumPy is not a project dependency.
- Changing only final labels left all learned weights, moments and development history unchanged. Zero translation produced bit-identical copies. The browser suite checks exported JSON against a separate CLI process and tests stale messages, navigation, simulated document hiding and worker unavailability.

The tradeoff worth challenging is freezing the first layer. It bounds latency and makes the control easy to inspect, but the head cannot recover spatial information the original feature extractor discarded. A full-network comparison would need its own predeclared protocol and a new test set.

## Implementation references

The [cross-entropy definition](https://docs.pytorch.org/docs/2.16/generated/torch.nn.CrossEntropyLoss.html) and [Adam paper](https://arxiv.org/abs/1412.6980) informed the numerical checks. The [scikit-learn leakage guidance](https://scikit-learn.org/stable/common_pitfalls.html#data-leakage) motivated separating development from the locked test. [Distill's interface examples](https://distill.pub/2018/building-blocks/) informed keeping the same probe in view as predictions change. [Vite worker imports](https://vite.dev/guide/features.html#web-workers) and [worker lifecycle guidance](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers) informed the inline worker and cancellation path.

## Cloud review

Node 24.24.0, headless Chromium 158.0.8127.0, Linux cloud CPU reported as AMD EPYC 9V45. Timings below are observations on this host. The branch's standalone HTML grew from 953,475 to 1,006,739 bytes (+53,264). No separate worker asset is needed. The lab opens only on its route.

| Offline path from the map | Probe visible | Practice strips ready | First pass after start | All 24 passes | Test after click |
| --- | ---: | ---: | ---: | ---: | ---: |
| Inline worker | 10 ms | 105 ms | 31 ms | 5.73 s | 19 ms |
| Worker disabled | 11 ms | 76 ms | 16 ms | 5.71 s | 17 ms |

The UI requests one pass at a time with a 240 ms reading interval between passes. There is no precomputed trajectory. Four unpaced Node runs took 133–191 ms including data and testing. At the last pass the runner retained 3,345,560 typed-array bytes, of which 837,600 were weights and moments for 25 paired checkpoints. This excludes JS object overhead, canvas storage and the final inspection payload. The fallback uses the same generator with a 4 ms slice target and yields between small groups of examples. Canceled work never changes a displayed checkpoint. A run ID and command token separate stale responses from the active request.

The 4× CPU profile put practice rasterization and duplicate keys at the top of fallback setup. Limiting the distance loop to segment bounds and replacing spread-string keys with exact bucket checks cut the measured interval from first render to practice strips from 1,111 to 608 ms. Standard results were identical before and after. The final 4× pause-to-second-animation-frame observations were 23.2 ms with the worker and 22.4 ms without. Throttling uses Chromium's page CPU setting and does not guarantee equivalent worker slowdown.

Two fresh reviewer agents independently explored the offline file starting only from the position map. The laptop reviewer's first hesitation concerned whether the map contained guesses or moves. The phone reviewer wondered how the wrong guess could score 83.8%. Both mistook the original review slider for a completed run. The revised slider spans the full budget, the guess strips accept taps, and the raw score has a nearby explanation. The centered link flags the raw move. Results now label the applied shift, retain a matching error filter and can compare the previous radius. Direct shift buttons replaced a menu after the touch reviewer struggled to select zero.

Follow-up checks covered the complete journey, including the zero control by touch, and renders at 320 × 640, 390 × 844, 768 × 1024, 1366 × 768 and 1440 × 900 in the standalone file. Browser viewport and touch emulation are not physical-device tests. The blind reviews were by agents, with no human participant. Headless tabs stayed visible, so the dedicated test sets the document hidden flag and dispatches the visibility event. Real hash navigation and Back are exercised separately. The existing map's arrow keys require focus on its grid or draggable mark after Reset position. That behavior is outside the retraining link change.
