---
name: neuron-release
description: Use to integrate NEURON changes, verify the standalone build, maintain the Pages workflow or hand off a release.
---

Read AGENTS.md and docs/STATUS.md. Verify the target repository and base commit before merging changes.

1. Use Node 24 and npm ci. Rebuild the engine with the pinned Rust toolchain when verifying the source. Check that its bytes match the committed Wasm.
2. Run npm test, npm run build and npm run smoke. Chromium must be installed in the cloud checkout. The test loads dist/index.html with network access disabled.
3. Check the desktop and mobile captures, build size, runtime errors and unexpected requests. Keep secrets out of frontend assets. Never require a hosted backend for core experiments.
4. Publish only a tested main build. If GitHub Pages is configured, verify the deployed revision and load the actual public URL before claiming it is live.
5. Record any missing check and the reason in the handoff. Keep docs/STATUS.md limited to the current state and the next milestone.
