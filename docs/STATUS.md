# NEURON · Release progress

Ten of the fourteen goals below are implemented. Each goal counts once. This is a feature checklist, with no estimate of hours remaining.

| Area | First goal | Second goal |
| --- | --- | --- |
| Brain | Done — Follow active units and rotate the digit model | Planned — Fly through large networks with level-of-detail rendering |
| Laboratory | Done — Edit layers and train on four datasets | Done — Explore decision regions, validation and individual features in 2D and 3D |
| Playground | Done — Evolve neural drivers on three tracks | Planned — Evolve articulated walkers |
| Arena | Planned — Race independently configured models head to head | Planned — Compare tournament results across unseen tasks |
| Microscope | Done — Inspect weights and disable units during inference | Done — Trace individual gradients and apply the predicted optimizer update |
| Timeline | Done — Scrub, replay, checkpoint and branch a training run | Done — Persist, export, share, reopen and compare epochs |
| Academy | Done — Reproduce experiments with field guides | Done — Complete five graded experiments with device-local progress |

## Next milestone

Integrate the network explorer and the walker arena. Check that leaving either view stops animation and simulation. Run the offline browser suite at both phone and desktop widths, including with hardware acceleration unavailable.

## Known limits

- Use **Saved runs** to keep a timeline. The temporary checkpoint disappears on reset or reload. Clearing site data removes saved runs and progress. Private browsing and file URLs can limit storage.
- The digit model learned from synthetic handwriting. Large, centered digits work best.
- The driving simulation uses point cars with no car-to-car impacts. Results on a circuit demonstrate adaptation to that track only.
- Browser viewport tests do not establish physical phone or low-end GPU performance.
