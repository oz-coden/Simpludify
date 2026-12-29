# Experimental npm SDK publishing

This guide covers **Simpludify 0.11.0**. [Release 0.4.0](../work-reports/2026-12-26-v0.4.0-publication.md) introduced independent package versions. The [SDK packages](specs/packages.md) are listed in dependency order in [sdk-packages.mjs](../../scripts/sdk-packages.mjs). A version bump does not publish a package. See the [0.3.0 release record](../work-reports/2026-11-13-v0.3.0-world-queries.md#publication).

## Prepare and verify

Use Node.js 22.12 or later for development and Node.js 24 in CI. The release number identifies a tag and documentation snapshot. The 0.10.0 package set includes Core and Web 0.10.0, Spatial, Time, Graphics and Grid 0.2.0, Input, UI and Tilemap 0.2.1, Collision World 0.1.4, Pointer, Animation and Character 0.1.3, four packages at 0.1.2, three at 0.1.1 and seven at 0.1.0. Publication verifies each package at its own manifest version and skips identical published archives.

Preview with `npm run version:patch -- grid --dry-run`. Remove `--dry-run` to apply. During 0.x use patch for compatible fixes or additions and minor for breaks. A requirement of `^0.2.0` accepts Grid 0.2.1 without changing the minimum. Consumers with existing lockfiles must update them to pick up a patch.

List multiple targets with spaces, use `--all` for every package or `--dependents` to include transitive consumers. Unselected consumers block incompatible changes. Automatically included consumers receive a patch for compatible changes. Crossing a caret boundary propagates a minor bump during 0.x or a major bump after 1.0. Specify a consumer version explicitly when its public contract is known to be unaffected. Raise dependency floors and update the lockfile when adopting a new API. Specify the snapshot separately, for example `npm run version:sdk -- release=0.11.1 grid=0.2.1`.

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

The last command is a dry run that checks the archives and registry. CI packs the complete set once for Linux and Windows. A NodeNext consumer checks Core without DOM types. An independent Vite consumer installs Web and resolves transitive packages through a scoped loopback registry. Starter tests use the original source unchanged with local archive dependencies in an isolated copy. The downstream game fixture tests the same SDK archives in a disposable copy of its pinned application source.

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


## One-time split package bootstrap

Use a clean checkout of the approved main revision for the target release with Node 24 and npm 11.21.3. No project installation is required. Use an npm account with 2FA and permission to create public packages in the scope. Plan the first OIDC publication within two days of creating each trust configuration.

```sh
npx --yes npm@11.21.3 run bootstrap:npm
npx --yes npm@11.21.3 run bootstrap:npm -- --apply
```

Use an interactive terminal without output redirection. In PowerShell use `npx.cmd`. The apply command pins npm because its trust output adapter relies on npm 11.21.3 output events. Press Enter at browser prompts even after login. Never share the login URL, codes or logs.

The preview only checks public names. The second command uses npm login if needed. Complete npm prompts locally. It checks existing publishers and pending stages before writing. All previously published packages in the reviewed catalog are verification-only. Each missing name gets a manifest-only `0.0.0-bootstrap.0` stage tagged `bootstrap`. [npm creates a public placeholder](https://docs.npmjs.com/staged-publishing/) at `0.0.0-stage`. The script configures missing GitHub publishers on explicitly allowed new names and reads them back. It never stages SDK archives or approves stages.

**Leave bootstrap stages pending until the real SDK versions pass registry acceptance. Never approve these stages.** [npm allows direct publication at a different version](https://docs.npmjs.com/cli/v11/commands/npm-stage/). After verification, check the names, versions and tags, then reject only remaining `0.0.0-bootstrap.0` stages tagged `bootstrap`.

If interrupted, rerun the same command. If a reservation disappears after rejection, check the authenticated publisher with `npm trust list @simpludify/grid` (substitute the affected name). Public 404 responses alone cannot verify a publisher. Recheck the registration plan before applying it again. Investigate unexpected releases or conflicting settings in npm before retrying. Expired publishers require manual removal and recreation. Keep credentials on the maintainer's machine.

## Final approval and manual release

1. Confirm the target main SHA and its successful main push CI. Inspect all names, versions, archive digests, licenses, declarations, CSS and scope. Check permissions and Trusted Publishing for each new name. Obtain explicit final approval for the complete set, commit and tag.
2. Run **Create approved SDK tag** for a fresh `v<version>` on that SHA. Confirm with `create v<version> at <sha>`. Never move an existing tag.
3. Dispatch **Publish experimental npm SDK** from `main` with that tag as the `tag` input and `publish all Simpludify SDK packages @<version>`. The validation job checks the exact source, ancestry, version and CI. The publishing job checks OIDC, checksums and manifests, then publishes the validated archives in dependency order and verifies each integrity.
4. Registry acceptance tests the matching packages and unmodified starter with fresh public installations. On partial publication, inspect the registry and stored digests before retrying. Never overwrite or unpublish a version. Use **Verify published npm SDK** on matching source for independent verification.
5. After full acceptance, update release status and verify the GitHub Release for the immutable tag. Update downstream projects separately.

The publisher checks all versions before writing. It runs up to four independent uploads at once within the same job. Each slot stays occupied until the package is visible on npm and its SHA-512 integrity matches. A dependent waits for all its SDK dependencies to pass this check. Other ready packages can use free slots immediately.

On failure, new uploads stop. Commands already started may still publish successfully. The job waits for their results and records package statuses and errors in `publication.json`. Inspect the registry and the report before rerunning the approved release. Matching versions are skipped. A different archive at the same version stops the run.

## Refreshing compatibility data

The [compatibility page](compatibility.md) separates npm release metadata from source manifests. After publication, refresh the snapshot and commit it with the publication record.

```sh
npm run compatibility:update -- --expect-published
npm run site:build -- --base /Simpludify/
npm run site:check
```

Development builds use `scripts/sdk-releases.json` offline. Use `npm run compatibility:update` to query npm during development. Pages builds on main pushes refresh the registry data. A new package may return 404 before publication. Missing historical entries, changed archive integrity and unresolved requirements stop the update. Registry acceptance also compares published requirements with the source. Publishing npm packages by itself does not deploy Pages.

`compatibility.json` records direct requirements for each version. The resolver supports stable exact and caret dependencies. Peer dependencies are unsupported.
