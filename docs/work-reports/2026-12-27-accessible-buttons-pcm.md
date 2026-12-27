# Button names and generated audio for SDK 0.6.0

## Candidate

- Started from main `ef7e25ee7384874b57643718ea5c6e0fb8cc7c73` on `feat/accessible-buttons-pcm`. This baseline includes the integrated documentation Playground.
- In `packages/ui/src/canvas-node.ts`, button and hold-button factories accept an optional independent accessible name. The fallback follows the caption. A targeted notification bypasses layout, spatial indexing and paint. The Web mirror updates the affected native control in place. Web callbacks still receive an AbortSignal.
- In `packages/web/src/pcm.ts` and `assets.ts`, scoped PCM registration copies normalized channels directly to an AudioBuffer. No URL, decoder, playback device or idle-cache slot is needed to register a sound. Playback retains its normal independent reference and owner semantics. Generated handles have no reload source.
- Updated UI 0.2.0, Pointer 0.1.1, Core and Web 0.6.0, exact pins, lockfile, starter, package readmes and both API guides. Pointer only takes the UI pin. The other 23 packages retain their versions. Registry examples remain on the verified release pending acceptance.
- `npm ci --no-audit --no-fund`, `tsc --noEmit`, and targeted Vitest suites (`portable-ui`, `audio`, 17/17) passed. The new browser checks cover name changes on a focused button and stereo PCM playback across scene disposal. Full local checks, browser runs, packaging, CI, integration and publication are pending at this checkpoint.

## Validation and documentation correction

The [initial branch run](https://github.com/oz-coden/Simpludify/actions/runs/52102011236) at `b3451e671e4ed1206169739de8e74cd7a32d1167` exposed an ordinal dependency in the Playground. Inserting a sample before the existing audio example shifted the setup recipe and broke both site builds. The new runnable examples now follow the existing entries to preserve links and setup. The corrected project site build and check validated 110 HTML documents, 7,543 references, 125 standalone snippets and 170 Playground entries.

Local checks passed for `npm run check`, all 1,030 unit tests, the six focused Chromium cases (desktop and narrow, with both rendering paths for the name checks), and `npm run test:build` at 1440×900 and 390×844. These are native DOM and Web Audio assertions in Chromium. Physical devices and screen readers have not been tested. Distribution, starter, full CI and publication checks continue separately.

### Local candidate digests

| Package             | Version | SHA-512 integrity                                                                                 |
| ------------------- | ------- | ------------------------------------------------------------------------------------------------- |
| @simpludify/ui      | 0.2.0   | `sha512-y8zEfk2FCSn3rUJwAbjE2+juV2Iu+SciJ/UGi5eiFVf/djbEOH5KAZptwnFqI1f9cBLFTG2ftLDtV2UJiI2kIg==` |
| @simpludify/pointer | 0.1.1   | `sha512-SsYA2dAxIp9eIg/Or16/Qcdq4Ec9X/729aME1TNZVXOHx1hf/sDsNXTOCLuaehRMQAe+GxyldYpnQQcz4brE4A==` |
| @simpludify/core    | 0.6.0   | `sha512-M10+jMBXl8LKs0HKC39uSJ8UD8ShFd/5L+ESincOTWr0LiV+c/XDzQ4Dz8fJlC39DU4narjRCKRdT98uqLCxTQ==` |
| @simpludify/web     | 0.6.0   | `sha512-HrIXKfGuTdfuUhaNIHyRWcIFYHBYmZ7qtMnOi1G1JfWLWgrqLWreYlupOpdS3avGk/AcXfI0oiAcEMTIJ1lolw==` |

The [follow-up run](https://github.com/oz-coden/Simpludify/actions/runs/52102322274) flagged Markdown formatting in both new API examples and the integrity table. Applied the repository formatter and rechecked all tracked inputs. Local `npm run test:packages` and `npm run test:starter -- --packed` passed, including independent installations and scoped CSS. The nonpublishing `node scripts/publish-packages.mjs` preflight compared all 27 archives. The four listed versions were absent and the 23 published digests matched. No npm writes were attempted during preflight.
