# Model and display contract

The drawing uses twelve units on each axis. Pixel intensity at its center is the distance falloff clamp(1.15 − distance to the nearest stroke segment, 0, 1). Input is row-major. Empty ink clears the view and bypasses inference.

The model contains 5,338 little-endian float32 parameters. For each dense layer, output-major weights precede biases. Training exports transposed scikit-learn matrices. The Wasm buffer holds 202 contiguous float32 values.

| Span, end excluded | Contents |
| --- | --- |
| 0–144 | Input pixels |
| 144–176 | ReLU A |
| 176–192 | ReLU B |
| 192–202 | Softmax over logits after subtracting their maximum |

Call buffer() for the byte offset. Write 144 values then call predict(maskA, maskB). A set bit suppresses the corresponding unit after ReLU. IDs 0 through 31 map to mask A. IDs 32 through 47 map to mask B from its low bit. Copy outputs before calling again. One instance runs synchronously.

The inspector uses one-based unit numbers within each layer. The main strength reading divides by the strongest activation in that layer and returns zero for a silent layer. Advanced shows raw values. Brightness divides by the larger of 1 and the maximum in that layer. Edges are sampled for clarity. Traveling dots illustrate the forward direction. The graph does not claim causal attribution or depict elapsed computation time.

## First visit and navigation

The [quick demo](DISCOVERY.md) at `#intro` evaluates the same drawing and parameters with and without unit 08 in the second hidden layer. Its positive weight for 4 and negative weight for 8 explain the direction of the change. Restoring the signal shows the original result. The score comparison uses both predictions for the same two digits. The dot display renders the winning class.

The diagram groups input pixels by row and shows all 32 and 16 hidden units. The featured unit moves to the central switch. Filled areas represent activation divided by the maximum in that layer, with the denominator at least one. Curves sample connections for readability. Thickness, color, spacing and moving marks illustrate the path through the network. They do not measure weight, importance or inference time. **Inspect this drawing in 3D** sends the active drawing and switch state to Atlas using the same in-memory handoff as Digit lab.

## Follow the 9

The bare URL starts with the story on the first visit. Leaving it for a lab or the directory records a local preference for Explore on later visits. Within the same document, Back returns to the original landing screen and scroll position. Explicit `#story`, `#intro` and `#explore` links always win. **Replay intro** resets the prediction and intervention without discarding practice ink. Storage errors leave the experiments usable. The optional story build mode always opens the story at the bare URL.

The figure follows native scrolling. Keyboard controls advance between sections. Reduced motion switches the figure at chapter boundaries. **Move it now** and **Draw** jump to the question and the drawing pad. Horizontal gestures and completed taps operate the slider. A vertical swipe can scroll without committing an edit.

The split view compares the strokes of sample 9 with the 144 intensities actually passed to inference. Moving the divider only changes the illustration. Selecting a square shows its intensity rounded to two decimals. The two hidden layers display all 48 activations. Pick a dot or use the previous and next controls to inspect its original value. Inspection leaves the prediction and later intervention unchanged. Fill area scales with activation relative to the strongest response in that layer, with a floor of one on the denominator. Line opacity and motion illustrate the route. The guess and displayed score come from the active prediction. A high score can still be wrong.

The prediction test moves the raster zero, one or two columns right with all switches on. Advancing without a prediction still shows the two-column move. The slider uses the [signal comparison](XRAY.md) rule below to choose a single unit, then interpolates from its moved activation to its original activation. The other 15 final hidden values remain fixed. All ten scores are recomputed and two are shown for comparison. No update is applied to any learned weight.

The [cover experiment](STORY-DISCOVERY.md) starts with separate unmuted ink. Each cover zeros a square of input pixels on a copy. Valid covers hide some ink and leave at least ten nonzero cells. The search tests side lengths 1 through 11 in order and finishes every position of the first successful size. The minimum refers to side length under these rules. It says nothing about irregular masks or other types of change.

On leaving the story, a complete mark seeds an unopened Digits session. Existing lab work is preserved. **Inspect the original in Digits** explicitly replaces the strokes and preserves any switches in the lab. The cover never enters Digits or Atlas. Back restores the story without putting ink into a URL, local storage or any training run. The paired training link always starts from the built-in example.

## Training lab

A seeded generator produces 128 training and 256 independent validation examples of the same shape. Inputs occupy a square from −1 to 1 on each axis. One epoch is one full-batch update with binary cross-entropy from logits and Adam (β₁ = 0.9, β₂ = 0.999, ε = 10⁻⁸). The network takes x and y, has zero to three hidden layers of one to ten units each and a single sigmoid output. The validation set never contributes gradients. Its displayed accuracy uses the same threshold of 0.5 as training accuracy.

The [guided lab](PLAYGROUND.md) starts with Rings at zero updates. One pass is one epoch. Its four challenges use a fixed seed of 42. The overfitting example changes every fifth practice label starting at index 1. The loss plot previews any recorded pass with a tap, drag or arrow key. Returning restores the chosen pass and leaves future history intact. Only clean tasks can copy a run into Free lab because version 1 recipes reconstruct the original labels. The two score buttons select the baseline and current maps on the same set of points. Copy to Free lab opens a clean challenge at the displayed pass with independent history. Open Free lab resumes its own workspace. Copying over a run with history keeps one undo snapshot. The noisy task selects a checkpoint using validation loss. A separate test set would be needed for an independent estimate after that choice. The workbench starts at epoch zero unless a prior run is open. Frames store the weight vector, gradient at those weights, prior Adam moments, step, learning rate and metrics. The history limit is 600 updates. Selecting a frame leaves future frames intact until a new update branches from that frame. Checkpoints share immutable frames with the original run. Restoring a checkpoint restores its prefix and selected learning rate. Data and architecture changes create a different model and invalidate previous history.

In the guided map the background and white contour are sampled. Shapes and their predictions use exact point coordinates. White rings mark errors. The numbered pointer follows one example through training. Dashed XOR segments join pairs of actual examples. Practice and Fresh switch between the two data sets at the same pass.

In Free lab the decision map shows a signed logit, scaled by tanh(logit / 6). The 2D probe reports sigmoid probabilities. Selecting a hidden unit replaces the map with its activation scaled by tanh for display. The diagram shows actual weights by sign and magnitude. Its nodes show responses to the current probe. The 3D surface uses a sampled grid and projects it onto a canvas. Colored marks denote labeled training data.

In the 3D decision map, the light contour interpolates the zero crossings of the sampled grid. Tapping a projected point or using the up and down arrows selects an actual training example. The readout compares the label to the prediction for that example at the current epoch. Orbit buttons and left and right arrows rotate the camera. In 2D the arrow keys move the probe by 0.05.

Changing a dataset or architecture or resetting a run keeps one undo snapshot in memory. Undo restores the previous run, learning rate, checkpoint and selected unit. The day or night theme is a separate local preference.

## Digit microscope

The route `#digits` starts with the sample 7. `#digits/draw` opens a blank pad on a fresh visit and preserves existing custom ink in the tab. The two-neuron switch controls IDs 32 and 47. After a switch, the immediate comparison uses the preceding mask on that drawing. A different drawing resets the comparison to all on. The ten-score chart keeps the unmuted reference. The two displayed digits are the current winner and either the displaced winner or the current runner-up. The four comparison rows vary only those two units and keep every other switch fixed. The guide’s experiment uses the current ink or sample 7 if blank. It leaves other muted units alone. Fewer than ten nonzero pixels trigger a partial-mark warning without changing inference. Ranking uses unrounded scores and the lowest digit wins exact ties.

The **Why** view compares the two selected digits. Their raw difference is the output bias difference plus the sum over layer two of each activation times the difference between its two output weights. Changes use the same weight differences and the change in activation. Exact score ties use the model tie rule. For each occupied raster square, one independent Wasm pass zeros only that value with the current mask. Blue marks squares that increase the winner’s raw lead, orange the opposite. Effects may interact and are not additive. Covering the only remaining ink shows the blank state. The generated large model has no ink experiment.

Digits and the trained Atlas share one in-memory drawing, current mask and preceding mask. Selecting a new input in Atlas resets the mask. Clearing the Digits pad removes the previous drawing from Atlas. The intro demonstration and generated network keep their interventions separate. Explore can display the current ink during this visit. No drawing enters storage or a link.

For a complete mark, the suggested switch tests each active, unmuted hidden neuron individually on the current raster with the existing mask. It prefers a different winner, then the smallest remaining probability for the current winner. It offers no switch if none changes the guess or lowers its score. This tests individual interventions only. The optional pair comparison remains a separate experiment.

The Rust weight export reads the same parameters as inference. Unit input products use the preceding layer after masking, sorted by absolute magnitude. The displayed sum includes the selected bias, before ReLU and any mask on that unit. Browser arithmetic may differ from float32 inference in the final decimals.

## Position signal comparison

[Signal X-ray](XRAY.md) opens from the two visible position readings. Without centering, A is original and B is moved. With centering, A is moved and B is the centered remainder. The two Wasm calls use these exact raster arrays and the same current disabled IDs, or no disabled IDs for a built-in case. Copies of the returned layers and masks stay frozen for this view. Blank input stops the comparison. The label never determines which class wins.

Fix p to B’s winner and q to A’s winner, using B’s runner-up instead when the winners agree. For layer-two output h, the raw lead is `bias[p] − bias[q] + Σ h[j] × (W[p,j] − W[q,j])`. Signal j changes the lead by `(B[j] − A[j]) × (W[p,j] − W[q,j])`. Start with the largest positive change among enabled signals. If none exists, use the largest absolute change. Break equal changes by absolute contribution in B, then lower index. An entirely masked layer has no editable candidate.

Viewing a reading changes the diagram. Editing replaces one unmasked, post-ReLU value in a copy of B with its value in A, zero or a nonnegative control value. The other 15 values stay fixed. Recalculate all ten dot products plus biases in JavaScript, subtract their maximum before softmax and resolve exact ties by lowest digit. A third class can win. Undo, matching B exactly or selecting a different signal returns B’s measured Wasm scores. Closing discards the experiment. The shift, switches, model and drawing remain untouched.

Ring and disc areas encode A and B on one fixed scale per layer. A diamond marks the edited dial position. Score bars share a zero-to-one scale with both measured endpoints marked. The highlighted inputs sample up to three largest absolute changes to the selected weighted sum and the largest changed pixel product for each. Their displayed sums use all inputs and the bias before ReLU and masking. Fine fibers are sampled, motion shows direction and the thick exit follows the winning score. These paths illustrate contributions. Only an intervention tests the effect of a replacement.

## Digit position test

The route `#digits/shift` opens the sample 9. For each built-in digit, all units are active. The 9 × 9 map includes each horizontal and vertical integer offset from −4 through 4. Right and down are positive. With the center as origin, the first view prefers the nearest nonblank change of winner that preserves all ink, then the nearest nonblank change with clipping, then the origin. Squared Euclidean distance and row-major tie order make the selection repeatable.

Translation operates on the 12 × 12 raster, padding with zeros and discarding out-of-bounds pixels. Retained ink is the remaining intensity sum divided by the initial sum. Auto-centering translates the nonzero bounding box of the visible ink with the extra blank pixel on the right or bottom for odd margins. Both predictions use the same weights and mask. A fully clipped mark has no prediction. The map shows the winning digit for each placement. Brightness in the two ink views lifts faint nonzero pixels for legibility.

`#digits/shift/current` reads the tab's current ink and disabled neurons without editing them. If absent, the test explains the fallback to sample 9. Unlabelled ink measures agreement with its original guess. A shareable built-in example uses `#digits/shift/{digit}/{dx}/{dy}` with an optional `/centered` suffix. The ten-template [paired evaluation](POSITION.md) and its CSV exclude visitor input and masks. Each placement contributes once, partitioned by unmoved, moved intact or clipped.

## Evolution circuit

After a full lap, **Test** creates a fresh single-car race on another track, copies the driver ID and all 42 genes, then runs the existing tick loop to termination. The scrubber uses the recorded trail. Neither track gains a result or a new generation. Starting or resuming the other track is a separate action.

Playback starts at half speed and retains the visitor’s selection across heats and tracks. The sensor angles and replay times use the simulation’s ray directions and tick rate. Best-path review aligns each three-tick position sample with the five ranges, ray origin, heading and steering command that produced that move. At time zero the display reserves the five empty sensor slots until the first sample. Selecting a generation by bar or slider changes only the history readout. At and beyond the stop tick the readings hold at the car’s actual last scan, including an exit between samples. Playback speed does not change the simulation.

Each of 24 cars observes five forward range fractions (maximum 150 world units). Its 42 genes encode a 5 → 5 → 2 network with tanh units. Outputs drive steering and throttle. Each simulation tick integrates speed, heading and position, then measures progress relative to the closest centerline segment. A car stops at the track edge, after prolonged lack of progress, a large reverse movement, a completed lap or 1,260 ticks. A heat ends when all cars stop or the tick limit is reached.

Fitness is the furthest forward lap fraction or 1 plus the fraction of unused ticks for finishers. Two elites survive unchanged. Each other car copies one of the best four and independently mutates each gene with probability 0.28. Mutation scales vary by offspring and by the chosen variation. Copies multiplies them by zero, Fine by 0.3, Mixed by 1 and Bold by 2.8. A jump of more than 18 road units in one tick disqualifies a shortcut. Speed controls only how many ticks run per display update. Seeds are 4 for Harbor and 107 for the other tracks. Each track keeps its population when switching away. Reset affects only that track and supports one undo. **Next result** uses the selected variation and computes the whole next heat immediately.

The ring follows the live front car, then the best run at the end. A retired car can still hold the distance record. Dashes show the first heat winner’s path. Review uses the same clock for both paths, sampling every third tick plus the terminal pose. A stopped car holds its final position. The simulation stores no personal data.

## Gradient microscope and epoch comparison

The connection picker includes each unit's incoming weights followed by its bias. For parameter j, each dot shows the derivative of one training example's loss with respect to j divided by 128. Their sum is the full-batch gradient. The initial selection favors the largest absolute derivative among the chosen neuron's inputs, or the full model when inspecting the output.

The numerical check perturbs a copy of the parameter by ±0.00001 and divides the change in mean loss by 0.00002. A perturbation crossing a ReLU corner can produce a different slope. The optimizer preview uses the current moments and selected learning rate. Applying the step takes the normal training path and branches at the cursor.

Comparison overlays two separately rendered logit surfaces with the same camera, coordinates and scale. The divider reveals pixels from either frame. Counts compare the left frame to the right on the same validation examples. A point moving from wrong to right increases the first count, and the reverse increases the second. Neither frame selector changes the training cursor.

## Saved runs and links

A version 1 recipe carries the seed, dataset, hidden widths, activation, initial learning rate, cursor, next learning rate and a schedule of completed steps. Each digit of the schedule indexes [0.001, 0.01, 0.03, 0.1, 0.2]. Loading reconstructs the entire history before seeking the cursor. This preserves the optimizer state and the future of a rewound run. The temporary checkpoint, probe position and camera stay out of the recipe. Floating-point rounding can vary between JavaScript engines.

The device shelf holds at most 20 recipes in local storage. JSON file import accepts up to 16 KiB and validates each setting and the 600-step limit before reconstruction. A share link encodes the same recipe with a generic name in a URL fragment. The recipient reconstructs the timeline locally. Anyone with the link can read its settings. No drawing, other run or Academy result is included.

## Puzzles

Five independent challenges evaluate the numerical response of a ReLU, validation accuracy after 100 XOR updates, loss after a weight perturbation, a two-unit intervention on the bundled Wasm classifier, and validation loss across seven checkpoints. The last challenge flips every fifth training label starting at index 1 and keeps the validation data clean. The horizontal axis measures elapsed training passes. Picking the nearest dot or stepping between saved checkpoints selects the same run. The XOR task asks for the fewest extra neurons among 0, 1, 4 and 8 that sort at least 95% correctly. Smaller choices are evaluated with the same seed and update count. The map draws all 256 validation examples used for the score. The decision boundary samples an 80 × 80 grid. A solved signal puzzle measures the selected pair on the same sample 7 with neither off, each off alone, and both off. It reports each winner and its score for the target digit. Resetting a puzzle clears its current attempt. Resetting saved progress requires confirmation. Only the completed challenge indices are stored. Exercises do not mutate the open training run or digit drawing.

## Neural atlas

The [atlas](BRAIN.md) runs a separate instance of the digit engine. Interventions affect only the open experiment. Follow signal starts paused and traces positive contributions that survive the current mask. Its final calculation remains available. The default trained layout uses the 12 × 12 raster, two rings of neurons and one output per digit. Switching the shape retains the same weights and switches. The camera tour is separate. Signal math pauses playback. The conclusion distinguishes the active path from the layer-two signal whose change most favored the new winner against the preceding winner. Pulses illustrate signal direction. The brain shape is a spatial layout of a classifier. Large mode computes with all 4,509,696 generated weights and draws a subset of fibers. Switching between WebGL 2 and Canvas changes rendering detail only.

## Walker arena

The [arena](ARENA.md) evolves two seeded populations of 24 recurrent controllers. A fresh session starts with random controls in generation one. Team setup edits remain drafts until applied. An explicit budget can fast-forward training. **Watch next round** and **Skip next round** evaluate the same next generation with and without playback.

The first fall records the physics tick, cause and contact position. The replay marker and tournament report use this event. The score graph reads the same retained generation records for both teams. The floor notch follows the torso. Score counts supported travel after slip, subject to step and fall rules. Team best refers to a completed generation. Wide view aligns lanes by default. The last course winner and the five-course winner can differ.

Race and Tournament unlock after the first generation completes. Only the training course contributes to selection. The race and tournament evaluate copies of the champions on separate courses. Both teams encounter identical terrain. The five landscapes are cached visual layers selected by the current tournament course. Artwork uses its own random stream and never enters scoring or selection. Ranking uses summed integer centimetres, with ties preserved. Leaving the arena pauses the session and returning retains its results until reload or reset.

## Train a copy

[Moving digits](RETRAIN.md) starts at `#digits/retrain` or a validated built-in position suffix. The default is `9/2/0`. A trailing `/centered` preserves the return view. The probe, original network and two copies all use the raw moved raster with every unit on. A probe never enters training or scoring. Personal ink and masks have no retraining link.

Each private copy starts with all 5,338 exported parameters. Freeze 144 → 32 and update 32 → 16 → 10, including both biases, with multiclass cross-entropy and Adam. The two arms differ only in practice placement. Version 1 fixes seed 42, the same 1,000 practice shapes and the same 24 passes of 25 batches at rate 0.003. A ribbon cell is one actual guess at initialization or after a complete pass. Color and text indicate correctness. The 200 development moves track progress. Only the final pass can score the 400 reserved synthetic shapes in place and shifted. A fix or regression always compares shifted practice with usual practice on the same mark. The original is reported separately. An intact move preserves the full intensity sum. A blank mark is excluded and counted.

A built-in case can enter training from the map or after a signal edit. Both paths discard temporary activation edits. The map saves the selected offsets and centering flag in its history entry on exit to training. The active evaluation filter stays in browser history state on Back. Drawings and masks are excluded. While centering is on, dragging either image moves the raw input and updates its centered counterpart.

One tab retains one case, with at most 25 weight and optimizer checkpoints. The comparison table retains one set of final counts per tested practice radius for that case. Changing cases or reloading clears the table. Changing labs or hiding the page pauses work. Reset reconstructs the recipe at pass zero. Replay reads recorded passes. A recipe rerun rebuilds both arms and reuses the same test. The JSON export includes test outcomes and split identifiers. Only the bounded recipe is accepted as input. Nothing here modifies the Wasm model, the 810 placement study, the drawing, the shape trainer or persistent storage.
