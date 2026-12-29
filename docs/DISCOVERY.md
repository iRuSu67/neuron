# Discovery

## Entry and integration

The bare URL opens a three-beat experiment on the first visit. The first screen contains a real prediction and one reversible action. The introduction is the only active experiment on this screen. The orange ring and the main button trigger the same intervention. Finishing the intervention or explicitly skipping writes `seen` to `neuron.discovery.1`. On a later bare visit the index opens immediately. `#intro` always replays the introduction and `#explore` always shows the six experiments. Blocking browser storage does not block either route.

Direct links bypass onboarding. The drawing shortcut `#digits/draw` starts with an empty pad unless the visitor has a drawing in progress. The other destinations are `#digits`, `#brain`, `#academy`, `#training`, `#circuit` and `#arena`. The `#training/run/…` branch of the router takes priority over onboarding. Training retains its own parser, timeline, storage keys and sharing format. Training, Digit Lab, Circuit and Arena mount on their first visit and keep their state when hidden. The common navigation links back to Explore. The hub presents each destination as something to try. Hover or keyboard focus changes the large illustration, while small and touch screens show the six illustrations inline.

The shell imports the discovery styles last. Opening, index, digit and study rules use local classes. Atlas changes are scoped to `.brain-page`. No runtime asset, API, network request or new package is required. The optional GitHub link opens an external site only on request.

## What is calculated

- The opening feeds the bundled strokes for 4 to the existing Wasm classifier. The marker is projected from Hidden 2 neuron 08, zero-based mask ID 39. Its outgoing weight for 4 is positive and for 8 is negative. Muting it zeros its output, runs inference again and changes the winner from 4 to 8. Restoring it brings back 4. The drawing never changes. The two weight signs and both predictions are regression-tested.
- The illustration uses the Atlas layout and its Canvas projection. The base and moving layers are separate. Only a sample of fibers is drawn. Moving highlights illustrate direction and the brain shape is a spatial arrangement of a classifier. Scores come from all the trained weights. The portrait stops animating when offscreen or hidden. Reduced motion starts the lights and camera paused.
- Digit Lab reads a 12 × 12 raster. Its two-neuron switch changes mask IDs 32 and 47. The sample 7 becomes a 3. A different drawing may keep its winner. The display compares the active output with an unmuted inference on the **same** ink. Selecting a score bar gives the actual comparison for that digit. The original top score can be high even on a wrong answer. The model learned from synthetic handwriting.
- **Trace this drawing in Atlas** passes a tab-local snapshot through the optional `entry` prop on `Brain`. It loads the trained network, ink and mask once per transfer. The ordinary `active` prop still works alone. The experiments subsequently change independently. Ink is never included in a link or saved to storage.
- Atlas follows one path by tracing the strongest positive input times weight back from the winner. The signal journey shows that path in the forward direction. Other paths also contribute. The tour introduces the layers. Both support play, pause, manual steps, seek, a distinct conclusion and replay. The inspector keeps connection math under Advanced. Large mode continues to label its generated weights and evaluates the full network.
- Academy retains the existing five lesson indices and `neuron.academy.1`. The dial uses the ReLU response, the corner map evaluates fresh XOR runs, the loss chart evaluates 81 weight changes, the digit activity calls the bundled classifier, and the final plot shows seven validation checkpoints. The points are equally spaced by checkpoint. The underlying epoch counts are labeled. None of the puzzles changes a saved training run.

## Design research

| Example | Decision in NEURON |
| --- | --- |
| [3Blue1Brown on neural networks](https://www.3blue1brown.com/lessons/neural-networks/) and [Teachable Machine](https://blog.google/innovation-and-ai/products/teachable-machine/) | Start with familiar handwriting. Show what the machine guessed before explaining the mechanism. Make the next trial possible with the visitor’s own ink. |
| [Bartosz Ciechanowski’s Bicycle](https://ciechanow.ski/bicycle/) and [Brilliant](https://brilliant.org/) | Put one control beside its consequence. In Academy, show a concrete goal and respond to the actual attempt with a direction to try. |
| [Explorable Explanations](https://explorabl.es/) and [Parable of the Polygons](https://ncase.me/polygons/) | Let the visitor make one small, surprising change. Keep the original input available for a fair comparison. |
| [Distill on t-SNE](https://distill.pub/2016/misread-tsne/) | Separate claims about a calculation from the display used to explore it. Give people control over pace and label illustrative motion. |
| [The Pudding’s cookie experiment](https://pudding.cool/2018/05/cookies/) and [NN/g on AI prototyping](https://www.nngroup.com/articles/ai-prototyping/) | Use the subject itself as the visual language. Handwriting, the actual brain, dial, trajectories and decision boundaries carry information. Each destination gets its own illustration in a shared index. |
| [Cambridge Handbook on managing essential processing](https://www.cambridge.org/core/books/abs/cambridge-handbook-of-multimedia-learning/principles-for-managing-essential-processing-in-multimedia-learning-segmenting-pretraining-and-modality-principles/DD24C2F48B9B1277CE59F78276110258) and [NN/g on progressive disclosure](https://www.nngroup.com/articles/progressive-disclosure/) | Give visitors control of each step. Put calculations behind optional explanations, keep the prediction visible, and make advanced controls reachable without completing a lesson. |
| [W3C on dragging](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html) and [pausing motion](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html) | Offer sample buttons, camera and unit buttons, keyboard input and manual journey stops. Start paused under reduced motion and include an explicit play control. |

## Blind evaluation

Four separate reviewer agents used real offline Chromium sessions. This was an agent evaluation. No human participant study was conducted. Reviewers received a goal to discover the purpose, change a prediction and explain what happened, with no instructions on using the interface.

1. The original desktop build led to a trained spiral. The reviewer found the point probe by trial and error and missed the rewind hint below the fold. The new opening replaces that first task with a single visible intervention.
2. A fresh phone reviewer found the switch, explained the 4 → 8 change and tested their own digit. They tried tapping a different light and had trouble distinguishing nearby muted units. The opening now explains the marked light and links to free inspection. Digit Lab separates the two units and puts the selection hint before the diagram.
3. A fresh desktop reviewer correctly explained why the prediction flipped, then saw a different drawing after opening Atlas. They also missed a moving answer button and initially overlooked the signal diagram. The updated flow transfers the active drawing and masks, places feedback below the button and offers a visible shortcut to the signal path.
4. A fresh touch tablet reviewer confirmed the 7 → 3 transfer with both masks, followed the signal and completed the camera tour with reduced motion. They found low contrast and occlusion in the math display and an unclear final step. The equation now replaces the explanation in the same space, the camera leaves room for it, and the journey counts its conclusion with an explicit Finish action.

## Reproduction

Use Node 24, run `npm ci`, `npm test`, `npm run build` and `npm run smoke`. The four browser scripts accept `CHROMIUM_PATH`. They open the generated single-file HTML offline. The discovery suite also disables WebGL, denies storage in one context, sends touch strokes and a pinch gesture, tests keyboard journeys and resizing, checks the cross-lab snapshot and verifies the equation fits without increasing the panel height. The viewport suite checks the primary action in the intro and each of the six experiments at 14 sizes. It checks hit testing and bounds before clicking so automatic scrolling cannot hide an obstructed control. Temporary screenshots stay outside version control.

Next evaluation goal is to observe first-time human visitors on physical touch and low-power hardware. Ask them to explain a drawing whose winning digit stays the same after muting the pair.
