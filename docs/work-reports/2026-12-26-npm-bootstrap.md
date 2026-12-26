# npm split package bootstrap

Baseline `refactor/engine-boundaries` at `c77fc5974a98d36ecd5cf82d5ec8e1412ba90db4` ([CI](https://github.com/oz-coden/Simpludify/actions/runs/51934653883)). Main before integration was `805bfd1e653d375c257d85421366d36045a77cce`.

## Scope and checkpoint

The root package adds `bootstrap:npm`. The CLI in `scripts/bootstrap-npm.mjs` delegates release scope, preflight checks and resumption to `scripts/npm-bootstrap-plan.mjs`. It uses a temporary manifest to reserve new names independently of release versions. It checks existing publishers before changes, retains Core and Web settings and reads back newly created publishers. The English and Japanese publishing guides document public placeholders, rejection of dummy stages and dispatch from main. No runtime API or dependency changes.

The read-only preview found 18 missing names and two existing packages. Four focused Vitest cases in `tests/unit/npm-bootstrap.test.ts` passed. The npm 11.21.3 trust dry run returned the expected repository, workflow and direct publication permission. Full validation and main integration are pending at this checkpoint. Live account access, staged registration, OIDC authorization, release tags and publication are outside this checkpoint. The first successful publish must validate each new publisher within two days.

## Integration and verification

The [implementation](https://github.com/oz-coden/Simpludify/commit/a5b79fce2dade7c67c45fdd35af6ac6d4791b627) passed all 18 [work branch checks](https://github.com/oz-coden/Simpludify/actions/runs/51937806553). Main advanced by fast-forward to `a5b79fce2dade7c67c45fdd35af6ac6d4791b627`. The [main push](https://github.com/oz-coden/Simpludify/actions/runs/51938565945) passed all 20 jobs, including deployment and live sample checks. The public revision marker matched the integrated commit and the [publishing guide](https://github.oz-coden.com/Simpludify/npm-publishing.html) contained the bootstrap command. This report-only follow-up stays on the work branch so the validated main revision remains the release candidate.

- Node 24.24.0 and npm 11.21.3 passed a clean install, `npm run check`, `npm test -- --maxWorkers=3` (992 tests in 82 files) and `npm run build -- --target web`.
- `npm run pack:packages`, `npm run test:packages -- --packed` and `npm run test:starter -- --packed` passed. The starter's deliberately missing license produced the expected rejection. CI verified the independent zero-dependency Grid and Random installs, external consumers and starter on Linux and Windows. Main ran 259 desktop and 259 narrow Chromium cases plus 35 downstream unit tests and 66 downstream browser tests.
- `node scripts/publish-packages.mjs` checked the public registry without publishing. All 20 target versions were unused. Core and Web target 0.4.0. The other 18 target 0.1.0. Both `npm run bootstrap:npm` and `npx --yes npm@11.21.3 run bootstrap:npm` completed the public preview.
- A disposable Linux checkout redirected the registry to a loopback fixture with a synthetic account and matching Core/Web publishers. Two runs of the apply path using the actual npm CLI produced 18 stage requests and 18 new trust requests in total. Each archive contained only package.json at 0.0.0-bootstrap.0. All 20 publishers matched on both runs. The second run made no writes. No unexpected failures remained.

## Maintainer handoff

Run `npx --yes npm@11.21.3 run bootstrap:npm -- --apply` from the verified revision with Node 24. This creates publicly visible 0.0.0-stage placeholders and grants direct publication to the specified GitHub workflow. Authenticate locally, check for 20 verified publishers, then reject only the 0.0.0-bootstrap.0 stages. Do not approve these stages. A real npm account, browser 2FA and the Windows apply path were not exercised. No live npm writes, release tag or GitHub Release were made. Complete final release approval and OIDC publication within the [publisher validation window](https://docs.npmjs.com/trusted-publishers/), then verify public installations and refresh the compatibility snapshot.
