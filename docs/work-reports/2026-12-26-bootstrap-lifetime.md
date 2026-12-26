# Bootstrap stage lifetime

Baseline `refactor/engine-boundaries` at `b2a6f9cdaca2f7b1119f0c2581858625136bebc4`. Main `24c149973bb546d636527edf855f03df3b1d36d1` passed [CI](https://github.com/oz-coden/Simpludify/actions/runs/51940898488).

After npm verified 20 publishers and the 18 temporary versions were rejected, public lookups for all 18 new names returned HTTP 404. Core and Web still returned 0.3.0 as latest. All 20 target versions were absent. The public API does not establish the status of authenticated publisher settings. No release tag or publication was performed.

This supersedes the immediate rejection instructions in prior reports. [npm permits a different version to publish while a stage is pending](https://docs.npmjs.com/cli/v11/commands/npm-stage/). Keep the temporary versions pending until registry acceptance, then reject only the remaining matching bootstrap stages. Never approve them. The temporary manifest, completion message and both publishing guides now specify this order. A unit assertion protects the handoff. No SDK or workflow changes.

Five focused tests passed with `npm test -- tests/unit/npm-bootstrap.test.ts`. Authenticated verification after rejection and main integration remain pending.

## Integration

The authenticated Grid trust lookup returned 404 after rejection. Repeating the registration with reservations held pending verified all 20 publishers. The registry then showed all 18 new placeholders. `node scripts/publish-packages.mjs` verified the archives and found all 20 target versions unpublished.

The [work branch](https://github.com/oz-coden/Simpludify/actions/runs/51942625426) passed 18 jobs. Main advanced to `f10be31d7e2103f0c9486962f7640745b35f2933` and passed [all 20 jobs](https://github.com/oz-coden/Simpludify/actions/runs/51943496567), including Pages. A separate local preview of the post-release documentation checked 108 pages, 7,225 references and 117 standalone examples. A synthetic catalog verified installation commands for Core, Web, Grid and Random. Release metadata still requires verification against npm after publication. At this checkpoint neither the tag nor the SDK release has been created.
