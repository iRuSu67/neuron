# Discovery

## Entry and integration

On the first visit, the bare URL opens [Follow the 9](STORY-OPENING.md). The divider reveals the 12 × 12 input. **Move it now** goes straight to the two-square prediction and **Draw** goes to the [cover experiment](STORY-DISCOVERY.md). The header leads to six experiments. Browser Back restores the story and current cover in the same tab. **Replay intro** restarts the explanation with the digit on the practice pad preserved.

Opening a lab or Explore from the story sets `neuron.discovery.2` to `seen` if storage is available. The next bare visit opens Explore. The old preference is ignored so returning users can try the new story once. `#story`, `#intro` and `#explore` are always accessible, including without storage.

**Quick demo** in Explore opens `#intro`. The central switch and the main button trigger the same intervention on a 4. **How it works** shows the input grid and the leading scores. After the switch, the comparison holds the digits fixed to show their scores with and without the neuron. **Inspect this drawing in 3D** sends the current ink and mask to Atlas.

Direct links bypass onboarding. The drawing shortcut `#digits/draw` starts with an empty pad unless the visitor has a drawing in progress. The other destinations are `#digits`, `#brain`, `#academy`, `#training`, `#circuit` and `#arena`. The `#training/run/…` branch of the router takes priority over onboarding. Training retains its own parser, timeline, storage keys and sharing format. Training, Digit Lab, Circuit and Arena mount on their first visit and keep their state when hidden. The common navigation links back to Explore. The index groups six illustrated activities by how AI makes decisions and how AI learns. The same actions are available with a keyboard, mouse or touch. The header opens a guide in every activity. The guide explains the goal, what to watch and how to change the result. Advanced controls remain available directly.

The shell imports the discovery styles last. Opening, index, digit and study rules use local classes. Atlas changes are scoped to `.brain-page`. No runtime asset, API, network request or new package is required. The optional GitHub link opens an external site only on request.

## What is calculated

- The quick demo feeds the bundled strokes for 4 to the existing Wasm classifier. The switch controls Hidden 2 neuron 08, zero-based mask ID 39. Its outgoing weight for 4 is positive and for 8 is negative. Muting it zeros its output, runs inference again and changes the winner from 4 to 8. Restoring it brings back 4. The drawing never changes. The two weight signs and both predictions are regression-tested.
- The quick demo is a diagram of the real classifier. It groups input by row and places the two hidden layers in arcs. The featured neuron is drawn separately in the center. Moving marks illustrate direction along a selection of connections. Reduced motion starts them paused. The illustrated menu uses a static Atlas projection and the Arena character at rest. Neither starts a simulation.
- Digit Lab reads a 12 × 12 raster. Its two-neuron switch changes mask IDs 32 and 47. The sample 7 becomes a 3. A different drawing may keep its winner. **Compare 01 & 16** shows the four possible switch combinations on the same ink. The guide’s experiment keeps a custom drawing and falls back to 7 only when the pad is blank. The display compares the active output with an unmuted inference on the **same** ink. Selecting a score bar gives the actual comparison for that digit. The original top score can be high even on a wrong answer. The model learned from synthetic handwriting.
- **Digits** and the trained **Atlas** share the current drawing and switch history in memory. **Trace this drawing in Atlas** opens the same experiment. Restoring a neuron in Atlas updates the result on the pad. The intro demonstration and generated network stay separate. Ink is never included in a link or saved to storage.
- Atlas follows one path by tracing the strongest positive input times weight back from the winner. The signal journey starts paused and shows that path in the forward direction. The intro and Digits handoffs are labeled separately. Other paths also contribute. The highlighted square locates the input pixel. Muted signals contribute nothing, so the trace follows surviving evidence. **Signal math** pauses the journey to show the product. The tour introduces the layers. Both support play, pause, manual steps, seek, a distinct conclusion and replay. The inspector keeps connection math under Advanced. Large mode continues to label its generated weights and evaluates the full network.
- Puzzles retains the existing five lesson indices and `neuron.academy.1`. The dial and slider control the same ReLU response, the corner map plots all 256 XOR validation examples, the loss chart evaluates 81 weight changes, the digit activity calls the bundled classifier, and the final plot shows seven validation checkpoints. Each point sits at its actual pass on a linear axis. The stepper moves between consecutive saved checkpoints. None of the puzzles changes a saved training run.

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

## Earlier blind evaluation of version 2.0

Four separate reviewer agents used real offline Chromium sessions. This was an agent evaluation. No human participant study was conducted. Reviewers received a goal to discover the purpose, change a prediction and explain what happened, with no instructions on using the interface.

1. The original desktop build led to a trained spiral. The reviewer found the point probe by trial and error and missed the rewind hint below the fold. The new opening replaces that first task with a single visible intervention.
2. A fresh phone reviewer found the switch, explained the 4 → 8 change and tested their own digit. They tried tapping a different light and had trouble distinguishing nearby muted units. The opening now explains the marked light and links to free inspection. Digit Lab separates the two units and puts the selection hint before the diagram.
3. A fresh desktop reviewer correctly explained why the prediction flipped, then saw a different drawing after opening Atlas. They also missed a moving answer button and initially overlooked the signal diagram. The updated flow transfers the active drawing and masks, places feedback below the button and offers a visible shortcut to the signal path.
4. A fresh touch tablet reviewer confirmed the 7 → 3 transfer with both masks, followed the signal and completed the camera tour with reduced motion. They found low contrast and occlusion in the math display and an unclear final step. The equation now replaces the explanation in the same space, the camera leaves room for it, and the journey counts its conclusion with an explicit Finish action.

## First visit to the combined story

Three independent browser sessions at 360 × 740, 390 × 844 and 1366 × 768 started without instructions. All tried to move the 9 before reaching the prediction, and all tried to interact with the sample strip or the diagram. The first screen now offers **Move it now** and **Draw**. The strip is gone. A tap on a neuron reads the activation, and arrows provide a second way to pick it.

One touch session changed the signal by scrolling over the graph. One session lost the drawing by going through Explore. The [landing test](../tests/landing-browser.mjs) exercises both paths including a bare file URL and disabled storage.

Separate first visits to Cars, Train and Puzzles exposed a replay that could only be scrubbed, an instruction for the wrong XOR model and a chart with a misleading time scale. Those sessions used browser agents. They give no estimate of success rates among human learners.

## Reproduction

Use Node 24, run `npm ci`, `npm test`, `npm run build` and `npm run smoke`. The browser scripts accept `CHROMIUM_PATH`. They open the generated single-file HTML offline. The discovery suite also disables WebGL, denies storage in one context, sends touch strokes and a pinch gesture, tests keyboard journeys and resizing, checks the shared drawing and verifies the equation fits without increasing the panel height. The viewport suite checks the primary action in the intro and each of the six experiments at 14 sizes. It checks hit testing and bounds before clicking so automatic scrolling cannot hide an obstructed control. The first-visit checks also compare the visible scores at 320 × 640, verify that the switch transfers to Atlas and exercise the guide on all six routes. Temporary screenshots stay outside version control.

Next evaluation goal is to observe first-time human visitors on physical touch and low-power hardware. Ask them to explain a drawing whose winning digit stays the same after muting the pair.
