# Bilingual guide navigation and API chapters

## Baseline and scope

The baseline is [main at add068f](https://github.com/oz-coden/Simpludify/commit/add068f979666468986807dfd928d2ecd26be313). The Japanese sidebar linked 55 documents and the English sidebar linked 49. Each language had a single API page with 27 sections. Both languages now start with six areas for making a game, separate samples and engineering records, and eight API chapters. Stable example IDs keep browser drafts and share URLs usable across the move.

- The root README and [documentation index](../README.md) identify the source for procedures, contracts, compatibility, current limits, plans and evidence. The [reports index](README.md) preserves links to all 66 previous reports.
- Both language trees separate usage and API contracts, distinguish source and npm, and link proposals to current constraints. The English input walkthrough points to its existing sample source.
- Site configuration, rendering, guide data and assets produce static task links, client-side filtering and bookmark forwarding. Checks cover both languages, moved fragments, responsive navigation and Playground URLs. SDK exports and game logic are unchanged.

## Checkpoint

A local `npm run site:build -- --base /Simpludify/` and `npm run site:check` passed on the initial implementation. The build checked 126 HTML files, 9,950 internal references, 137 standalone TypeScript examples and 182 Playground entries. Comparing both site manifests and their HTML found all 93 original documentation routes and 1,145 original IDs on their previous pages. All 182 example IDs retained the exact executable code, language and fragment. These checks cover internal references. Five relative links inside three historical reports point to paths that only existed in earlier revisions. Historical report bodies are preserved.

The [work branch and integration record](https://github.com/oz-coden/Simpludify/pulls?q=is%3Apr+head%3Adocs%2Ftask-guides) track commits and CI. Browser checks, the root-base build, repository validation and integration are pending at this checkpoint.

## Review and verification

The [first checkpoint](https://github.com/oz-coden/Simpludify/commit/b9d9956cfac24bd83c81c91781e192c8701c4f1f) and its [CI run](https://github.com/oz-coden/Simpludify/actions/runs/52463999049) exposed three issues. The formatter required aligned Markdown tables. The external starter still looked for the quick start in the API index. Chromium could evaluate the page script before resolving the CSS fragment target.

Tables were formatted, the starter now reads both runtime chapters, and bookmark forwarding resolves the decoded fragment against a generated link. The reports index links to verified Git snapshots for all five historical paths.

- `npm run check` passed after formatting. `npm test -- --maxWorkers=4` passed 1,105 tests in 90 files. `npm run build -- --target web` passed.
- The rebuilt project-base site passed `npm run site:check` and the baseline URL, ID and code comparison. In local Chromium, both languages passed search, expand/collapse, category changes, an old heading and an old example URL at 1280 and 390 px. Additional home layout checks covered 320, 768 and 1024 px.
- The [integration record](https://github.com/oz-coden/Simpludify/pulls?q=is%3Apr+head%3Adocs%2Ftask-guides) contains the final commit, full browser and starter results, merge SHA and main workflow evidence when available. Only Chromium browser behavior is in scope.

## Integration

The [bookmark and starter fix](https://github.com/oz-coden/Simpludify/commit/fdb50d797d0b94fd807dff9c095d1e2687db41ba) passed the local quick-start equality, viewport and movement checks. A final export review checked the built Core and Runtime entry points and the Network and Session sources. The guides now identify the correct current imports for sprites, diamond tiles and time mapping. Hosting and architecture distinguish optional connections and session state from application-managed infrastructure.

See [PR #34](https://github.com/oz-coden/Simpludify/pull/34) for final validation, the integration commit and its main workflow. The PR body is the post-merge portion of this report.

The [entry-point corrections](https://github.com/oz-coden/Simpludify/commit/9669739c3c0b98b21e80140144454d7626c95484) passed a root-base build, 9,955 reference checks, and the same baseline and code comparison. A layout check reproduced wrapped API labels at 1024 px. With the label fix, both homepages kept badges on one line and had no horizontal overflow at 320, 390, 760, 768, 1024, 1280 and 1440 px. The site smoke test also checks the label height.
