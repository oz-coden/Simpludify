# Scalar crossings and fixed audio endpoints

Baseline [725e63d](https://github.com/oz-coden/Simpludify/commit/725e63d79057a11634f171fb5759c2ed414cf46c) on main. Work branch `feat/scalar-crossings-audio-end`.

## Implementation checkpoint

- `packages/pointer/src/pointer-crossings.ts` shares one segment traversal between `pointerCrossings` and the new `axisCrossings`. Scalar samples carry a position and optional time, so lane and slider calculations need no synthetic pointer or coordinate spaces. Both paths exclude the starting boundary, include the ending boundary and retain the original boundary index in travel order. Runtime and Web re-export the helper and the `AxisSample` and `AxisCrossing` types.
- `packages/web/src/audio.ts` adds `AudioPlayOptions.endAt` in source seconds. A rewind increases the remaining distance to the same endpoint. The existing `duration` budget still counts consumed audio across seeks. A fixed endpoint cannot be combined with a budget or looping. Scheduling, position, fade-out and completion use the earlier of the endpoint and the natural end.
- Updated both package READMEs, the English and Japanese input and audio API chapters, guide search terms and changelog. No dependency, version or release changes.
- `tests/unit/pointer-crossings.test.ts` and `tests/unit/audio.test.ts` cover reverse and chained motion, optional and invalid timestamps, repeated seeks, delays, playback rates, fades, short buffers and late completion. `tests/browser/media.spec.ts` exercises native playback through a rewind, pause and resume. The tarball-only checks in `scripts/test-packages.mjs` also check the standalone Web import for size and PixiJS isolation.
- Passed `npm ci --prefer-offline --no-audit --no-fund`, Biome checks on changed TypeScript and JavaScript, `tsc --noEmit`, `git diff --check` and `vitest run tests/unit/{audio,pointer-crossings}.test.ts` (30 tests). Full checks, package consumers, browser tests, builds, site validation and integration remain pending at this checkpoint.

## Integration record

The [pull request for this branch](https://github.com/oz-coden/Simpludify/pulls?q=is%3Apr+head%3Afeat%2Fscalar-crossings-audio-end) tracks verification results, commit and CI links, the integration SHA and subsequent main checks.
