# Engine boundaries and lifetime review

Baseline [main at 805bfd1](https://github.com/oz-coden/Simpludify/commit/805bfd1e653d375c257d85421366d36045a77cce), branch `refactor/engine-boundaries`. This work targets the source tree after v0.3.0.

## First checkpoint

- The contact solver kept removed or disabled Tilemap layers active while live queries skipped them. The two tile search modes now share placement eligibility with raycasts. ContactPairs owns detection history, notification and snapshots. A separate live query reads current Scene membership. Engine rejects a disposed Scene before counting a paused step.
- A throwing FrameDriver.cancel interrupted shutdown. A disposed candidate whose setup never settled held the queue indefinitely. Web now separates session state, navigation, a per-mount presentation, frame pacing, viewport calculation and resource rollback. Renderer extensions are structural Web capabilities. GameOptions.onError was removed in favor of logger subscriptions. Redundant Core re-export modules were removed.
- Baseline reproduction with the new tests produced three failing unit cases and two failing desktop cases. After the Core change, 100 focused tests in five suites passed. npm ci and workspace type checking succeeded. The Playwright browser download failed here. Local browser checks use Chromium 158 via CHROMIUM_PATH outside the repository. Full verification, documentation updates and integration status are pending.
