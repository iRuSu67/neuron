---
name: neuron-model
description: Use for changes to NEURON preprocessing, training data, model parameters, Rust inference, neuron masks or reference tests.
---

Read docs/CONTRACT.md before changing the layout. Trace a training example through rasterization, both ReLU layers and the output probabilities. Fork a fresh Wasm instance for parallel predictions.

1. Make a failing fixture for the behavior. For new data, record origin, rights, preprocessing, split and seed.
2. Generate expected values independently from the Wasm implementation. Keep at least one ambiguous example. Compare logits or activations if the probabilities saturate.
3. If retraining, regenerate model.bin and reference.json together. Rebuild the module with npm run engine. Never update fixtures only to silence a failing check.
4. Run npm test, then exercise the new path via npm run build and npm run smoke. Test blank input, top class, finite normalized scores, each mask boundary and exact recovery on restore.
5. Describe any accuracy result with the data distribution and sample count. Separate synthetic examples from human writing.
