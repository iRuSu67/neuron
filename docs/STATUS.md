# NEURON · Release progress

Version 2.3 opens on a [one-neuron experiment](https://irusu67.github.io/neuron/#intro). The diagram connects the original drawing to the prediction. **How it works** compares the scores before and after the switch and can send the current example to Atlas. Returning visitors can [choose a lab](https://irusu67.github.io/neuron/#explore) or replay the opening. Direct links and saved training recipes still open their destinations.

**Digits** and **Atlas** compare consecutive switch states. The **Why** view tests individual ink squares with the local classifier. The default Atlas shows the drawing and ten outputs in the same projection. The previous brain shape is optional. **Copy to lab** brings the current clean challenge into the network editor. **Cars** can run one winning driver on a second road without changing the two populations. **Walkers** identifies the individual and the generation winner separately with a direct replay.

All six experiments guide a first attempt and a comparison. [Handwriting, Atlas and Academy](UX-UNDERSTAND.md) link the same ink to a result, an active signal path and five puzzles. [Training, driving and walking](UX-EXPERIMENTS.md) show individual mistakes, inherited changes and the difference between motion and earned distance. The release runs both sets of browser checks in addition to the shared journeys.

The [discovery notes](DISCOVERY.md) cover first visits, drawing and the signal journey. The [playground notes](PLAYGROUND.md) explain the challenges, comparisons and scoring. These experiences cover the 14 original goals.

| Area | First goal | Second goal |
| --- | --- | --- |
| Brain | Inspect active units in the rotating digit model | [Fly through the atlas](BRAIN.md) with adaptive detail and an optional large network |
| Laboratory | Edit layers and train on four datasets | Probe individual features and compare validation results in 2D and 3D |
| Playground | Evolve neural drivers on three tracks | [Train two populations of articulated walkers](ARENA.md) |
| Arena | Race independently configured models head to head | Compare tournament results across five held-out courses |
| Microscope | Inspect weights and disable units during inference | Trace individual gradients and apply the predicted optimizer update |
| Timeline | Scrub, replay, checkpoint and branch a training run | Save, export, share, reopen and compare epochs |
| Academy | Reproduce experiments with field guides | Complete five graded experiments with device-local progress |

## Next check

Give a first-time visitor the URL on a physical phone. Ask what the site is for, what they expect the switch to do and how they would check why the model chose a digit. Then ask them to take one winning driver to a new track. Record where they hesitate before offering any help. Include a device using the Canvas fallback.

## Known limits

- Use **Saved runs** to keep a timeline. Undo can recover the most recent reset. Reloading discards temporary checkpoints. Clearing site data removes saved runs and progress. Private browsing and file URLs can limit storage.
- The digit model learned from synthetic handwriting. Large, centered digits work best.
- The driving simulation uses point cars with no car-to-car impacts. Results on a circuit demonstrate adaptation to that track only.
- Large atlas mode uses generated weights. The fibers shown are a subset of the connections used for inference.
- The arena simulates planar motion with massless leg links. Tournament results measure performance on the five specified courses.
- Browser viewport tests do not establish physical phone or low-end GPU performance.
