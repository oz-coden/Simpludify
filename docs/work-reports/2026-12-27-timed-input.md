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

### Limits of the first preview

The game preview omits the previous short fades at clip boundaries. Output latency on physical devices and long-term drift have not been measured. A fresh timeline is required after a pause or device interruption. The portable frame format deliberately cannot replay sub-frame timing. Applications needing that precision should record projected event times.

The preview has no integration SHA. Both changes remain on draft branches. No tag, publication, Pages deployment or dependency version change was made. A planning run with `node scripts/set-sdk-version.mjs --dry-run release=0.7.0 input=0.2.0 time=0.2.0 core=0.7.0 web=0.7.0` reached 16 packages through exact pins. Those values are an example for estimating scope. Reconcile the version set and public examples before integration. Replace the game's preview setup with published dependencies only after that distribution is available.

## 0.7.0 integration review

[6bf70e8](https://github.com/oz-coden/Simpludify/commit/6bf70e89764c2c8f63e0fa881b317a5493270df2) is the reviewed preview. The 0.6.0 Canvas accessibility and scoped PCM features are already in its base. [PR #21](https://github.com/oz-coden/Simpludify/pull/21) updates registry data and installation guidance. It introduces no competing runtime API. Keep the published install commands separate from the 0.7.0 source version.

Two additional audio tests failed against the preview. A throwing optional output timestamp rejected a successfully started source, and disabling a loop after a wrap lost the position on a later pause. The revised adapter falls back to a paired clock sample and captures progress under the old loop mode before switching. `fadeIn` and `fadeOut` in seconds restore configurable clip boundaries on a separate Web Audio gain. They follow the playback budget across pauses. No fade node is allocated by default. No new dependencies or host clocks enter the portable packages.

The four additional audio tests plus the existing seven passed. The batching exercise above now runs as a portable regression test. The focused suite across three files passed 36 tests and TypeScript passed. A real Chromium playback test now requests fades. The 0.7.0 candidate updates Time and Input to 0.2.0, Core and Web to 0.7.0 and twelve dependent patch versions. The manifests, lockfile, starter, exports, README files, package guides and changelog reflect those selections. Full candidate, game, package and site checks are pending at this checkpoint.

The main branch integrated the registry guide as [b1405bd](https://github.com/oz-coden/Simpludify/commit/b1405bdea1caeec3b11d571974f0d3e43fb7ce29). The source and the original documentation branch have byte-identical trees for that change. [038798b](https://github.com/oz-coden/Simpludify/commit/038798bd96928d7d87c9f0a75b86bb97efdf3149) reconciles the two histories. The clean check found one formatting error in this report's earlier verification table. The table was reformatted before rerunning the checks.

## Integrated SDK and downstream verification

[PR #20](https://github.com/oz-coden/Simpludify/pull/20) merged at [e80a3ce](https://github.com/oz-coden/Simpludify/commit/e80a3ceafb383aa7e135e316e4030c560ef874e6). The reviewed [583a7a7](https://github.com/oz-coden/Simpludify/commit/583a7a7cb30e9f2ce22d6fba8cad1e71eca3af67) and the integration commit share tree `12a4a39dd4714e97d528c5e6ca1c63a094fc42a4`. Both the [branch](https://github.com/oz-coden/Simpludify/actions/runs/52115623025) and [PR](https://github.com/oz-coden/Simpludify/actions/runs/52115627413) passed all 18 applicable jobs. Their two deployment jobs are restricted to main. The workflows include the Run To Exit consumer, independent Linux and Windows package installs, browser suites at both widths and the site at both base paths.

### Local checks on the integrated tree

- Node 24, `npm ci --offline --no-audit --no-fund` and `npm run check` passed. In the first full unit run one npm bootstrap fixture exceeded its five-second timeout. `npm test -- --maxWorkers=2` passed all 1,043 cases in 84 files with the original timeout. CI passed at its usual concurrency.
- `npm run build -- --target web`, `npm run test:build` (1440×900 and 390×844) and all six focused browser cases described above passed. Browser output went into a separate directory.
- `npm run pack:packages`, `npm run test:packages -- --packed` (11 isolated checks) and `npm run test:starter -- --packed` passed. The starter's missing-notice diagnostic is an expected negative test.
- `node scripts/publish-packages.mjs` in dry-run mode found 11 previously published archives with identical integrity and 16 versions absent from npm. The SHA-512 values of all 27 local tarballs matched the PR candidate and the [main candidate](https://github.com/oz-coden/Simpludify/actions/runs/52116634118/job/161151698486).
- A separate Chromium `OfflineAudioContext` rendered a constant unit signal at 48 kHz with a 250 ms delay, gain 0.5, a 15 ms attack and an 80 ms release. The output was silent before and after playback, measured 0.5 on the plateau and differed from 0.25 by less than 0.0000002 at both ramp midpoints. This checks the digital envelope only.

### Downstream clock and playback checks

[Aurora Rhythm #2](https://github.com/oz-coden/Aurora-Rhythm/pull/2) at [9d68ae7](https://github.com/oz-coden/Aurora-Rhythm/commit/9d68ae77e0fcf12e7ba90c084971b3949b31156c) consumes the exact SDK tree above. The adapter now uses scene-owned actions. It restores the short fades for both full playback and selected regions, limiting each fade to one third of the clip. Calibration, delayed judgement corrections and the end-of-clip grace period stay in application code.

An [earlier run](https://github.com/oz-coden/Aurora-Rhythm/actions/runs/52115717127) exposed a test that treated a rounded negative zero as a different time. The replacement compares each of the four gain points to its expected start or end offset within one microsecond. [Game CI](https://github.com/oz-coden/Aurora-Rhythm/actions/runs/52116080360) passed the clean source build, type checks, 22 unit tests and both browser suites. Two local Chromium attempts stopped with a renderer crash at different stages. A complete isolated run of `npm run test:browser` passed unchanged, including 59 notes, eight cues, 1,000,000 points, late input correction, retry, file import, editing, legacy charts, narrow screens and offline operation. Chromium logged audio read timeouts during the local run. Neither this check nor the offline render establishes physical latency, uninterrupted device output or long-term clock drift.

The game also passed type checking, 22 unit tests and a production build in a disposable copy with the candidate package versions and integrity values installed from the local cache. Its source preview remains reproducible without requiring a new public npm version.

### Main validation and release scope

The local site build at `/Simpludify/` and `npm run site:check` verified 110 HTML documents, 7,549 links and assets, 127 type-checked examples and 172 Playground entries. The local Chromium check followed the clock mapping links on both API pages. The [Japanese](https://github.oz-coden.com/Simpludify/playground.html?example=api-clock-mapping) and [English](https://github.oz-coden.com/Simpludify/en/playground.html?example=en%2Fapi-clock-mapping) examples each printed `2.5 3` for a half-speed segment followed by a pause.

The proposed `v0.7.0` distribution adds Time and Input 0.2.0, Core and Web 0.7.0, UI 0.2.1, Pointer 0.1.2 and ten exact-pin updates to 0.1.1 (Scene, Spatial, Graphics, Motion, Animation, Character, Colliders, Tilemap, Collision World and Runtime). The remaining eleven versions already match the registry. No new npm package name is needed.

The [main push](https://github.com/oz-coden/Simpludify/actions/runs/52116634118) for `e80a3ceafb383aa7e135e316e4030c560ef874e6` passed all 20 jobs, including Pages deployment and tests against that live revision. This checkpoint precedes tag creation and npm publication.

## npm release and adoption

[Tag creation](https://github.com/oz-coden/Simpludify/actions/runs/52117990835) created [v0.7.0](https://github.com/oz-coden/Simpludify/tree/v0.7.0) at the tested main commit `e80a3ceafb383aa7e135e316e4030c560ef874e6`. [Publishing and registry acceptance](https://github.com/oz-coden/Simpludify/actions/runs/52118139765) passed all three jobs. The 27 archives in the validation artifact matched the local tarballs byte for byte. The publisher verified exactly the 16 new versions listed above and reused 11 published versions. Registry acceptance exercised fresh package installs and the unmodified Vite starter, including the notice check. The release tag remains on the tested SDK source.

Local checks after publication used Node 24 and npm 11.21.3.

- `node scripts/publish-packages.mjs` found all 27 archive digests identical. `npm run compatibility:update -- --expect-published` verified 79 stable npm manifests across 27 names and refreshed `scripts/sdk-releases.json`. The README and both installation guides now pin [Web 0.7.0](https://www.npmjs.com/package/@simpludify/web/v/0.7.0). The roadmaps distinguish buffered clip fades from future streaming work.
- In an empty npm project, installing `@simpludify/time@0.2.0` brought in only Foundation. The public mapping returned 2.5, 3 and 2 seconds for the half-speed, paused and reverse segments. A second clean installation with `@simpludify/input@0.2.0` and Time passed strict NodeNext type checking with ES2023 and no ambient Node or DOM types. The example projected a timestamped transition, supplied an application fallback for an untimed transition and parsed an existing replay frame.
- `npm run check`, the project site build, `npm run site:check` and all 12 SDK compatibility and distribution tests passed after the registry update. Site checks covered 110 HTML documents, 7,549 references, 127 checked examples and 172 Playground entries.

[Aurora Rhythm #2](https://github.com/oz-coden/Aurora-Rhythm/pull/2) adopted the npm release in [7351258](https://github.com/oz-coden/Aurora-Rhythm/commit/735125818db2de6469379c6918429fe73dace339). The game pins Web 0.7.0, removes the source-preview install path and retires its local clock and input helpers. Resolving from the prior lockfile against the public registry reproduced the tested versions, dependency edges and all 27 SDK integrity values. A fresh-cache `npm ci`, type check, 22 unit tests, build and gameplay suite passed. The local browser renderer crashed during editing, including one restart with reduced resource settings. [PR CI](https://github.com/oz-coden/Aurora-Rhythm/actions/runs/52122643719) passed both suites with a production HTML file byte-identical to the local output.

The unmodified editor suite then passed by itself in local Chromium. The [game main push](https://github.com/oz-coden/Aurora-Rhythm/actions/runs/52123288272) also passed the full workflow. Both GitHub artifacts and a fresh build from the merged game tree produced the same self-contained HTML (SHA-256 `53b92d73c84e4195ae930d17454ed53394a3f8d5bd9bc7b8dd90d68d2f44be6c`). The timing limits noted above still apply.

The [GitHub Release](https://github.com/oz-coden/Simpludify/releases/tag/v0.7.0) was verified as the latest published release at the time of distribution. It links to the clock example, compatibility guide, source comparison and registry verification.
