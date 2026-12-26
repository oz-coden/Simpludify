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

## Third checkpoint

[The second checkpoint](https://github.com/oz-coden/Simpludify/commit/727d9c88f3adc0577132a163428ebe31b231e379) passed npm run check, 921 tests in 72 suites, the Web build, test:packages, test:starter, test:build and test:build:game on Linux. The CI fixture [Run To Exit at 6242581](https://github.com/oz-coden/Run-To-Exit/commit/62425811993eb215129c98db33b9c8ae7cdd5be5) still targets SDK v0.1.7. Its original source failed TypeScript with TS2353 and TS7006 at the removed onError option. Applying the logger migration only to its disposable copy passed type checking, 35 unit tests and the production build. The committed patch keeps that difference reviewable and must be removed when advancing to a migrated application pin.

Review of the extracted frame loop caught a regression that hid gaps greater than 250 ms from Canvas UI inertia. The host again passes wall time to scrolling and capped time to virtual controls. The scroll fixture captures the actual routing object from the renderer port. Further changes cover startup reentry, release references on unmount and check type-only versus side-effect imports using the TypeScript parser. Workspace type checking and the three dependency tests passed. Full browser verification is in progress.

## Fourth checkpoint

[The third checkpoint](https://github.com/oz-coden/Simpludify/commit/d0910b396f1c9ca028f7f497a9e1aaac28956348) passed the packed SDK, independent starter and migrated consumer checks. Startup reentry and scroll momentum passed six browser cases across both viewport widths. The first site build caught three archive links to removed Web forwarders. They now point to their Core implementations. The running browser suite reported a destroyed page execution context during a live source edit in the desktop input bindings case. That case needs a separate rerun.

Asset tests exposed two assertion failures and one unhandled rejection. A caller could replace a pending retry event, an unused retry event could reject without a handler, and a stale progress snapshot suppressed the start of a new load after a gap in subscriptions. Request policy, retry budgets and deadlines now live in `asset-policy.ts`. AssetScope forgets the prior progress state when its last subscriber detaches. The focused 16 asset and audio cases, TypeScript check and module graph passed. Both languages now document the unreleased API and ownership changes. Final checks are pending.

## Verification checkpoint

[The fourth checkpoint](https://github.com/oz-coden/Simpludify/commit/7c9a36e05f6fcd62829c51c2b575c33adceee69b) built successfully for Web. The initial check rejected four Markdown table formats. Biome has formatted the two API and two architecture pages. With the browser suite active, 925 of 926 unit cases passed. The 100,000-step Prism Raid ownership test took 5158 ms against the default 5000 ms timeout. That case now has the same 30-second limit as the 100,000-step Blockfall test. The workload, cleanup assertions and peak population limit are unchanged. This is a test timeout change, with no measured runtime speedup claimed.

## Fixture checkpoint

[The fifth checkpoint](https://github.com/oz-coden/Simpludify/commit/47ef538adfc9c75849fb760ef06e31943798bd3e) passed `npm run check` and `npm test -- --maxWorkers=2` (926 tests in 72 files). The interrupted mouse, keyboard and gamepad case passed again on WebGL and Canvas2D. A focused desktop run passed all 11 cases including the seven host lifetime tests and two scroll momentum cases. The project site built successfully and site:check verified 104 documents, 6,675 link and asset references and 111 standalone examples.

Eleven preexisting Biome warnings were addressed by checking fixture elements and board rows explicitly, naming an unused Markdown callback argument and ordering the language fallback link rule before more specific navigation links. The follow-up Biome scan reported only informational template-string suggestions. Tests of these final fixture and site changes are pending.
