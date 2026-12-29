# Brain · Network explorer

Work autonomously in a cloud checkout of [iRuSu67/neuron](https://github.com/iRuSu67/neuron) on the existing `studio/brain` branch. Inspect its current tip before editing and preserve any work already there. Read AGENTS.md, the relevant repository guides and docs/CONTRACT.md. Implement and test the complete feature.

Build a visually striking, interactive 3D flight through a neural network. Start with a beautiful, readable composition. Let someone follow an input through connected layers, move the camera, focus on a neuron, inspect its contribution and change a real prediction. Show the actual digit model's weights, activations and inference. Clearly distinguish any illustrative motion or separate synthetic large network. Keep the experience legible on a phone and on an older integrated GPU.

Use level of detail, bounded work per frame and a low-power path. Include a usable fallback if WebGL is unavailable. Handle touch, keyboard, reduced motion, resize and returning to the view. Stop rendering while inactive and release resources on unmount. Stay offline with existing dependencies. Match the lab's typography and controls.

## Integration

- Export a named `Brain({ active }: { active: boolean })` from `src/brain/Brain.tsx`. Scope styling under `.brain-page`. Integration owns the navigation and `#brain` route.
- Commit only `src/brain/**`, `tests/brain*.test.mjs` and optionally `docs/BRAIN.md`. Use temporary local wiring to test the view, then restore the shared files. Leave dependencies, build settings, CI and the other experiments untouched.
- Add meaningful model or rendering tests. Run npm test, npm run build and offline browser checks at 390 and 1440 pixels. Inspect the result, improve the weakest interaction and retest. Report measured limits accurately.
- Push only to `studio/brain`, verify the remote tip, then return its SHA, a short demo sequence, test results and remaining limitations. Leave merges and deployment to integration. No video or archive is required.
