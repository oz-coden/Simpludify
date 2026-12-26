# Engine boundaries and lifetime review

Baseline [main at 805bfd1](https://github.com/oz-coden/Simpludify/commit/805bfd1e653d375c257d85421366d36045a77cce), branch `refactor/engine-boundaries`. This work targets the source tree after v0.3.0.

## First checkpoint

- The contact solver kept removed or disabled Tilemap layers active while live queries skipped them. The two tile search modes now share placement eligibility with raycasts. ContactPairs owns detection history, notification and snapshots. A separate live query reads current Scene membership. Engine rejects a disposed Scene before counting a paused step.
- A throwing FrameDriver.cancel interrupted shutdown. A disposed candidate whose setup never settled held the queue indefinitely. Web now separates session state, navigation, a per-mount presentation, frame pacing, viewport calculation and resource rollback. Renderer extensions are structural Web capabilities. GameOptions.onError was removed in favor of logger subscriptions. Redundant Core re-export modules were removed.
- Baseline reproduction with the new tests produced three failing unit cases and two failing desktop cases. After the Core change, 100 focused tests in five suites passed. npm ci and workspace type checking succeeded. The Playwright browser download failed here. Local browser checks use Chromium 158 via CHROMIUM_PATH outside the repository. Full verification, documentation updates and integration status are pending.

## Second checkpoint

The first [Core](https://github.com/oz-coden/Simpludify/commit/bff7e465ebba47b31e249a10ff23550f92221a2a) and [Web](https://github.com/oz-coden/Simpludify/commit/07d6e2e372d9e2e54e0cf732aa8339c15427f8e8) revisions are on the work branch. A fresh fetch confirmed the Web tree. No Actions run was visible for that checkpoint at inspection.

- The first check passed. The full unit run caught a changed disposed-Scene error message and a 5-second timeout in the 100,000-step Prism Raid test. The original message is restored. Two interleaved isolated measurements of this case with a 30-second diagnostic limit gave 3589/3698 ms on the baseline and 3259/3507 ms after the Core change. These samples do not establish a performance improvement. All 919 then-current cases passed with two workers and the original test limits. The baseline also passed 916 tests.
- Chromium 158 passed 20 desktop cases covering architecture, the two reproduced host failures, media, Scene retention and world masks. The next revision separates input wiring and RenderableVisual, validates actual TypeScript syntax in both dependency graphs, and adds rollback, interrupted readiness, mask capability and late preparation tests. Verification of that revision is pending.
