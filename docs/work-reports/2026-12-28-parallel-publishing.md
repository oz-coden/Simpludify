# Dependency-aware npm publication

Baseline [main a8b51b0](https://github.com/oz-coden/Simpludify/commit/a8b51b0e72fd5514bff22bcb81618a1644fda488). Branch `perf/parallel-sdk-publishing`.

## Scheduling

The SDK manifests already use exact versions checked against `scripts/sdk-packages.mjs`. The CLI in `scripts/publish-packages.mjs` passes those same edges to `scripts/publish-queue.mjs` and starts npm asynchronously. Four slots cover the registry recheck, npm command and visibility polling. A dependent becomes eligible only after all required versions match the approved archives on npm. The CLI retains the tag, source, OIDC, archive and approval checks. There is no change to package contents, workflow permissions or trigger.

The first failure prevents further starts, including submissions waiting for a registry recheck. Already started commands finish independently. The final report retains catalog order and records individual errors. Inspect npm and the report before retrying a partial release. The English and Japanese npm publishing guides describe this behavior.

## Replay of the 0.8.0 release

The [publication job](https://github.com/oz-coden/Simpludify/actions/runs/52229528253/job/161514515729) recorded 13 new versions and 14 existing matches. The model uses elapsed seconds from the first npm publishing notice to the first verified package, then differences between successive verified completions. Durations in catalog order were 130.605, 81.127, 101.375, 101.591, 132.028, 162.361, 80.984, 101.797, 315.757, 80.807, 80.975, 131.946 and 162.676. Existing matches took zero simulated time.

A virtual clock replay through the new queue took 923.588 seconds versus 1,664.029 seconds observed serially. It reached four concurrent submissions. The Spatial → Colliders → Tilemap → Collision World → Core → Web chain accounts for the full 923.588 seconds. Increasing the limit cannot reduce this modeled time. The estimate excludes other workflow steps and assumes unchanged registry delays. Concurrent OIDC publication and registry throttling have not been measured in a live release.

## Verification checkpoint

The initial fake-clock tests had two failures because the imported Node promise timer used real time. Using the original global timer wrapper made the visibility and timeout cases deterministic. All 12 focused tests passed across `tests/unit/publish-queue.test.ts`, `sdk-distribution.test.ts` and `path-boundary.test.ts`. These cover fan-in, slot reuse, failure draining, partial retries, integrity conflicts, timeout and read-only behavior. No new package version was published.

[Implementation 2705e4f](https://github.com/oz-coden/Simpludify/commit/2705e4ff95f4c59c499843f30fc1ba30e2313622) started [branch validation](https://github.com/oz-coden/Simpludify/actions/runs/52238698519).

- Local `npm ci`, `npm run check`, `npm test` (1,060 tests in 86 files), `npm run build -- --target web` and `npm run test:packages` passed. The standalone consumers included Core, Web and independent SDK subsets.
- A read-only run of `node scripts/publish-packages.mjs` found all 27 archives identical to their existing registry versions. No npm command was submitted.
- A separate in-memory check exercised 1,000 schedules on the SDK graph using varied pre-existing versions, completion orders and injected failures. The queue respected the four-slot limit and dependency gates and drained started work.
- `npm run site:build -- --base /Simpludify/` and `npm run site:check` verified 110 documents, 7,549 links and assets, 127 examples and 172 playground entries.
