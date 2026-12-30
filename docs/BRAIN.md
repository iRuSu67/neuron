# Neural atlas

[Open Neural atlas](https://irusu67.github.io/neuron/#brain). The atlas lives in `src/brain/Brain.tsx`. It loads its own copy of the bundled Wasm engine on first activation. A hidden page keeps its experiment and camera, cancels animation and releases keyboard input. Unmounting disposes the graphics resources, observers and listeners. Styles are scoped to `.brain-page`.

## First experiment

1. Open the highlighted **Neuron 8** in the second hidden layer on the opening sample 4. Press **Mute neuron**. The softmax winner changes to 8. **Restore neuron** recovers the original result.
2. Choose **Follow signal**. The camera follows a chain of actual connections. Find the marked square in the input grid and use **Next** to follow one path. **Signal math** pauses playback to show the activation, weight and product. Playback starts paused. The final stop retains the equation and opens **Why** to test the effect of covering ink in the trained network.
3. Open **Draw** to draw or choose a new sample. The first stroke replaces a sample. **Use input** runs inference and clears interventions. The model menu also offers **Reset experiment**.

| Control | Action |
| --- | --- |
| Drag or arrows | Orbit, or look around in Fly |
| Scroll, pinch or + / − | Zoom, or move forward and back in Fly |
| O / F / T / G | Orbit, Fly, Tour, Follow signal |
| W S / A D / E Q | Travel, strafe, rise and descend in Fly. Hold Shift for speed |
| Touch in Fly | Hold Forward or Backward and drag to steer |
| Tap a point, layer name or I | Inspect. Switch layers, enter a unit number, step through units or center the view |
| Space on the viewport / R | Pause or resume motion / reset the camera |
| Model menu | Choose classifier, generated large network or low-power rendering |

## Computation and display

The trained view follows [the digit model contract](CONTRACT.md). Each visible fiber has real endpoints in adjacent layers and reads the corresponding matrix entry. Raw activations stay in the inspector. Brightness scales within a layer. Muting masks a hidden unit after ReLU and recomputes downstream scores. Connections in the inspector are sorted by absolute input × weight. The comparison tracks the current winner’s score against its score before the last switch, even when another digit moved further. The advanced panel retains the all-on prediction.

The default classifier places input squares, two rings of neurons and ten digit scores in reading order. A Canvas painter projects those coordinates with the same camera used for picking. The orange path and paused marker use the same wire samples as the journey. Only a sample of background connections appears. **Brain shape** in the display menu changes the layout without changing the inference. The profile and its folds are a spatial arrangement. Pulses illustrate direction and have no timing or anatomical meaning. The trace walks backward from the winner, choosing the largest strictly positive product at each step, and then plays those edges forward. If no positive input exists the path ends there. This local trace does not measure causal attribution. A unit mask tests an actual intervention.

Large mode uses 144 → 2,048 → 2,048 → 10. Seed 731 generates perturbed copies of trained channels. Each incoming weight receives uniform jitter in [−0.06, 0.06) before division by the source replication factor. Each bias receives jitter in [−0.03, 0.03). These generated parameters have no separate training or accuracy claim. All 4,509,696 weights participate in dense inference regardless of display detail.

Three.js supplies the camera, curves and transforms. In the brain shape layout, WebGL 2 draws screen-space fibers and luminous points. A separate Canvas layer carries moving signals so the stationary graph can be reused. Zooming in resolves more units and fibers. In large mode the renderer samples up to 8,778 background connections, with the selected unit, strongest links and traced path handled separately. Moving cameras shed detail under load. The Canvas fallback shares the 3D layout, projection, controls and inference, with a lower frame cap and fewer fibers. Context loss also triggers this fallback. Reduced motion starts paused.

## Verification

Run `npm test`, `npm run build` and `npm run smoke`. The tests check inference and geometry. The offline browser suite opens the highlighted unit at desktop and phone widths, checks the 4 → 8 → 4 intervention, starts a signal journey and switches to the generated network. To check the Canvas fallback, repeat with WebGL disabled.
