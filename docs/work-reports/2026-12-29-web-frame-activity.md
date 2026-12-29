# Timed Web frames and compact hosts

Baseline [8a0812e](https://github.com/oz-coden/Simpludify/commit/8a0812eeea64342481250f2d154358afdc8a91c3) on main. Work branch `feat/web-frame-activity`.

## Implementation checkpoint

An interactive board can spend minutes on one position, play a short sequence, then finish a movement after the final step. Its last display frames must leave the simulation clock idle. A separate layout issue arises when a small board shares a screen with native text controls. The default `20rem` floor grows as the player enlarges the text.

- Web `game.ts`, `scene-session.ts` and `game-clock.ts` share the existing event-driven frame request across input, redraw, scene-owned `requestContinuousFrames()` calls and running tweens. Each request returns an independent release function. Inactive scenes cannot drive the foreground game. A timed frame can advance only the presentation, and the first simulation delta after sleep is zero. Fixed-step and replay restrictions still apply. PixiJS can run its own maintenance ticker.
- The portable Time scheduler in `tween.ts` exposes `running` and signals activity changes to the host. Paused handles keep ownership without keeping the clock awake. The scheduler has no dependency on the host.
- Web `style.css` accepts `--s-min-height` with a `20rem` fallback. Blockfall and Prism Raid set it on their own containers. The English and Japanese grid and runtime references, package guides, search keywords and changelog describe the source changes. No versions, dependencies or registry publications changed.
- `npm ci --no-audit --no-fund`, `tsc --noEmit`, Biome checks for the changed scripts, `git diff --check` and 34 tests in `tween.test.ts` and `tween-clocks.test.ts` passed. New cases in `tests/browser/event-driven.spec.ts` cover overlapping requests, input during animation, pause, hidden tabs, retention, cleanup, sizing and pointer coordinates. Browser execution, full checks, packaging and integration are pending at this checkpoint.
