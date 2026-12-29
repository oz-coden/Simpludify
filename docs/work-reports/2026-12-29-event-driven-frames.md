# Event-driven Web frames

Baseline [7b8c246](https://github.com/oz-coden/Simpludify/commit/7b8c24607b69bc48f3866e2e3b069602ca8f28a0) on main. Work branch `feat/event-driven-frames`.

## Implementation checkpoint

- In Web, `game.ts` adds `RenderMode.EventDriven`. Static games can stop both the frame loop and the visual scan while idle. Continuous remains the default. On-demand still advances simulation and checks for visual changes each frame.
- `game-input.ts` listens for host input and owned drags. `game-clock.ts` coalesces frame requests, upgrades pending redraws on input and rejects stale callbacks after cancellation. `requestRender()` alone requests presentation. Input uses a zero-second step. Fixed steps and playback require a running clock. Timed animation, inertia and continuous gamepad polling should use a clocked mode.
- The English and Japanese grid and runtime references and the changelog describe the new mode. No dependency, package version or registry change.
- `npm ci --prefer-offline --no-audit --no-fund`, Biome on the four changed TypeScript files and `tsc --noEmit` passed. The new Playwright cases in `tests/browser/event-driven.spec.ts` cover idle scheduling, input bursts and key edges, invalidation, cancellation, visibility, scene changes, disposal and unsupported timing combinations. Browser execution, full checks, builds and integration are pending at this checkpoint.

The [integration record](https://github.com/oz-coden/Simpludify/pulls?q=is%3Apr+head%3Afeat%2Fevent-driven-frames) tracks the final revision, verification results, CI links and main commit.
