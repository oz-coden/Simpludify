# Bootstrap stage lifetime

Baseline `refactor/engine-boundaries` at `b2a6f9cdaca2f7b1119f0c2581858625136bebc4`. Main `24c149973bb546d636527edf855f03df3b1d36d1` passed [CI](https://github.com/oz-coden/Simpludify/actions/runs/51940898488).

After npm verified 20 publishers and the 18 temporary versions were rejected, public lookups for all 18 new names returned HTTP 404. Core and Web still returned 0.3.0 as latest. All 20 target versions were absent. The public API does not establish the status of authenticated publisher settings. No release tag or publication was performed.

This supersedes the immediate rejection instructions in prior reports. [npm permits a different version to publish while a stage is pending](https://docs.npmjs.com/cli/v11/commands/npm-stage/). Keep the temporary versions pending until registry acceptance, then reject only the remaining matching bootstrap stages. Never approve them. The temporary manifest, completion message and both publishing guides now specify this order. A unit assertion protects the handoff. No SDK or workflow changes.

Five focused tests passed with `npm test -- tests/unit/npm-bootstrap.test.ts`. Authenticated verification after rejection and main integration remain pending.
