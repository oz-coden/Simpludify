# Interactive npm trust verification

Baseline `refactor/engine-boundaries` at `56d1c363ef1ac3c798af4040c55a67e27fa6412b`. Main at `a5b79fce2dade7c67c45fdd35af6ac6d4791b627` passed [CI](https://github.com/oz-coden/Simpludify/actions/runs/51938565945). The original loopback fixture returned trust results without a second-factor challenge.

## Failure and change

A Windows invocation successfully logged in, then failed on the Core publisher check before the first reservation. npm 11.21.3 requires a terminal for both stdin and stdout to handle an OTP challenge. Capturing stdout suppressed that interaction. A new loopback challenge in a Linux pseudoterminal reproduced EOTP with zero prompts and zero stage requests.

The bootstrap now passes the terminal through to npm. The trust list adapter (`scripts/npm-trust-list.mjs` and `scripts/npm-trust-output.mjs`) forwards only publisher fields through a separate Node IPC channel. It excludes buffered browser prompts and requires both a final JSON flush and a successful exit. The bootstrap pins npm 11.21.3 because the output events are CLI internals. Review these events and rerun challenge tests before changing the pin. The registration plan awaits every read before continuing. Unit tests cover the bridge and both publishing guides describe the interactive invocation. No SDK API, package version, dependency or publishing workflow changed.

## Checkpoint

The corrected CLI completed Core and Web reads against the local OTP fixture. Full verification is in progress. No live npm account, Windows terminal or real browser challenge has been used for this check. No npm writes, tag or release.
