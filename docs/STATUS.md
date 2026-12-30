# NEURON · Release progress

Version 2.4 keeps the [one-neuron opening](https://irusu67.github.io/neuron/#intro) and adds an experiment based on [your handwriting](https://irusu67.github.io/neuron/#digits/draw). **Digits** tests individual switches against the ink on screen. **Why** links straight to the neuron it names. The trained **Atlas** shares the drawing and switches with Digits, and distinguishes an active route from a previous intervention. **Explore** resumes the current experiment in the same tab.

**Puzzles** gives feedback on the current attempt and grades on request. In **Train**, the loss curve lets you inspect a pass and return to your checkpoint. **Cars** keeps the chosen playback speed across generations and keeps the course visible beside the records on desktop. **Walkers** marks the cause and time of each fall, including in tournaments. Its history graph compares both teams at the selected generation. Each tournament course has its own skyline.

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
