# Clock mapping, timed button transitions and audio playback

## Implementation checkpoint

Branch `feat/timed-controls-clock` starts at [043fdd0](https://github.com/oz-coden/Simpludify/commit/043fdd0a1aef43485f66836755ec4b6a81476d12). The experiment tests time conversion independently of any scoring system.

- `packages/time/src/time-mapping.ts` and its index export an immutable seconds-to-seconds mapping. An explicit rate change keeps local time continuous. No host clock or scheduling dependency enters the package.
- `packages/input/src/{actions,input,input-source,virtual-input,virtual-control}.ts` preserve the optional time of the contribution that changes a logical button. Existing source ownership, capture order and frozen frames remain in place. Device timestamps are excluded from replay frames.
- `packages/web/src/{audio,input,pointer}.ts` convert live browser events to monotonic seconds. Playback accepts offset, delay and duration and exposes a timeline snapshot. Voice limits, ownership and the existing audio device remain authoritative.
- `tests/unit/{timed-input,virtual-input,audio}.test.ts` and `tests/browser/action-input.spec.ts` exercise projection, input composition, readiness, delayed pause, looping and a browser event projected onto a real playback segment.

A clean offline install with Node 24, TypeScript and targeted Biome checks passed. The first focused Vitest run passed 56 cases across four files. Adding three playback cases and rerunning the audio suite passed all seven cases. Browser, full workspace, packaging, documentation, external game and CI validation are pending at this checkpoint.

The version planner reports 16 affected package archives for a Time and Input version change, including exact-pin dependents. This branch starts as a source experiment. No tag, public release or npm write is part of this checkpoint.

## First validation and scheduling handshake

[2308601](https://github.com/oz-coden/Simpludify/commit/2308601c30771d17b619995f2724289623c58c6d) passed the local SDK check, all 1,038 unit cases, the Web build, production smoke tests at 1440×900 and 390×844, the six focused Chromium cases and package checks in isolated consumers. [Branch CI](https://github.com/oz-coden/Simpludify/actions/runs/52111335614) was still running when this checkpoint was written.

The browser probe initially assumed two microtasks were sufficient to schedule a ready buffer. Callers cannot rely on that ordering. AudioPlayback now exposes a first-schedule promise, resolving with a TimeMapping on scheduling or undefined on prior termination. A resume creates a new live segment without changing the first result. The revised focused Vitest run passed 59 cases. The API and architecture guides describe the two clock domains in Japanese and English. Full checks of the revised source and the external game remain pending.

## Documentation validation checkpoint

[9c17f3f](https://github.com/oz-coden/Simpludify/commit/9c17f3f5e3a043e99b143557f97d2baa8e23c1cd) passed `npm run check`, `npm test` (1,038 tests in 84 files), `npm run build -- --target web`, `npm run test:build` at both resolutions and the focused Chromium run (6/6). The browser checks use the action-input and media specifications, filtered to the mapping, real short key tap and PCM cases. Local site generation and both site-base jobs in [CI](https://github.com/oz-coden/Simpludify/actions/runs/52111759157) rejected a missing Playground identifier. Both API guides now give the standalone TypeScript example the same stable `clock-mapping` key and mark it for verification. `npm run site:build -- --base /Simpludify/` and `npm run site:check` passed with 110 pages, 7,549 references, 127 standalone snippets and 172 Playground entries.

The first revised package verification ran alongside Playwright. The shared test-results directory disappeared before validation.json could be written (ENOENT). An isolated run, site smoke tests and the external integration are tracked separately below.

## Verification of the source preview

The tested SDK revision is [fa0d618](https://github.com/oz-coden/Simpludify/commit/fa0d618e5a29eed5200d3900ba949ce6c34e4057) in [PR #20](https://github.com/oz-coden/Simpludify/pull/20). The two earlier push runs linked above were superseded and cancelled. The [replacement push run](https://github.com/oz-coden/Simpludify/actions/runs/52112178164) passed all 18 applicable jobs. The [pull request run](https://github.com/oz-coden/Simpludify/actions/runs/52112513539) independently passed the same 18 jobs. The two deployment jobs were skipped on both runs. Coverage includes all desktop and narrow browser shards, Linux and Windows package checks, the existing Run To Exit fixture, both site bases and the Playground. The subsequent report-only commit leaves the tested SDK and examples unchanged.

| Check                                                                                                                                                    | Observed result                                                                                                                                                                                                             |
| -------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Node 24, `npm ci --offline --no-audit --no-fund`, `npm run check`, `npm test`                                                                            | Type checks, package boundaries and 1,038 cases in 84 files passed                                                                                                                                                          |
| `npm run build -- --target web`, `npm run test:build`                                                                                                    | Production output at 1440×900 and 390×844 passed                                                                                                                                                                            |
| `npm run test:browser -- tests/browser/action-input.spec.ts tests/browser/media.spec.ts --grep 'maps live button times\|real short key taps\|plays PCM'` | Six focused cases passed in Chromium. Synthetic event times 75 ms before and 25 ms after the scheduled start of a segment at 1.5 s mapped to 1,425 ms and 1,525 ms. Replay retained just the button name and state.         |
| `npm run pack:packages`, then `npm run test:packages -- --packed`                                                                                        | 27 local archives and all 11 isolated checks passed on rerun. The checks include NodeNext types, Core without a browser, development and production Vite consumers. Keep Playwright output cleanup separate from packaging. |
| `npm run test:site` after the site build and reference check                                                                                             | 93 pages and 15 samples per viewport, keyboard, synthetic touch, cleanup, startup failure and fallback rendering passed                                                                                                     |

### Non-audio consumer

A standalone Node exercise used the packed Core package. A Charge button combined a keyboard source pressed from 10.25 to 11.75 s and an overlapping action source pressed from 11.25 to 14.5 s. The mapping started at source 10 s, local 0 s. At source times 11, 12 and 14 s, successive `withRate` calls changed the rate to 0.5, 0 and 1. Each event used the latest segment anchored at or before its timestamp. The single logical hold spanned 4.25 host seconds and 1.75 game seconds. Batching the inputs across 1, 4, 30, 60 and 240 captures always produced the same two edges, at local times 0.25 and 2 s. Segment selection and charge rules belong to the caller.

### External game

[Aurora Rhythm PR #2](https://github.com/oz-coden/Aurora-Rhythm/pull/2) uses [10aee97](https://github.com/oz-coden/Aurora-Rhythm/commit/10aee973de631bd9662e6d39a9255c8aacd9f74b), based on [0ed8682](https://github.com/oz-coden/Aurora-Rhythm/commit/0ed86825d4ad5d16901d8715c3b2b76dcad131b9). The game pins the SDK source revision in its verification workflow. The local reproduction uses `npm ci`, `npm run sdk:preview -- <packed-directory>`, `npm run check`, `npm test`, `npm run build` and `npm run test:browser`. The preview installer leaves the release lockfile intact. The [game CI run](https://github.com/oz-coden/Aurora-Rhythm/actions/runs/52113013757) built the pinned SDK from a separate checkout and passed the game checks, production build and both browser suites.

The application replaces its separate clock projection and input merging helpers with the SDK. The adapter still selects the judgement tail, applies calibration, converts seconds to milliseconds and owns the scoring log. Its 22 local unit tests passed. In Chromium the demo ended at 1,000,000 points with 59 notes and all eight cues. An intentionally delayed key event corrected a displayed miss to 125,000 points and one cue out of eight in the single-button mode. The editor exercised local decoding, rejection of invalid files, export and reimport, legacy chart playback, retry, interruption, mobile layout and offline use.

### Integration limits

The game preview omits the previous short fades at clip boundaries. Output latency on physical devices and long-term drift have not been measured. A fresh timeline is required after a pause or device interruption. The portable frame format deliberately cannot replay sub-frame timing. Applications needing that precision should record projected event times.

The preview has no integration SHA. Both changes remain on draft branches. No tag, publication, Pages deployment or dependency version change was made. A planning run with `node scripts/set-sdk-version.mjs --dry-run release=0.7.0 input=0.2.0 time=0.2.0 core=0.7.0 web=0.7.0` reached 16 packages through exact pins. Those values are an example for estimating scope. Reconcile the version set and public examples before integration. Replace the game's preview setup with published dependencies only after that distribution is available.

## 0.7.0 integration review

[6bf70e8](https://github.com/oz-coden/Simpludify/commit/6bf70e89764c2c8f63e0fa881b317a5493270df2) is the reviewed preview. The 0.6.0 Canvas accessibility and scoped PCM features are already in its base. [PR #21](https://github.com/oz-coden/Simpludify/pull/21) updates registry data and installation guidance. It introduces no competing runtime API. Keep the published install commands separate from the 0.7.0 source version.

Two additional audio tests failed against the preview. A throwing optional output timestamp rejected a successfully started source, and disabling a loop after a wrap lost the position on a later pause. The revised adapter falls back to a paired clock sample and captures progress under the old loop mode before switching. `fadeIn` and `fadeOut` in seconds restore configurable clip boundaries on a separate Web Audio gain. They follow the playback budget across pauses. No fade node is allocated by default. No new dependencies or host clocks enter the portable packages.

The four additional audio tests plus the existing seven passed. The batching exercise above now runs as a portable regression test. The focused suite across three files passed 36 tests and TypeScript passed. A real Chromium playback test now requests fades. The 0.7.0 candidate updates Time and Input to 0.2.0, Core and Web to 0.7.0 and twelve dependent patch versions. The manifests, lockfile, starter, exports, README files, package guides and changelog reflect those selections. Full candidate, game, package and site checks are pending at this checkpoint.

The main branch integrated the registry guide as [b1405bd](https://github.com/oz-coden/Simpludify/commit/b1405bdea1caeec3b11d571974f0d3e43fb7ce29). The source and the original documentation branch have byte-identical trees for that change. [038798b](https://github.com/oz-coden/Simpludify/commit/038798bd96928d7d87c9f0a75b86bb97efdf3149) reconciles the two histories. The clean check found one formatting error in this report's earlier verification table. The table was reformatted before rerunning the checks.
