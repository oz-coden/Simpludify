# Button names and generated audio for SDK 0.6.0

## Candidate

- Started from main `ef7e25ee7384874b57643718ea5c6e0fb8cc7c73` on `feat/accessible-buttons-pcm`. This baseline includes the integrated documentation Playground.
- In `packages/ui/src/canvas-node.ts`, button and hold-button factories accept an optional independent accessible name. The fallback follows the caption. A targeted notification bypasses layout, spatial indexing and paint. The Web mirror updates the affected native control in place. Web callbacks still receive an AbortSignal.
- In `packages/web/src/pcm.ts` and `assets.ts`, scoped PCM registration copies normalized channels directly to an AudioBuffer. No URL, decoder, playback device or idle-cache slot is needed to register a sound. Playback retains its normal independent reference and owner semantics. Generated handles have no reload source.
- Updated UI 0.2.0, Pointer 0.1.1, Core and Web 0.6.0, exact pins, lockfile, starter, package readmes and both API guides. Pointer only takes the UI pin. The other 23 packages retain their versions. Registry examples remain on the verified release pending acceptance.
- `npm ci --no-audit --no-fund`, `tsc --noEmit`, and targeted Vitest suites (`portable-ui`, `audio`, 17/17) passed. The new browser checks cover name changes on a focused button and stereo PCM playback across scene disposal. Full local checks, browser runs, packaging, CI, integration and publication are pending at this checkpoint.
