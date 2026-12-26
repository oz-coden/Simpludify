# SDK compatibility and package review

Baseline [56bb5c5](https://github.com/oz-coden/Simpludify/commit/56bb5c5256705e5e178f04bc42d282ea83bda3cf) on `refactor/engine-boundaries`.

## Catalog checkpoint

The [Japanese](../ja/compatibility.md) and [English](../en/compatibility.md) Pages routes expose version choices, direct and transitive SDK requirements, copyable installation commands and a shared `compatibility.json` file. The browser uses a static catalog. A package can have a different exact version from its dependencies. The development release process remains synchronized at 0.4.0. A shared dependency must resolve to a single version to preserve class identity.

`npm run compatibility:update` read all 15 names. Core and Web each have 11 stable registry records from 0.1.0 through 0.3.0. Their staging versions were excluded. The other 13 names have no published stable release in the snapshot. Every published Web manifest requires its matching Core. Each of the 11 pairs was installed into a separate temporary project using `npm install --strict-peer-deps --ignore-scripts`. The resulting lockfiles had exactly two SDK entries with the requested versions and registry integrity values. These checks cover installation, not runtime behavior of historical games. Routine CI uses the stored records for these cases. Deployment builds refresh npm metadata and registry acceptance checks the published pins.

The first project-base build and site checks passed for 108 HTML documents and 115 TypeScript examples. The five resolver tests passed. Browser checks, the broader package review and full validation are pending.
