# Why did the nine become a five?

Open the built HTML at `#digits/shift/9/2/0`. Choose **Why did it change?** beside the outcome. The original and moved drawings have the same ink. The AI reads the first as 9 and the second as 5.

1. Tap **A** and **B** to compare the measured signals. The AI gives each square its own weight. The move weakens signal 01, which favored the 9 over the 5.
2. Choose **Restore this signal**. The 9 takes the lead at 97.37%. The moved picture has stayed still. Only one number in the last hidden layer has changed.
3. Try **Mute**. The 5 rises from its original 83.82% to 99.75%. **Undo** returns to the measured B, even after several edits.
4. Drag the dial or slider to find other outcomes. The dial rim follows the scale and the center accepts a horizontal drag. On the slider, arrows change strength by 0.1, Page Up and Page Down by 1, Home and End reach the limits. Restore uses A’s full measured value. Use the selector, stepper or middle dots to start a fresh test of another signal.
5. **Trace the signal & see the math** opens the evidence. Close or Escape returns to the placement. Reset position moves ink back. Auto-centering relocates only the ink still visible.

After an edit on a built-in example, **Train two copies** starts the [paired training experiment](RETRAIN.md). On a centered example the link reads **Train on the raw move**. Both paths keep the placement and start with unedited weights. Browser Back reopens that exact map.

## Try to break the explanation

| Position fragment | Measured A → B | Restore the suggested signal on B |
| --- | --- | --- |
| `#digits/shift/9/2/0/centered` | 5 → 9 | 01 weakens. The 9 stays ahead. |
| `#digits/shift/6/-3/-1/centered` | 6 → 5 | 02 leaves the 5 ahead at 91.98%. No single restoration recovers the 6. |
| `#digits/shift/0/-2/-4` | 0 → 4 | 15 makes a third digit win. The 8 scores 97.39%. |
| `#digits/shift/0/-4/-4` | 0 → 6 | 07 lowers the 6 to 99.34%. The winner holds. |

The conclusion concerns a single intervention on this input. Restoring one activation cannot undo cropping or guarantee a particular answer. A high score can still be wrong.

## Reading the instrument

- The [comparison](../src/discovery/xray/decision.ts) uses the two rasters passed from the position bench and the trained model. Current drawings keep their disabled units. Built-in examples always use an empty mask. All state stays in the open view.
- A hollow ring shows A. A filled disc shows B. Enclosed area is proportional to activation. Each layer uses the same ceiling for both readings, `max(1, ceil(1.08 × joint peak))`. A slash denotes a disabled unit. The suggested signal starts near the center and all unit positions remain fixed during the comparison.
- The [drawing](../src/discovery/xray/Network.tsx) samples up to 5, 10 and 7 incoming fibers per successive layer, ranked by the larger of the two absolute products. It groups input anchors by row. The highlighted route uses changes in weighted products. A dashed incoming thread has a zero source in that observation. The dial shows a single strength. The solid exit ends at the highest score. The brief sweep indicates direction only.
- Score bars share the full 0–100% range. The circle and short stroke mark measured A and B. A white diamond on the dial marks an edit. Viewing A or B preserves a pending edit. **View edit** brings its scores back onto the diagram. The lower controls always operate on B.
- The [contract](CONTRACT.md#position-signal-comparison) defines the fixed pair and signed lead. For the moved 9 the activation falls from about 11.31525 to 4.65246. The weight for 5 minus the weight for 9 is −1.14129. This signal still favors 9 in B, but the change in its contribution adds 7.60421 raw units to the lead of 5 over 9. Percentages come from all ten outputs together. After an unsuccessful restoration we check the other eligible individual replacements before reporting that none work.
- The diagram uses SVG in every browser, including when WebGL is unavailable. The narrow version uses fewer dial ticks and moves the input grids above the fibers. The selector keeps all 16 signals available. Reduced motion suppresses the sweep and result animation. The fixed paths have a separate surface from the changing dial. Hiding the document releases the drawing and stops resize observation. Closing removes the view and its listeners. There is no continuous animation loop.

The design drew on [3Blue1Brown’s digit lesson](https://www.3blue1brown.com/lessons/neural-networks) for visible strengths, [Distill’s circuits](https://distill.pub/2020/circuits/zoom-in/) for following individual connections and the [What-If Tool](https://pair-code.github.io/what-if-tool/) for testing one change. A radial sketch crowded the ten competing exits. The side-on layout keeps the compared images and the winning score at opposite ends of the same thread.

## Reproduce the checks

Use Node 24 and the checked-in Wasm. Set `CHROMIUM_PATH` for an existing Chromium installation if needed.

```sh
npm ci
npm run evaluate
npm test
npm run build
npm run smoke
```

The numerical tests use the little-endian training export directly. They check 1,620 paired views, all 16 individual Wasm masks, disabled units in both layers, zero crossings, a near-tie and frozen inputs. The tolerance is 0.00001 absolute for float32 comparisons and 1e−10 for independent JavaScript reconstructions. The measured Undo path reuses the exact B array. The 810-row evaluation CSV matched the base byte for byte, with 178 correct as moved, 475 centered, 317 fixed and 20 broken.

A further regression test compares every eligible zero replacement in all 1,620 views against a fresh Wasm mask. It runs once with every unit on and again with zero-based IDs 0, 31, 32, 36 and 47 off. All 46,980 winners and hidden vectors agreed. The maximum absolute score discrepancy was below 0.00000174. With all units on, 1,243 views changed winners. The suggested restoration recovered A in 190, brought a third digit to the front in 494 and left B ahead in 559. These counts describe paired views of known templates, including centering and cropping.

Four fresh agent playtests used the entry link with no advance explanation. The desktop visitor tried dragging the readout and found the initial wording ambiguous. The dial now works and the opening line explains the role of square position. The phone visitor found the truncated selector and unexpected reset on changing signals. The tablet visitor expected Undo to step back through edits. The picker now shows the full unit number and explains the return to measured B. On the 320-pixel phone a fourth reviewer needed the math disclosure to tell why 4 was compared with 9 after moving one square right. The opening line now identifies B’s runner-up when the two guesses agree and the selected signal changes. These were agent sessions. Human usability and physical-device performance remain untested.

### Offline measurements

The single HTML grew from 953,475 to 992,129 bytes, a cost of 38,654 bytes. The dedicated test ran from `file://` in headless Chromium 158.0.8127.0 on cloud Linux x86-64 with networking and WebGL disabled. It used a fresh 1366 × 768 page for each timing and a 96-step mouse drag out and back. Each column reports the median of three runs of the timing check.

| CPU | Click to second animation frame | Drag duration | Input events | Median / p95 frame interval | p95 input to next frame |
| --- | ---: | ---: | ---: | ---: | ---: |
| Normal | 41.4 ms | 1,750 ms | 96 | 16.7 / 16.7 ms | 6.2 ms |
| 4× slowdown | 249.8 ms | 5,766 ms | 96 | 16.7 / 50.0 ms | 51.8 ms |

First open ranged from 38.2–42.3 ms normally and 235.9–541.2 ms with throttling. The slowest throttled p95 frame interval was 66.6 ms. Timings include automation and host scheduling noise. A frame callback does not measure display latency. Throttling cost several frames on first open and some redraws missed a 60 Hz interval.

The browser checks cover the score calculation, keyboard order, touch events, custom ink and switches, rotation, reduced motion, both themes, repeated opens, Back, reload, focus, scroll, overflow and console errors. In a separate lifecycle check, Chromium reported 819 nodes and 265 event listeners before entry and the same counts after 3, 13 and 23 open, edit and close cycles with garbage collection. The shared smoke command runs both the [dedicated check](../tests/xray-browser.mjs) and the [handoff into training](../tests/retrain-browser.mjs).
