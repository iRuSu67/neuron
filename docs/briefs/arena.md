# Arena · Evolving walkers

Work autonomously in a cloud checkout of [iRuSu67/neuron](https://github.com/iRuSu67/neuron) on the existing `studio/arena` branch. Inspect its current tip before editing and preserve any work already there. Read AGENTS.md, the relevant repository guides and docs/CONTRACT.md. Implement and test the complete feature.

Build a playable neural evolution arena with articulated walkers. Make joint motion, foot contact, balance and falls convincing and easy to read. Make a generation of clumsy attempts evolve into visibly better movement. Control the walkers through real sensor inputs and neural outputs with deterministic fixed-step physics and seeded selection. Every result must come from the simulation.

Let people configure two independent populations, train them under comparable conditions and watch their champions compete head to head. Include a tournament over multiple held-out courses, with no training on those courses. Show individual results, an aggregate, ties and a reproducible replay. Give the race a clear visual focal point and simple controls for pause, speed, reset and inspecting the winner. Make the first payoff quick. Keep computation bounded on slower devices, stop work while inactive and respect reduced motion. Stay offline with existing dependencies.

## Integration

- Export a named `Arena({ active }: { active: boolean })` from `src/arena/Arena.tsx`. Scope styling under `.arena-page`. Integration owns the navigation and `#arena` route.
- Commit only `src/arena/**`, `tests/arena*.test.mjs` and optionally `docs/ARENA.md`. Use temporary local wiring to test the view, then restore the shared files. Leave dependencies, build settings, CI and other experiments untouched.
- Test determinism, bounded physics, fair comparison, independence and held-out evaluation. Run npm test, npm run build and offline browser checks at 390 and 1440 pixels. Inspect the result, improve the weakest interaction and retest.
- Push only to `studio/arena`, verify the remote tip, then return its SHA, a short demo sequence, test results and remaining limitations. Leave merges and deployment to integration. No video or archive is required.
