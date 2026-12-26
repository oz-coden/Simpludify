# Experimental npm SDK publishing

0.4.0 is a development version. The [SDK packages](specs/packages.md) are listed in dependency order in [sdk-packages.mjs](../../scripts/sdk-packages.mjs). A version bump does not publish a package. See the [0.3.0 release record](../work-reports/2026-11-13-v0.3.0-world-queries.md#publication).

## Prepare and verify

Use Node.js 22.12 or later for development and Node.js 24 in CI. To change the version, run `npm run version:sdk -- X.Y.Z` once. This synchronizes all manifests, sibling versions, the workspace lock, the starter, ENGINE_VERSION, package READMEs and development versions in both languages.

```sh
npm ci
npm run check
npm test
npx playwright install --with-deps chromium --only-shell
npm run test:browser
npm run pack:packages
npm run test:packages -- --packed
npm run test:starter -- --packed
node scripts/publish-packages.mjs
```

The last command is a dry run that checks the archives and registry. CI packs the complete set once for Linux and Windows. A NodeNext consumer checks Core without DOM types. An independent Vite consumer installs Web and resolves transitive packages through a scoped loopback registry. Starter tests use the original source unchanged with local archive dependencies in an isolated copy. The downstream game fixture applies a diagnostics migration to its pinned application source in a disposable copy and tests the same SDK archives.

## Trusted Publisher identity

The existing workflow is `.github/workflows/npm-publish.yml` and uses only `workflow_dispatch`; pushes, PR merges and tag creation do not publish. It grants `id-token: write` only to the publishing job. There are no long-lived npm credentials.

For **all SDK** packages, npm Settings → Trusted publishing must match:

| Field             | Value                             |
| ----------------- | --------------------------------- |
| GitHub user       | `oz-coden`                        |
| Repository        | `Simpludify`                      |
| Workflow filename | `npm-publish.yml`                 |
| Environment       | Empty; the workflow declares none |
| Allowed actions   | Direct `npm publish` enabled      |

The [official Trusted Publishing guide](https://docs.npmjs.com/trusted-publishers/) was checked on 2026-11-02. It requires supported hosted runners, Node >=22.14 and npm >=11.5.1. Package settings need authenticated owner access; repository admin permission alone cannot confirm the current npm publisher settings. A successful previous OIDC release confirms historical operation, not current configuration. Do not change account security or collect credentials as part of a release.


## Final approval and manual release

1. Confirm the target main SHA and its successful main push CI. Inspect all names, versions, archive digests, licenses, declarations, CSS and scope. Check permissions and Trusted Publishing for each new name. Obtain explicit final approval for the complete set, commit and tag.
2. Run **Create approved SDK tag** for a fresh `v<version>` on that SHA. Confirm with `create v<version> at <sha>`. Never move an existing tag.
3. Dispatch **Publish experimental npm SDK** at that tag with `publish all Simpludify SDK packages @<version>`. The validation job checks the exact source, ancestry, version and CI. The publishing job checks OIDC, checksums and manifests, then publishes the validated archives in dependency order and verifies each integrity.
4. Registry acceptance tests the matching packages and unmodified starter with fresh public installations. On partial publication, inspect the registry and stored digests before retrying. Never overwrite or unpublish a version. Use **Verify published npm SDK** on matching source for independent verification.
5. After full acceptance, update release status and verify the GitHub Release for the immutable tag. Update downstream projects separately.
