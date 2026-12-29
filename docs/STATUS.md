# NEURON · Halfway milestone

This is a scope checklist for the seven planned areas. Each area has two goals of equal weight for tracking. Seven of fourteen work in this build. The count measures delivered features. It does not estimate remaining engineering hours.

| Area | First goal | Second goal |
| --- | --- | --- |
| Brain | Done — Follow active units and rotate the digit model | Planned — Fly through large networks with level-of-detail rendering |
| Laboratory | Done — Edit layers and train on four datasets | Done — Explore decision regions, validation and individual features in 2D and 3D |
| Playground | Done — Evolve neural drivers on three tracks | Planned — Evolve articulated walkers |
| Arena | Planned — Race independently configured models head to head | Planned — Compare tournament results across unseen tasks |
| Microscope | Done — Inspect weights and disable units during inference | Planned — Trace individual gradients through a training step |
| Timeline | Done — Scrub, replay, save a checkpoint and branch a training run | Planned — Persist, export and reopen runs |
| Academy | Done — Reproduce guided experiments on all three screens | Planned — Interactive lessons with graded challenges and saved progress |

## What to try next

Build a gradient inspector using the current full-batch gradient. For a selected weight show the contribution of each point, its aggregate derivative and the exact Adam update. Confirm the displayed derivative by a numerical perturbation. Keep the existing replay deterministic.

## Known limitations

- Training runs and the single checkpoint live in memory. Reloading starts over.
- The digit model learned from synthetic handwriting. Large, centered digits work best.
- The driving simulation uses point cars with no car-to-car impacts. Results on a circuit demonstrate adaptation to that track only.
- Browser viewport tests do not establish physical phone or low-end GPU performance.
