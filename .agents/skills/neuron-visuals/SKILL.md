---
name: neuron-visuals
description: Use when modifying the drawing pad, network visualization, animation, neuron inspector or responsive controls in NEURON.
---

Start with the interaction that proves the change. Trace it from user input to a Signal field in docs/CONTRACT.md.

- Keep class labels and neuron IDs stable. Encode activations within a layer and keep the output highlight tied to the winning score. Describe omitted connections and illustrative motion in the field guide.
- Keep the static connections separate from moving signals. Stop animation for reduced motion, dispose observers on unmount and keep the drawing pad responsive.
- Verify input at 390 and 1440 pixels wide. Inspect test-results after npm run build and npm run smoke. Check legibility at both sizes, keyboard controls, touch drawing, rotation and guide dismissal.
- Check blank, partial, confident and muted states. Expose neuron selection without precise canvas clicks. A learner must be able to reverse every intervention.
