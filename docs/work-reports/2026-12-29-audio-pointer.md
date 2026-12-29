# Audio controls and pointer crossings

Branch `feat/audio-tools-pointer-crossings` starts at [main 1b3d3a9](https://github.com/oz-coden/Simpludify/commit/1b3d3a93762e68229ef44c2dfea02f8bd1b4f6bc).

## Scope

- `packages/web/src/waveform.ts` extracts absolute peaks from a decoded buffer, with optional time and channel selection. The Web entry exports the helper. Rendering and display scaling remain application choices.
- `packages/web/src/audio.ts` exposes a wrapped device-clock position and absolute seeking on the existing voice. The unwrapped TimeMapping resumes at the requested time. The same ownership, remaining delay and playback budget apply after a seek.
- `packages/pointer/src/pointer-crossings.ts` estimates straight-line intersections from two snapshots and preserves input identity. Pointer, Runtime and Web export it. No synthetic events, gameplay policies, new dependencies, package versions or Core changes.
- Unit coverage is in the audio, waveform and pointer-crossings fixtures. Browser coverage is in media and pointer-crossings. The API guides, package READMEs and changelog document usage.

## Checkpoint

`npm ci --no-audit --no-fund`, `node_modules/.bin/tsc --noEmit` and the three targeted unit files passed (24 tests). Full checks, browser and distribution validation, CI and final integration comparison are pending. No main merge or release.

## Verification after implementation

[Implementation c5382f5](https://github.com/oz-coden/Simpludify/commit/c5382f5cf02707e10204168b4226ea72504d15ef) triggered [branch CI](https://github.com/oz-coden/Simpludify/actions/runs/52453489152). The first quality and site jobs failed. Local checks found formatting errors in the new code fences and a missing Playground key. Both translations now carry the same stable `pointer-crossings` key and formatted example.

- `npm run check` passed after formatting. `npm test -- --maxWorkers=4` passed 1,098 tests in 90 files. `npm run build -- --target web` and `npm run test:build` passed, including 1440×900 and 390×844 production smoke tests.
- `npm run test:browser -- tests/browser/{media,pointer-crossings}.spec.ts` passed 6 tests on desktop and narrow Chromium. The first launch used an incomplete system installation. The successful run used Chromium 158 via `CHROMIUM_PATH`.
- `npm run site:build -- --base /Simpludify/` and `npm run site:check` passed after adding the key. Verification covered 110 pages, 137 standalone snippets and 182 Playground entries.
- A local `git merge-tree` against [perf/adaptive-2d e62a53d](https://github.com/oz-coden/Simpludify/commit/e62a53d95ce920d17bb93d93a9b45eb2543597b4) succeeded. Only the work report index was edited on both branches. This comparison does not change the base branch.
