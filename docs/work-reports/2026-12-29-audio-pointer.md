# Audio controls and pointer crossings

Branch `feat/audio-tools-pointer-crossings` starts at [main 1b3d3a9](https://github.com/oz-coden/Simpludify/commit/1b3d3a93762e68229ef44c2dfea02f8bd1b4f6bc).

## Scope

- `packages/web/src/waveform.ts` extracts absolute peaks from a decoded buffer, with optional time and channel selection. The Web entry exports the helper. Rendering and display scaling remain application choices.
- `packages/web/src/audio.ts` exposes a wrapped device-clock position and absolute seeking on the existing voice. The unwrapped TimeMapping resumes at the requested time. The same ownership, remaining delay and playback budget apply after a seek.
- `packages/pointer/src/pointer-crossings.ts` estimates straight-line intersections from two snapshots and preserves input identity. Pointer, Runtime and Web export it. No synthetic events, gameplay policies, new dependencies, package versions or Core changes.
- Unit coverage is in the audio, waveform and pointer-crossings fixtures. Browser coverage is in media and pointer-crossings. The API guides, package READMEs and changelog document usage.

## Checkpoint

`npm ci --no-audit --no-fund`, `node_modules/.bin/tsc --noEmit` and the three targeted unit files passed (24 tests). Full checks, browser and distribution validation, CI and final integration comparison are pending. No main merge or release.
