# Bilingual guide navigation and API chapters

## Baseline and scope

The baseline is [main at add068f](https://github.com/oz-coden/Simpludify/commit/add068f979666468986807dfd928d2ecd26be313). The Japanese sidebar linked 55 documents and the English sidebar linked 49. Each language had a single API page with 27 sections. Both languages now start with six areas for making a game, separate samples and engineering records, and eight API chapters. Stable example IDs keep browser drafts and share URLs usable across the move.

- The root README and [documentation index](../README.md) identify the source for procedures, contracts, compatibility, current limits, plans and evidence. The [reports index](README.md) preserves links to all 66 previous reports.
- Both language trees separate usage and API contracts, distinguish source and npm, and link proposals to current constraints. The English input walkthrough points to its existing sample source.
- Site configuration, rendering, guide data and assets produce static task links, client-side filtering and bookmark forwarding. Checks cover both languages, moved fragments, responsive navigation and Playground URLs. SDK exports and game logic are unchanged.

## Checkpoint

A local `npm run site:build -- --base /Simpludify/` and `npm run site:check` passed on the initial implementation. The build checked 126 HTML files, 9,950 internal references, 137 standalone TypeScript examples and 182 Playground entries. Comparing both site manifests and their HTML found all 93 original documentation routes and 1,145 original IDs on their previous pages. All 182 example IDs retained the exact executable code, language and fragment. These checks cover internal references. Five relative links inside three historical reports point to paths that only existed in earlier revisions. Historical report bodies are preserved.

The [work branch and integration record](https://github.com/oz-coden/Simpludify/pulls?q=is%3Apr+head%3Adocs%2Ftask-guides) track commits and CI. Browser checks, the root-base build, repository validation and integration are pending at this checkpoint.
