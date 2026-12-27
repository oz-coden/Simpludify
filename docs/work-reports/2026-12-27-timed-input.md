# Clock mapping, timed button transitions and audio playback

## Implementation checkpoint

Branch `feat/timed-controls-clock` starts at [043fdd0](https://github.com/oz-coden/Simpludify/commit/043fdd0a1aef43485f66836755ec4b6a81476d12). The experiment tests time conversion independently of any scoring system.

- `packages/time/src/time-mapping.ts` and its index export an immutable seconds-to-seconds mapping. An explicit rate change keeps local time continuous. No host clock or scheduling dependency enters the package.
- `packages/input/src/{actions,input,input-source,virtual-input,virtual-control}.ts` preserve the optional time of the contribution that changes a logical button. Existing source ownership, capture order and frozen frames remain in place. Device timestamps are excluded from replay frames.
- `packages/web/src/{audio,input,pointer}.ts` convert live browser events to monotonic seconds. Playback accepts offset, delay and duration and exposes a timeline snapshot. Voice limits, ownership and the existing audio device remain authoritative.
- `tests/unit/{timed-input,virtual-input,audio}.test.ts` and `tests/browser/action-input.spec.ts` exercise projection, input composition, readiness, delayed pause, looping and a browser event projected onto a real playback segment.

A clean offline install with Node 24, TypeScript and targeted Biome checks passed. The first focused Vitest run passed 56 cases across four files. Adding three playback cases and rerunning the audio suite passed all seven cases. Browser, full workspace, packaging, documentation, external game and CI validation are pending at this checkpoint.

The version planner reports 16 affected package archives for a Time and Input version change, including exact-pin dependents. This branch starts as a source experiment. No tag, public release or npm write is part of this checkpoint.

## First validation and scheduling handshake

[2308601](https://github.com/oz-coden/Simpludify/commit/2308601c30771d17b619995f2724289623c58c6d) passed the local SDK check, all 1,038 unit cases, the Web build, production smoke tests at 1440×900 and 390×844, the six focused Chromium cases and package checks in isolated consumers. [Branch CI](https://github.com/oz-coden/Simpludify/actions/runs/52111335614) was still running when this checkpoint was written.

The browser probe initially assumed two microtasks were sufficient to schedule a ready buffer. Callers cannot rely on that ordering. AudioPlayback now exposes a first-schedule promise, resolving with a TimeMapping on scheduling or undefined on prior termination. A resume creates a new live segment without changing the first result. The revised focused Vitest run passed 59 cases. The API and architecture guides describe the two clock domains in Japanese and English. Full checks of the revised source and the external game remain pending.

## Documentation validation checkpoint

[9c17f3f](https://github.com/oz-coden/Simpludify/commit/9c17f3f5e3a043e99b143557f97d2baa8e23c1cd) passed `npm run check`, `npm test` (1,038 tests in 84 files), `npm run build -- --target web`, `npm run test:build` at both resolutions and the focused Chromium run (6/6). The browser checks use the action-input and media specifications, filtered to the mapping, real short key tap and PCM cases. Local site generation and both site-base jobs in [CI](https://github.com/oz-coden/Simpludify/actions/runs/52111759157) rejected a missing Playground identifier. Both API guides now give the standalone TypeScript example the same stable `clock-mapping` key and mark it for verification. `npm run site:build -- --base /Simpludify/` and `npm run site:check` passed with 110 pages, 7,549 references, 127 standalone snippets and 172 Playground entries.

The first revised package verification ran alongside Playwright. The shared test-results directory disappeared before validation.json could be written (ENOENT). An isolated run, site smoke tests and the external integration are tracked separately below.
