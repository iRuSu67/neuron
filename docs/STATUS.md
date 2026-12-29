# Experiment 01 · Digit recognition

The first release contains a pretrained synthetic digit model, live browser inference, a rotating network view and reversible neuron interventions. It does not yet train in the browser. No user data is stored.

## Next experiment

Show learning in real time on a tiny two-dimensional classification task. Start with a seeded XOR dataset, plot a live decision boundary, expose a single train step, and let the visitor restore a checkpoint. Verify gradients with finite differences and compare resumed versus uninterrupted runs before adding more datasets.

## Known limitations

Synthetic handwriting varies less than real handwriting. Large centered digits work best. Mobile layout checks cover browser viewports. Physical phone and low-end GPU performance still need measurement.
