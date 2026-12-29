# NEURON contributor instructions

NEURON is a browser laboratory for exploring neural computation. Keep the first experiment usable without a login, an API key, a network connection or a server after download. Work in a cloud checkout. Publish work through the project repository. Keep generated previews, credentials and user drawings out of Git.

## Start here

1. Read README.md and docs/STATUS.md. Check the current branch, commit and working tree. Preserve unrelated changes.
2. Choose the role matching the task below. Read the matching repository skill before editing. These roles describe scopes of work. They do not start external accounts.
3. Record any change to the computation or presentation contract in docs/CONTRACT.md. Coordinate a cross-role change in one tested integration commit.
4. Start from the latest integrated commit. Use a short-lived branch if another contributor is working on the same area. Avoid overwriting others' work.
5. Hand off the commit, changed behavior, commands actually run, outstanding limitations and the next testable goal.

## Responsibilities

| Role | Owns | Guide |
| --- | --- | --- |
| Intelligence | engine, training, reference tests, model adapter | .agents/skills/neuron-model/SKILL.md |
| Experience | React, network projection, visual design, accessibility | .agents/skills/neuron-visuals/SKILL.md |
| Integration | dependency lock, browser tests, CI, release, documentation | .agents/skills/neuron-release/SKILL.md |

## Acceptance

- A visible metric must come from the active model. Explain visual sampling, synthetic data and any pedagogical animation.
- Do not hardcode class results or add analytics. Ensure the local artifact works without a hosted service.
- Test numerical changes against a separate reference and UI changes in a real browser. Always run the release checks before integrating.
- Treat proposed experiments as backlog until there is running code. Report actual test results independently from goals.
