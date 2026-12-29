# Audio controls and pointer crossings

Branch `feat/audio-tools-pointer-crossings` starts at [main 1b3d3a9](https://github.com/oz-coden/Simpludify/commit/1b3d3a93762e68229ef44c2dfea02f8bd1b4f6bc).

## Scope

- `packages/web/src/waveform.ts` extracts absolute peaks from a decoded buffer, with optional time and channel selection. The Web entry exports the helper. Rendering and display scaling remain application choices.
- `packages/web/src/audio.ts` exposes a wrapped device-clock position and absolute seeking on the existing voice. The unwrapped TimeMapping resumes at the requested time. The same ownership, remaining delay and playback budget apply after a seek.
- `packages/pointer/src/pointer-crossings.ts` estimates straight-line intersections from two snapshots and preserves input identity. Pointer, Runtime and Web export it. No synthetic events, gameplay policies, new dependencies, package versions or Core changes.
- Unit coverage is in the audio, waveform and pointer-crossings fixtures. Browser coverage is in media and pointer-crossings. The API guides, package READMEs and changelog document usage.

## Checkpoint

`npm ci --no-audit --no-fund`, `node_modules/.bin/tsc --noEmit` and the three targeted unit files passed (24 tests). The results below cover the subsequent checks.

## Verification after implementation

[Implementation c5382f5](https://github.com/oz-coden/Simpludify/commit/c5382f5cf02707e10204168b4226ea72504d15ef) triggered [branch CI](https://github.com/oz-coden/Simpludify/actions/runs/52453489152). The first quality and site jobs failed. Local checks found formatting errors in the new code fences and a missing Playground key. Both translations now carry the same stable `pointer-crossings` key and formatted example.

- `npm run check` passed after formatting. `npm test -- --maxWorkers=4` passed 1,098 tests in 90 files. `npm run build -- --target web` and `npm run test:build` passed, including 1440×900 and 390×844 production smoke tests.
- `npm run test:browser -- tests/browser/{media,pointer-crossings}.spec.ts` passed 6 tests on desktop and narrow Chromium. The first launch used an incomplete system installation. The successful run used Chromium 158 via `CHROMIUM_PATH`.
- `npm run site:build -- --base /Simpludify/` and `npm run site:check` passed after adding the key. Verification covered 110 pages, 137 standalone snippets and 182 Playground entries.
- A local `git merge-tree` against [perf/adaptive-2d e62a53d](https://github.com/oz-coden/Simpludify/commit/e62a53d95ce920d17bb93d93a9b45eb2543597b4) succeeded. Only the work report index was edited on both branches. This comparison does not change the base branch.

## Combined verification

[Documentation fix 43960eb](https://github.com/oz-coden/Simpludify/commit/43960ebfc27e039756379a0c8c06bf489f67bfc7) includes the formatted, named example. All 18 applicable [CI jobs](https://github.com/oz-coden/Simpludify/actions/runs/52453990380) passed, including the six browser shards, Linux and Windows package checks, both documentation bases and all four SDK consumer targets. Local `npm run test:site` passed at both viewport sizes. Local `npm run test:packages` passed the external tarball, public declaration, Vite development and production checks.

The performance branch subsequently updated its tests and documentation. A fresh `git merge-tree --write-tree` against [perf/adaptive-2d 915ab54](https://github.com/oz-coden/Simpludify/commit/915ab54972c3e598c726f7c84dbe7ea8787ad575) succeeded. Overlap comprised the changelog, both API guides and the work report index. No source file was edited on both branches. The resulting tree was tested in an isolated checkout.

- The interim performance revision `50c58e9` failed formatting on its own benchmark table. Revision `915ab54` changed only that report and passed the combined `npm run check`. The combined code passed 1,101 tests in 90 files and `npm run test:packages`. The game fixture produced 863,655 JavaScript bytes. The Grid-only fixture produced 2,111 bytes and omitted PixiJS.
- A Vite consumer of the combined package builds typechecked with strict optional properties and exercised the three exports in Chromium. The right-channel impulse produced peaks [0, 0, 0, 0.75]. Reverse traversal returned line indices 1 then 0 at 1.125 and 1.25 seconds. On a two-second loop playing at 0.5×, seeking to 2.5 seconds read back 0.5 seconds. A paused seek to 0.75 seconds held through resume.
- With the performance branch's module-preserving build, isolated Vite ES2022 entries assigning a single Web export to a global produced 1,132 bytes for `waveformPeaks` and 1,538 bytes for `pointerCrossings`. Both excluded PixiJS. A Grid-only entry excluded all three additions. These measurements count uncompressed JavaScript chunks for those specific fixtures, excluding CSS.

The browser tests use Chromium and synthetic samples. Interpolated positions assume a straight path. The device cursor does not measure speaker latency. Integration SHA and release version remain unset. Recheck against the target tip before merging.
