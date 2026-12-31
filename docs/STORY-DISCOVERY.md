# Which part changed the guess?

[Assignment](https://github.com/iRuSu67/neuron/blob/4256b1fcc62cef60394d09dbd521ce6cf155b5b6/docs/story/02-discovery.md) · base `6dc1a7c` · last chapter of `#story`

**Use sample 9 → Cover part of it → Find smallest cover**. Switch the illustrated spots, uncover, then try any legal position under **How do we know?**

## Why this interaction

Redrawing at the edge changed both position and handwriting. My hypothesis was that sliding one object on fixed ink would make the cause easier to see. I tried a paper square and intersecting strips on the same 390 × 844 and 1440 × 900 displays. Both reached the same input. The square took one tap versus two and left visible ink untinted. [Print registration](https://helpx.adobe.com/photoshop/desktop/print/set-print-output-options-for-commercial-press.html) inspired the aligned corners across drawing, covering and proof.

- [Zeiler and Fergus §4.2](https://cs.nyu.edu/~fergus/papers/zeilerECCV2014.pdf), [Captum](https://captum.ai/api/occlusion.html) and [Distill](https://distill.pub/2020/attribution-baselines/) shaped the joint removal and zero baseline. Results describe this intervention only.
- [PAIR](https://pair-code.github.io/what-if-tool/learn/tutorials/counterfactual/) prompted an explicit distance measure. Stepping and toggling output in [TensorFlow Playground](https://playground.tensorflow.org/) suggested showing the changing score alongside the winner.
- [Direct manipulation](https://www.cs.umd.edu/users/ben/papers/Shneiderman1997Direct.pdf), [PhET](https://phet.colorado.edu/publications/Paulson_etal_2009/Paulson_etal_2009.pdf) and [W3C](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html) informed reversible moves, optional hints and tap alternatives. Tab to the pad. Arrows and Space control the pen or cover. +/− resize.

Two blind AI visitors drew digits and understood the network stayed fixed. Touch feedback led to **Score for 9** and a new prompt after matching the minimum. Desktop feedback changed a misleading verdict to **Wrong guess?**. Both wanted a precise preview of the first puzzle. Return visits caught lost keyboard focus, a hidden pad and footer overlap in the expanded proof. Browser regressions cover all three. Human testing on physical phones remains outstanding.

## Contract

The original pad and final beat remain. Edits reset results and best size. Digits gets original strokes through the shell’s state setter, preserving its switches. Retraining uses a built-in probe. Back restores the experiment and scroll. All ink and results stay in tab memory.

At pen lift the canonical float32 grid is authoritative. Zero a square on a copy and run unmuted Wasm. Search up to 649 positions, sides 1–11, removing positive ink and retaining ten or more positive cells. Finish the first successful side. Minimize the original class’s unrounded score, then row and column. Compare the closest hidden ink sum among holds of that size. If none flip, show the largest absolute score movement or explain zero valid spots.

## Verification on the discovery branch before integration

Independent exhaustive reference on ten templates and five synthetic paths. Separate double-precision forward pass from weights with absolute tolerance 0.00002. Browser tests reconstruct visible cells and check scores against another Wasm instance.

Cloud Linux x64, AMD EPYC 9V45, Node 24.24.0, Chromium 158. Single HTML grew from 1,080,705 to 1,107,951 bytes. Median milliseconds to DOM change over 15 warm runs at 390 × 844 with DevTools CPU throttling. Physical input and display latency excluded.

| Action          | Ordinary |   4× |
| --------------- | -------: | ---: |
| Sample before   |      1.2 |  3.6 |
| Sample now      |      1.1 |  7.2 |
| One arrow move  |      0.9 |  4.0 |
| Search feedback |      1.2 |  5.5 |
| Search result   |      8.0 | 42.8 |

The slowest throttled search took 223 ms. Work yields in roughly 4 ms slices. Reusing unchanged ink reduced raster work on point 960 of a synthetic stroke from 12.45 to 0.038 ms at 4×. Lift still checks the full grid.

Ran `npm ci`, `npm test`, `npm run build`, both `tests/essay-browser.mjs` and `tests/discovery-cover-browser.mjs`, and `npm run smoke`. Repeated both scripts after `npx vite build --mode story --outDir test-results/story` with `STORY_PREVIEW=test-results/story/index.html`. Offline checks included 320 × 568 through 1440 × 900, rotation, dark theme, enlarged text, reduced motion, touch cancellation, keyboard, reload, Back and all six Explore links.
