# Fixed audio playback rate

Baseline main `1c54c28a04f2fb55e33eac66bd705a670932114d`. Branch `feature/web-playback-rate`.

A fixed positive rate on `AudioPlayOptions` allows a voice to reuse a decoded buffer at another speed and pitch. The Web adapter in `packages/web/src/audio.ts` uses the same float32 rate for the source, unwrapped timeline and saved buffer position. Delay and fades remain on the playing clock. No portable package or dependency changes. Dynamic automation and pitch preservation are outside scope.

Updated both API guides, the changelog, unit audio fixtures and browser media fixture. The initial checkpoint passed `npm ci --no-audit --no-fund` and `npm test -- tests/unit/audio.test.ts` (13 tests). Full verification, CI and integration are pending. No package release.
