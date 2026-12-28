# Fixed audio playback rate

Baseline main `1c54c28a04f2fb55e33eac66bd705a670932114d`. Branch `feature/web-playback-rate`.

A fixed positive rate on `AudioPlayOptions` allows a voice to reuse a decoded buffer at another speed and pitch. The Web adapter in `packages/web/src/audio.ts` uses the same float32 rate for the source, unwrapped timeline and saved buffer position. Delay and fades remain on the playing clock. No portable package or dependency changes. Dynamic automation and pitch preservation are outside scope.

Updated both API guides, the changelog, unit audio fixtures and browser media fixture. The initial checkpoint passed `npm ci --no-audit --no-fund` and `npm test -- tests/unit/audio.test.ts` (13 tests). No package release.

## Verification

[Implementation 001f9f8](https://github.com/oz-coden/Simpludify/commit/001f9f8e496c0528ced073137b0087af96e7e277) passed [branch CI](https://github.com/oz-coden/Simpludify/actions/runs/52220997076). All 18 applicable jobs passed, including the four desktop and two narrow browser shards, the Windows and Linux package checks, external consumers and both documentation base paths. The two deployment jobs were skipped. [PR #25](https://github.com/oz-coden/Simpludify/pull/25) tracks integration and the [pull request checks](https://github.com/oz-coden/Simpludify/actions/runs/52221933062).

- Local `npm run check` and `npm test` passed after restoring missing documentation and benchmark fixtures in the partial checkout. Initially the validator could not find required guides and two benchmark fixture tests failed with missing files. The complete unit run passed 1,054 tests in 85 files.
- `npm run build -- --target web`, `npm run test:build` and `npm run build:packages` passed. The local Chromium run passed the modified desktop media fixture. The redundant local browser run was stopped after full browser CI passed.
- A separate local consumer build used the candidate Web package to schedule a half-second clip at 0.5× from a 0.4 s offset. The browser test verified the original sample rate, source rate, duration, timing and repeated playback without an intermediate PCM copy. This is an integration test of the development build. Real-device latency and pitch preservation were not tested.
- [PR #25](https://github.com/oz-coden/Simpludify/pull/25) merged as [d1c512b](https://github.com/oz-coden/Simpludify/commit/d1c512b19dde1ef601941a1157fe48ef61e2dd20). All 20 [main checks](https://github.com/oz-coden/Simpludify/actions/runs/52224133182) passed, including deployment and published-site validation. See the [0.8.0 release record](2026-12-28-sdk-0.8.0.md) for distribution checks.
