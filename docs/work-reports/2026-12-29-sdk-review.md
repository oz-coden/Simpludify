# SDK 0.11 pre-release review

Baseline main [6ab6956](https://github.com/oz-coden/Simpludify/commit/6ab6956c09b6ebaefbe0ed03471a384df5b13818). Work branch `review/sdk-011`. Scope includes the 27 SDK workspaces, packaging and version selection, browser host, Playground and both documentation trees. No npm publication.

## Engine checkpoint

- Moved the internal execution driver contract from Scene to Core. Runtime obtains shared exports from Core once, retains direct Scene and Foundation imports, and no longer needs a direct Time dependency. No package names change. The four-package Core closure and the standard Web entry remain independent of this change.
- Initial paused steps now activate and capture the scene before a resume callback can run simulation. Installing a plugin cannot start a step before its teardown is registered. Installers infer the concrete engine type. Deactivation uses a stable callback list.
- A closed player stops catch-up and releases Web playback on the next clock interaction. A failed recording or player remains failed regardless of the thrown value. Because activation order affects simulation, playback now requires simulation version 2. Storage format 2 is unchanged.
- GridView uses a fixed-size structural model and its own view bounds. Unlike a tilemap copy it still reads live cells during refresh.

Seven new runtime cases failed on the previous behavior. After fixes, 71 tests passed in the six targeted suites. Fresh npm ci succeeded. Full CI and Playground review pending at this checkpoint.

## Distribution and documentation checkpoint

The [engine checkpoint](https://github.com/oz-coden/Simpludify/commit/3dc140732abf89cb94efa50666c11aee20ab7464) passed [CI](https://github.com/oz-coden/Simpludify/actions/runs/52442919083). Locally, npm run check, npm test (1,083), npm run build -- --target web, npm run pack:packages and npm run test:packages -- --packed passed, including clean external consumers with Chromium.

- The website SDK resolver retried unrelated version combinations on late conflicts. It now revisits choices on either conflicting path. A local comparison with the previous implementation selected identical packages on 5,000 generated dependency graphs (1,606 resolved). Unit tests cover pruning and a retry on the earlier path.
- The version planner could propagate a breaking dependency update as a patch. With --dependents it now uses a minor before 1.0 or a major thereafter when the dependency leaves its caret range. Explicit assignments win. A grid patch alone still only changes Grid in a dry run. Package builds check imports in emitted declarations against direct SDK dependencies. The packed-consumer suite already checks installed manifests against source, so a redundant source-to-itself check was removed.
- Playground ZIP export used substring matches, including comments and string contents. The worker now supplies TypeScript import metadata for literal imports and demo asset selection. The ZIP uses the same module detection as the editor. Local generation, ZIP round trips and an independent syntax-tree comparison verified all 180 built examples (217 direct dependency entries and 22 asset inclusions). Arbitrary computed module names are outside the export contract. A local ZIP install needs its exact SDK versions on npm.
- Root and package READMEs, examples, changelog, Japanese and English API, architecture, package, tween and release guides reflect ownership and migration. The two new Playground entries run a standard engine with a typed plugin, randomness and a recorded step. GridView defaults its concrete model type to Grid for explicitly typed mutable views.
- Local npm run check, npm test (1,086 tests in 88 suites), npm test --workspace=simpludify-playground (5 tests), npm run site:build -- --base /Simpludify/ and npm run site:check passed (110 pages, 7,565 references, 135 standalone examples and 180 Playground entries). Final packaging, browser and integration checks follow.

## Browser and archive findings

- The [distribution checkpoint](https://github.com/oz-coden/Simpludify/commit/d90f513bc6e7dff10a72e0ecee01678ce2290f2f) passed a fresh pack and 11 packed-consumer checks. A read-only registry preflight with node scripts/publish-packages.mjs found 11 identical published archives, 16 unpublished versions and no integrity conflict.
- The local Chromium catalog run exposed INPUT_CAPTURE_UNAVAILABLE in the Japanese input-bindings sample. Calling focus() from startup does not guarantee a focused iframe. Both guides now open capture through an explicit overlay button and provide a working cancel button. No changes to game focus or sandbox policy were needed. In a separate Chromium run the revised Japanese and English drafts each captured KeyK, captured the primary mouse button and cancelled with undefined. The catalog test now exercises assignment and cancellation.

A subsequent build caught the edited sample's missing persistent key and the formatter flagged the longer import. Both localized fences now explicitly retain key 2. After formatting, npm run check, the project-base site build and site:check passed again.

## Web declaration boundary

The [capture fix](https://github.com/oz-coden/Simpludify/commit/8f9d3c4ec80c339e3ea04e5c4c274229ab4b8b1f) passed [branch CI](https://github.com/oz-coden/Simpludify/actions/runs/52444699472) and the local Chromium Playground catalog (180/180). All 178 IDs, routes and anchors from the previous deployed catalog were retained. Extracted ZIPs in a packed external Web project passed standard type checking and a multi-entry Vite build (180 HTML outputs). Five projects also built individually, covering Core, Runtime, both capture samples and a sprite asset.

A stricter consumer experiment with exactOptionalPropertyTypes enabled and skipLibCheck disabled failed in the PixiJS bitmap font declaration (TS2420). The asset contract exposed a native Texture, so checking the public Web declarations pulled in unrelated PixiJS types. Assets now owns image dimensions and release contracts. Renderer adapters narrow to a Pixi texture at frame cropping and sprite assignment. The pinned renderer and its resource cleanup are unchanged. The Web tarball consumer now checks both compiler flags together. The rebuilt declarations passed all 180 example sources under these flags with no PixiJS declarations in the TypeScript file list. This isolates Web consumers and does not modify PixiJS for applications that import it directly. npm run check and 24 targeted asset, shared image and tilemap tests passed, including invalid texture handling and cleanup.
