# Follow the 9

Visit [Follow the 9](https://irusu67.github.io/neuron/#story) or open the offline file for the first time. Try **Still a 9 → Fix the two-square guess → Find the switch → Cross to step 23**. Replay resets the question and edit. Native scrolling alone reveals the outcome. The five story sections precede the same mounted Practice component. Height changes update jump targets. Browser Back preserves handwriting.

## Design and computation

At the base revision the selected pixel vanished into a web of lines. I expected matching addresses on two grids to make one contribution traceable into the sum. Two canvas prototypes reversed in one gesture at 320×568 and 1280×720, both with a 16.7 ms median frame interval. The fan of contributions obscured the chosen path halfway. The paired grids cost slightly more to draw (phone p95 0.5 vs 0.3 ms) but preserved both endpoints.

The [Jacquard loom](https://blog.scienceandindustrymuseum.org.uk/jacquard-loom/) inspired that registration. I tried [3Blue1Brown’s sample digit](https://www.3blue1brown.com/lessons/neural-networks/). [Distill](https://distill.pub/2017/aia/) informed linked inspection, [The Pudding](https://pudding.cool/process/responsive-scrollytelling/) the phone layout, and [Pointer Events](https://www.w3.org/TR/pointerevents3/) and [WAI](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html) the pan, cancellation and tap paths.

Pen corners are rounded for illustration. The input stays the exact template raster. Picking a square decomposes one neuron’s 144 products plus bias before its positive gate. The fold tracks the active first-layer contributor with the largest drop into the suggested second-layer unit. Arrows summarize whole layers. Motion is illustrative.

The bundled classifier reads all three placements. Two columns right preserves every ink value and yields 5 at 83.82%. Signal 01 drops from 11.31525 to 4.65246. Restoring only it gives 9 at 97.37%. All 101 dial positions use ten actual scores. Ties are distinct from wins and a third winner interrupts the crossing shortcut.

## Evidence from the opening branch before integration

Node 24.24.0, offline headless Chromium 158.0.8127.0, 390×844, reduced motion, WebGL disabled. HTML grew from 1,080,705 to 1,104,611 bytes. The automated dial sweep dispatched an input event every other animation frame. Times in ms cover 96 samples after five warm-ups.

| CPU | Median synchronous dispatch, base → final | p95 to second frame, base → final |
| --- | --- | --- |
| Normal | 1.7 → 0.8 | 36.4 → 33.6 |
| 4× slowdown | 7.0 → 3.6 | 46.0 → 41.2 |

The old dial rebuilt the network drawing. Static layers now stay memoized, hidden SVG groups leave layout and chart markers use transforms. Timing varied on the shared host, including a 99 ms outlier at 4×.

Two blind AI visitors mistook the cover divider for the later drag. I reframed the prompt and fixed a literal two-column drag that moved just one. A fresh laptop reviewer caught a clipped next action. Both that action and the expanded sum now fit 1280×720. All three understood the temporary edit. The network overview remains dense on short screens. Human, physical phone and screen reader evaluations remain open.

```sh
npm ci
npm test
npm run build
node tests/essay-browser.mjs
node tests/opening-browser.mjs
npm run smoke
npx vite build --mode story --outDir test-results/story
STORY_PREVIEW=test-results/story/index.html node tests/essay-browser.mjs
```

Set `CHROMIUM_PATH` for an external browser. Coverage includes seven viewport sizes, enlarged text, touch cancellation, rotation, keyboard, replay, fast and reverse scroll, offline return and independent calculations.
