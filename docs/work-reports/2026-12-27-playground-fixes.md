# Playground editing and runtime fixes (2026-12-27)

- Baseline: `main` at [ef7e25e](https://github.com/oz-coden/Simpludify/commit/ef7e25ee7384874b57643718ea5c6e0fb8cc7c73). Work branch: `fix/playground-drafts-and-runtime`.
- Scope: the private `apps/playground` workspace, documentation and `scripts/playground` site integration. SDK APIs, package versions and release workflows are unchanged.

## Findings and changes

1. Long samples clipped the editor on narrow screens. The flex child in `browser/editor.css` now constrains CodeMirror's own scrolling area. The browser test checks the last line and status bar at widths from 320 to 1440 CSS pixels.
2. Edits made through a shared URL could disappear on navigation. `browser/drafts.js` and `editor.js` retain ordinary local storage keys and keep separate session storage entries per shared source and example. Edited shares are listed in the sample selector. Reset restores that link's source. A failed or conflicting save marks the edit as unsaved and requests confirmation before discarding it. Shared and edited code requires Run.
3. Wildcard asset declarations accepted missing files. `index.mjs` now declares only the supplied asset URLs. The runner also reports module load failures.
4. Merely constructing a Game left the preview marked as running. The runner and preview track run and disposal so that controls and the placeholder follow active games.
5. Inserting a TypeScript block could associate an existing link, setup recipe or draft with unrelated code. The adapter maps code fingerprints to their original per-route numeric keys in a frozen table for all 170 existing blocks. New and edited examples use explicit stable keys in Markdown. This avoids changing the existing 57 source guides. The bilingual hosting guides cover adding and moving examples. The builder rejects missing or duplicate keys.
6. Clear previously emptied the UI without renewing the runner's 200-message budget. The two ends of the preview channel now reset together.
7. Runtime errors lacked the original source location. The compiler emits a source map. The preview maps available entry-module positions to `main.ts` via the already locked MIT-licensed `@jridgewell/trace-mapping` (now a direct workspace development dependency). Errors without a usable location retain their message.

## Initial checkpoint

- Installed dependencies with `npm ci --offline` and added the workspace dependency from the local cache. `npm test --workspace=simpludify-playground` passed 5/5, including a misspelled asset and shared draft isolation. `npm run licenses` verified 181 locked dependencies.
- Pending at this checkpoint: clean install with the updated lockfile, repository checks, both site bases, browser workflows, comparison with the published examples, pull request checks, integration and Pages verification.
- Browser coverage will use Chromium viewports. This does not test physical mobile keyboards. Session storage is tab-scoped. Save a ZIP to keep shared edits outside that session. The preview does not enforce CPU or memory quotas. Only run trusted code.

## SDK 0.6.0 synchronization

While [PR #18](https://github.com/oz-coden/Simpludify/pull/18) was being tested, main advanced to [e8fd814](https://github.com/oz-coden/Simpludify/commit/e8fd814510363d8af4253da14fa15f5123edabb3). The two languages each gained an API example and a Canvas UI example. All 166 previous source keys were checked before appending four entries. The report index retains both checkpoints. The only lockfile difference from this new baseline is the direct Playground development dependency.

At [f327fd6](https://github.com/oz-coden/Simpludify/commit/f327fd65e320652eacee277581be3b03854bdbd9), an insertion and reversal on every page retained all 166 original IDs and generated sources. The browser workflow and site checks passed at [root](https://github.com/oz-coden/Simpludify/actions/runs/52103359482/job/161109240666) and [project](https://github.com/oz-coden/Simpludify/actions/runs/52103359482/job/161109240698) bases. The [external desktop game job](https://github.com/oz-coden/Simpludify/actions/runs/52103359482/job/161109647835) timed out on a keyboard targeting assertion in Run To Exit. The updated branch needs a fresh full run.
