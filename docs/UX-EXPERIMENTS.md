# Playable experiments

Based on `60162e9`. The three routes use the same models, seeds, scoring, training budgets, saved recipes and public React interfaces. No shared test or guide edits are needed for integration.

## Three decisions

- **Training lab.** The initial score hid the individual mistakes. Following [PhET’s work on cues and feedback](https://arxiv.org/abs/1306.6544), the map pins an actual miss before training. On Rings, one pass corrects circle #9 and moves practice from 66 to 77 of 128. Practice and Fresh now sit on the map. [TensorFlow Playground](https://playground.tensorflow.org/) informed the paired loss traces. At noisy passes 200 and 600, practice rises from 103 to 110 correct while validation falls from 252 to 227.
- **Evolution circuit.** The grid looked like one car and the selection controls were below the phone result. At 360×740 I tried the real Harbor heat with controls above the road and below it. Controls above made the road jump when the choices appeared. The road now stays put, with the next variation beside the actions. In the spirit of [Explorable Explanations](https://worrydream.com/ExplorableExplanations/), change the inheritance rule while holding the track fixed. Copies repeats 17.6%. Switching to Mixed after Copies gives a 12.38 s lap on that run.
- **Walker arena.** A body 2.68 m ahead scored zero without a nearby reason. The stage now separates body, score and team best. #01 fell at 4.80 s. #24 led Kestrel at 0.39 m. Compare the first champion with generation 5 on identical ground for a 0.99 m gain. Setup presets let visitors vary mutation alone or repeat identical teams.

## Integrator notes for the contract and field guides

- Explain that white rings mark errors, the numbered pointer follows a point and the XOR dashes connect real examples. The boundary is sampled. Predictions use exact coordinates. A clean challenge opens a separate timeline copy. The noisy task uses validation to select a checkpoint, so it needs separate data for an independent test.
- Describe the ring as the live front car, then the best run at rest. A retired car can still hold the best distance. Dashes show the first heat’s best path. Path review samples every third tick plus the terminal pose and holds stopped cars. Next result runs the selected variation instantly. Reset applies to one track with one level of undo.
- The floor notch tracks the torso. The score uses supported travel after slip and the team best refers to a completed generation. Watch next round and Skip next round run the same round at different viewing speeds. Setup edits are drafts until applied. Wide view aligns lanes by default. The last course and the five-course total can have different winners.

## Review

Three independent agents used only the rendered phone build and visitor goals. Their hesitations led to explicitly naming which model gained points, clarifying that Next result applies the selected rules, and quoting race scores after slip. Subsequent checks brought checkpoint choices beside the chart and fixed an empty sampling grid during resize. [Target sizing](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) and [status messages](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html) guided the touch and live feedback checks.

Use Node 24 with `npm ci`, `npm test`, `npm run build`, `CHROMIUM_PATH=/tmp/chromium npm run smoke` and `CHROMIUM_PATH=/tmp/chromium node tests/experiments-browser.mjs`. Point the variable at a local Chromium if needed. Additional offline inspections covered 320×640 through 1440×900, both themes, keyboard, touch, reduced motion, zoom and throttled CPU. No human study or physical device testing. On the shortest phones, choosing a variation can still require a short scroll. The road returns to view when selected.
