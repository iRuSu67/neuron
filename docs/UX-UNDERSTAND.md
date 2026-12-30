# From a drawing to a decision

Based on `60162e9fecd9b9ac8e63150bae98dc5a6d4f120d`. Integrate the route files together. No shared styles, route, storage, dependency, test-selector or model changes are required.

## Three decisions

1. **Keep the same ink in view.** On a fresh phone the blank chart looked like a result, a dot looked decisive and Restore moved. At 360×740 I tried a stacked pad and a side-by-side pad with the same inference. Only the second kept the guess, switches and explanation together. [3Blue1Brown’s digit example](https://www.3blue1brown.com/lessons/neural-networks/) suggested starting with a prediction the visitor can dispute. Try 7 with either switch alone, then both. Try 0 to see a score move without changing the answer.
2. **Locate the evidence.** Atlas once started at “Pixel 93” with no location. Inspired by [Distill’s linked views](https://distill.pub/2018/building-blocks/), the journey now marks the square in the actual raster, links each stop to its calculation and compares the winner with the previous winner or current runner-up. The camera and inspector get separate space.
3. **Let the learner change the figure.** The old dial looked draggable but only its slider worked. [Ciechanowski’s Bicycle](https://ciechanow.ski/bicycle/) separates adjusting the simulation from moving the camera. Here the dial and chart accept direct changes, with sliders, buttons and keys as alternatives. [W3C on dragging](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html) and [pointer cancellation](https://www.w3.org/WAI/WCAG22/Understanding/pointer-cancellation.html) informed the alternatives and interrupted-stroke checks.

## Contract notes for integration

- Digits compares each switch to the previous state of the same ink. The score chart retains the all-on reference. The optional four-row comparison varies only IDs 32 and 47. Other masks stay fixed. A partial-mark warning uses fewer than ten nonzero pixels and never changes inference. Ranking uses unrounded scores, with the lowest index winning an exact tie.
- The trained Atlas shares the current drawing and switch states with Digits. Follow uses the existing strongest positive contributions, so after muting it traces surviving signals. The camera tour is separate. Math pauses motion. Applying new ink in the trained Atlas restores the shared switches. The opening portrait APIs are unchanged.
- Academy plots the same 256 XOR validation examples used for accuracy. The boundary samples an 80×80 grid. Checkpoint spacing represents ordered trials, with actual training passes labeled. Reset puzzle clears the attempt. Reset progress still requires confirmation.

## Verification

Node 24.24.0, offline Chromium and the built single file. Commands from the checkout follow.

```sh
npm ci
npm test
npm run build
export CHROMIUM_PATH="$(realpath ../browser/chromium)"
npm run smoke
node tests/understand-browser.mjs
git diff --cached --check
```

I inspected 320×640, 360×740, 390×844, 768×1024, 1024×768, 1366×768, 1440×900 and rotated layouts. Separate Playwright runs exercised WebGL through SwiftShader, Canvas, pinch, denied storage and both themes. The dedicated browser test checks cancellation, rapid taps, two-stroke transfer, unchanged answers, hidden Canvas work and all five puzzles.

Two blind agent walkthroughs flagged confusion between a muted signal and the active path, a shifting disclosure and a chart that ignored taps. A third agent verified the switch comparison and found faint advanced values. I fixed the contrast and moved the intro reference to the guide. These were agent reviews and browser emulation. Physical devices, assistive technologies and human comprehension remain unverified. The most demanding moment is reading the scrollable weight table on a short phone.
