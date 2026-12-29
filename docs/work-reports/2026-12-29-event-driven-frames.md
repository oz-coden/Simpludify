# Event-driven Web frames

Baseline [7b8c246](https://github.com/oz-coden/Simpludify/commit/7b8c24607b69bc48f3866e2e3b069602ca8f28a0) on main. Work branch `feat/event-driven-frames`.

## Implementation checkpoint

- In Web, `game.ts` adds `RenderMode.EventDriven`. Static games can stop both the frame loop and the visual scan while idle. Continuous remains the default. On-demand still advances simulation and checks for visual changes each frame.
- `game-input.ts` listens for host input and owned drags. `game-clock.ts` coalesces frame requests, upgrades pending redraws on input and rejects stale callbacks after cancellation. `requestRender()` alone requests presentation. Input uses a zero-second step. Fixed steps and playback require a running clock. Timed animation, inertia and continuous gamepad polling should use a clocked mode.
- The English and Japanese grid and runtime references and the changelog describe the new mode. No dependency, package version or registry change.
- `npm ci --prefer-offline --no-audit --no-fund`, Biome on the four changed TypeScript files and `tsc --noEmit` passed. The new Playwright cases in `tests/browser/event-driven.spec.ts` cover idle scheduling, input bursts and key edges, invalidation, cancellation, visibility, scene changes, disposal and unsupported timing combinations. Browser execution, full checks, builds and integration are pending at this checkpoint.

## Review and regression checks

[Implementation 3f711cd](https://github.com/oz-coden/Simpludify/commit/3f711cd33742cb7720a59f0c7e0c31423988db75) passed the [quality job](https://github.com/oz-coden/Simpludify/actions/runs/52490528853/job/162387249252) with 1,105 unit and five Playground tests. Both site bases flagged missing task links for the new API heading. Registered both anchors in `scripts/site-guides.mjs`. Local `npm run site:build -- --base /Simpludify/` and `npm run site:check` then verified 126 HTML documents, 9,985 references, 137 examples and 182 Playground entries.

- Local `npm run check` and `npm run build:packages` passed. Under concurrent load two unit cases timed out and two mobile-sized Chromium pages crashed before assertions. Running the affected unit files separately with one worker passed all 31 tests. Both viewport projects then passed all six initial browser checks.
- A further test isolated the frame driver from the example game and reproduced a lost redraw between first paint and resolution of `run()`. The scheduler now accepts requests as soon as there is a mounted presentation. `npm run test:browser -- tests/browser/event-driven.spec.ts tests/browser/render-demand.spec.ts` passed all eight cases across desktop and narrow Chromium after the fix, including page restoration and unchanged on-demand behavior.
- The scheduling guarantee covers Game. PixiJS uses a shared system ticker for tasks such as renderer resource management. Stopping this ticker could affect other games on the page. No application-wide power or frame-rate guarantee is made.

[PR #37](https://github.com/oz-coden/Simpludify/pull/37) carries the final verification results, CI links, integration SHA and subsequent main checks.
