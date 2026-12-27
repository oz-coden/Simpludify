# Documentation Playground · 2026-12-27

Baseline: main at 067379072006964953740f9087703cc87019c004. Branch: feat/docs-playground.

## Implementation checkpoint

- The official site generator emits Japanese and English editor routes and links from TypeScript fences. The published Markdown inventory contains 84 Japanese and 82 English occurrences (122 distinct original bodies). The original copy action is retained. Shell, HTML and JSON setup blocks remain static.
- scripts/playground builds one browser SDK and matching declaration files from workspace sources. Compiler and CodeMirror assets are separate from normal guide pages. Browser type services use a dev-only TypeScript 6 alias, while repository checks remain on TypeScript 7. The SDK package API and published dependencies are unchanged.
- A new frame per run separates editable code from the first-party sample gallery. The editor accepts a single main.ts, with preview, logs, a read-only inspector and default Game frame controls. Shared and locally edited text require deliberate execution.
- scripts/site-snippets.mjs checks the generated examples as well as the original standalone examples. This uncovered obsolete KeyCode.KeyJ and KeyCode.KeyZ names in the Japanese action guide, corrected to J and Z. Media fixtures use a synthetic font shared with tests/browser/media.spec.ts, a silent WAV and local image assets.
- Initial npm ci succeeded. License checks after the lockfile change passed for 181 dependencies. An initial subpath site build and site:check validated the generated catalog and 121 standalone plus 166 Playground entries. The complete editor build, full quality gates and browser checks are pending at this checkpoint. The Playwright CDN did not serve the locked shell locally. Local browser checks will use CHROMIUM_PATH with a separately installed Chromium 158.

## Integration checkpoint

- The browser application, compiler and staging adapter now live in [Simpludify-Playground](https://github.com/oz-coden/Simpludify-Playground/tree/2d23481ace6364e6e1a9e675fe9e35daebbe6799). The root package pins its GitHub archive by commit and lockfile integrity. No npm release or separate deployment is required. The engine owns the catalog, demo assets, runtime and declarations, site links and end-to-end tests. The final dependency inventory contains 182 entries.
- The first Chromium sweep completed 164 of 166 entries. Both failures were the same check added to the font example after its handle was released. The generated check now waits for the font before release. The editor shortcut also takes precedence over CodeMirror's blank-line command. These paths have dedicated browser coverage.
- Local checks during development: npm run check, npm test (1,027 passing), npm run build -- --target web, npm run test:build, npm run site:check for both bases, three dedicated editor package tests, and the editor workflow including WASD, a single step, diagnostics, share/draft gating, ZIP extraction and 320–1440 pixel widths. An exported sprite example passed npm install, npm run check and npm run build separately.
- A concurrent local browser suite encountered a timeout in the existing WebGL scroll-screen test. A simultaneous gallery run also timed out waiting for a canvas. Final catalog runs, isolated CI and deployment validation are pending.
