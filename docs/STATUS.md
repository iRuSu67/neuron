# NEURON · Release progress

Version 3.0 connects the [position map](POSITION.md), [signal comparison](XRAY.md) and [training experiment](RETRAIN.md). Move a 9 two pixels right, restore one hidden signal, then train two copies on the same 1,000 shapes. Test the copies on a separate 400 shapes and inspect fixes and regressions. Run `npm run evaluate` for the original 810 placements and `npm run retrain` for the paired training experiment. The intro, bundled weights and simulation rules are unchanged.

**Digits** tests individual switches against the ink on screen. **Why** links straight to the neuron it names. The trained **Atlas** shares the drawing and switches with Digits, and distinguishes an active route from a previous intervention. **Explore** resumes the current experiment in the same tab.

**Puzzles** measures each switch alone and together after a successful pair. In **Train**, choose either score to compare maps, or inspect a recorded pass on the loss curve. **Cars** replays the sensor rays, bars and steering command at the selected position. It keeps the chosen speed across generations. **Walkers** marks the cause and time of each fall, including in tournaments. Its history graph compares both teams at the selected generation. Each tournament course has its own skyline.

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

Watch a first-time human visitor on a physical phone. Check whether they find the signal view from Explore, distinguish changing one answer from changing the weights, and can identify an example that training made worse. Check the dense signal diagram and pass controls on a small screen.

## Known limits

- Use **Saved runs** to keep a timeline. Undo can recover the most recent reset. Reloading discards temporary checkpoints. Clearing site data removes saved runs and progress. Private browsing and file URLs can limit storage.
- The digit model learned from synthetic handwriting. Large, centered digits work best.
- The driving simulation uses point cars with no car-to-car impacts. Results on a circuit demonstrate adaptation to that track only.
- Large atlas mode uses generated weights. The fibers shown are a subset of the connections used for inference.
- The arena simulates planar motion with massless leg links. Tournament results measure performance on the five specified courses.
- Browser viewport tests do not establish physical phone or low-end GPU performance.
