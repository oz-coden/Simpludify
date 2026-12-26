# npm split package bootstrap

Baseline `refactor/engine-boundaries` at `c77fc5974a98d36ecd5cf82d5ec8e1412ba90db4` ([CI](https://github.com/oz-coden/Simpludify/actions/runs/51934653883)). Main before integration was `805bfd1e653d375c257d85421366d36045a77cce`.

## Scope and checkpoint

The root package adds `bootstrap:npm`. The CLI in `scripts/bootstrap-npm.mjs` delegates release scope, preflight checks and resumption to `scripts/npm-bootstrap-plan.mjs`. It uses a temporary manifest to reserve new names independently of release versions. It checks existing publishers before changes, retains Core and Web settings and reads back newly created publishers. The English and Japanese publishing guides document public placeholders, rejection of dummy stages and dispatch from main. No runtime API or dependency changes.

The read-only preview found 18 missing names and two existing packages. Four focused Vitest cases in `tests/unit/npm-bootstrap.test.ts` passed. The npm 11.21.3 trust dry run returned the expected repository, workflow and direct publication permission. Full validation and main integration are pending at this checkpoint. Live account access, staged registration, OIDC authorization, release tags and publication are outside this checkpoint. The first successful publish must validate each new publisher within two days.
