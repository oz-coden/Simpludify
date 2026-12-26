# Interactive npm trust verification

Baseline `refactor/engine-boundaries` at `56d1c363ef1ac3c798af4040c55a67e27fa6412b`. Main at `a5b79fce2dade7c67c45fdd35af6ac6d4791b627` passed [CI](https://github.com/oz-coden/Simpludify/actions/runs/51938565945). The original loopback fixture returned trust results without a second-factor challenge.

## Failure and change

A Windows invocation successfully logged in, then failed on the Core publisher check before the first reservation. npm 11.21.3 requires a terminal for both stdin and stdout to handle an OTP challenge. Capturing stdout suppressed that interaction. A new loopback challenge in a Linux pseudoterminal reproduced EOTP with zero prompts and zero stage requests.

The bootstrap now passes the terminal through to npm. The trust list adapter (`scripts/npm-trust-list.mjs` and `scripts/npm-trust-output.mjs`) forwards only publisher fields through a separate Node IPC channel. It excludes buffered browser prompts and requires both a final JSON flush and a successful exit. The bootstrap pins npm 11.21.3 because the output events are CLI internals. Review these events and rerun challenge tests before changing the pin. The registration plan awaits every read before continuing. Unit tests cover the bridge and both publishing guides describe the interactive invocation. No SDK API, package version, dependency or publishing workflow changed.

## Checkpoint

The corrected CLI completed Core and Web reads against the local OTP fixture. Full verification is in progress. No live npm account, Windows terminal or real browser challenge has been used for this check. No npm writes, tag or release.

## Results and integration

[Commit 24c149973bb546d636527edf855f03df3b1d36d1](https://github.com/oz-coden/Simpludify/commit/24c149973bb546d636527edf855f03df3b1d36d1) passed all 18 [branch checks](https://github.com/oz-coden/Simpludify/actions/runs/51940092367). Main advanced to this SHA by fast-forward. All 20 [main checks](https://github.com/oz-coden/Simpludify/actions/runs/51940898488) passed, including Pages deployment and live sample verification. The final report remains on the work branch.

- `npm run check` and `npm test -- --maxWorkers=3` passed, with 993 tests in 82 files including five bootstrap tests. The public preview with `npx --yes npm@11.21.3 run bootstrap:npm` passed.
- A disposable Linux pseudoterminal fixture used the real npm CLI with a loopback registry issuing HTTP 401 OTP challenges on every trust read, a simulated browser opener and synthetic completion responses. Node 24.24.0 with reduced delays handled 38 challenges in each of two runs. The second run made no additional writes. The totals were 18 stages and 18 new publishers.
- Node 26.13.0 with npm 11.21.3 via npx completed all 38 challenges, 18 stages and 20 publisher checks with the original delays. The fixture initially lacked an offline npx cache and then reached its 45-second prompt wait limit during staging. Scoping the test registry and allowing 180 seconds between prompts resolved both fixture issues.
- Windows browser interaction and authenticated production settings still require verification by a maintainer. From the main checkout, run `git pull --ff-only origin main` and then `npx.cmd --yes npm@11.21.3 run bootstrap:npm -- --apply` in an interactive PowerShell terminal. Respond to npm prompts locally. After verifying 20 publishers, reject only the 0.0.0-bootstrap.0 stages. No live npm changes, tag or release were made by these checks.
