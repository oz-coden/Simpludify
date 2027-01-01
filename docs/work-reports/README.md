# Work reports

開発時点の設計判断、検証結果、コミットを記録しています。現在の仕様は[文書案内](../README.md)、利用者向けの変更点は[変更履歴](../../CHANGELOG.md)を参照してください。

These reports describe their recorded revisions. Consult the [documentation index](../README.md) for current behavior and the [changelog](../../CHANGELOG.md) for release changes.

## Development checkpoints

- 2027-01-01 · [SDK 0.12.0 navigation, visibility and rendering](2027-01-01-sdk-012.md)
- 2026-12-29 · [SDK 0.11.1 release review](2026-12-29-sdk-0111-review.md)
- 2026-12-29 · [Timed Web frames and compact hosts](2026-12-29-web-frame-activity.md)
- 2026-12-29 · [Scalar crossings and fixed audio endpoints](2026-12-29-scalar-crossings-audio-end.md)
- 2026-12-29 · [Event-driven Web frames](2026-12-29-event-driven-frames.md)
- 2026-12-29 · [SDK 0.11 documentation audit and release preparation](2026-12-29-sdk-011-docs.md)
- 2026-12-29 · [Bilingual guide navigation and API chapters](2026-12-29-docs-navigation.md)
- 2026-12-29 · [Audio and pointer integration review](2026-12-29-audio-pointer-integration.md)
- 2026-12-29 · [Adaptive 2D workloads](2026-12-29-adaptive-2d.md)
- 2026-12-29 · [SDK pre-release review](2026-12-29-sdk-review.md)
- 2026-12-29 · [Audio controls and pointer crossings](2026-12-29-audio-pointer.md)
- 2026-12-29 · [Portable engine and independent versions](2026-12-29-engine-core.md)
- 2026-12-29 · [Grid queries](2026-12-29-grid-queries.md)
- 2026-12-29 · [Board rendering and SDK 0.9.0](2026-12-29-board-rendering.md)

## Release & publication records

<details>
<summary>Package distribution and registry verification</summary>

| Version     | Publication date (JST) | Report                                                                                  | Status & verification                                                                                                                                                                                              |
| ----------- | ---------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **v0.12.0** | 2027-01-01             | [Grid routes, visibility and render hooks](2027-01-01-v0.12.0-publication.md)           | Five new versions and 22 unchanged archives verified on npm.                                                                                                                                                       |
| **v0.11.1** | 2026-12-29             | [Event-driven Web and compact hosts](2026-12-29-v0.11.1-publication.md)                 | Six new versions and 21 unchanged archives verified on npm.                                                                                                                                                        |
| **v0.11.0** | 2026-12-29             | [Core, Runtime and Web](2026-12-29-v0.11.0-publication.md)                              | 16 new versions and 11 unchanged archives verified on npm.                                                                                                                                                         |
| **v0.5.2**  | 2026-12-27             | [Network delivery](2026-12-27-v0.5.2-publication.md)                                    | Network 0.1.2 and Core and Web 0.5.2 from `92f3ec8`. 24 packages retained their published versions.                                                                                                                |
| **v0.5.1**  | 2026-12-27             | [Reliability and performance](2026-12-27-v0.5.1-publication.md)                         | Core and Web 0.5.1 and Network, Session and Simulation 0.1.1 from `3ad0a72`. 22 unchanged packages verified.                                                                                                       |
| **v0.5.0**  | 2026-12-27             | [Shared game services](2026-12-26-v0.5.0-publication.md)                                | Core and Web 0.5.0 and seven new packages at 0.1.0 from `7d14b2f`. 18 unchanged packages verified.                                                                                                                 |
| **v0.4.0**  | 2026-12-26             | [Modular SDK publication](2026-12-26-v0.4.0-publication.md)                             | Core and Web 0.4.0, 18 modules at 0.1.0. Published from `f10be31` via Trusted Publishing.                                                                                                                          |
| **v0.1.7**  | 2026-11-10             | [v0.1.7 publication and Run To Exit adoption](2026-11-10-v0.1.7-publication.md)         | **Complete**: Core/Web 0.1.7 published with signed provenance from `2ee6eb4`. Clean npm package and starter acceptance passed.                                                                                     |
| **v0.1.6**  | 2026-11-05             | [v0.1.6 publication and registry verification](2026-11-05-v0.1.6-publication.md)        | **Complete**: Core/Web 0.1.6 published via GitHub Actions Trusted Publishing (OIDC) from `a137594`; signed provenance recorded in Sigstore; clean public-registry consumer tests passed.                           |
| **v0.1.5**  | 2026-11-04             | [v0.1.5 publication and registry verification](2026-11-04-v0.1.5-publication.md)        | **Complete**: Core/Web 0.1.5 published via OIDC from `ed3ccc6`; immutable tag `v0.1.5`, exact registry archives, clean consumers, and four virtual-input browser cases passed.                                     |
| **v0.1.4**  | 2026-11-03             | [v0.1.4 publication and public-registry verification](2026-11-03-v0.1.4-publication.md) | **Complete**: Core/Web 0.1.4 published via OIDC from `84a5f1b`; exact registry archives, clean consumers, TypeScript, production build, and gamepad API checks passed.                                             |
| **v0.1.3**  | 2026-11-03             | [v0.1.3 publication and Canvas adoption](2026-11-03-v0.1.3-publication.md)              | **Complete**: Core/Web 0.1.3 published via OIDC from `1164b77`; clean registry consumer and Run To Exit game adoption passed.                                                                                      |
| **v0.1.2**  | 2026-11-02             | [v0.1.2 publication and registry adoption](2026-11-02-v0.1.2-publication.md)            | **Complete**: First official npm release via Trusted Publishing OIDC from `8122a6d`; bindViewport and clean registry consumer tests passed. (See also [v0.1.2 release preparation](2026-11-02-v0.1.2-release.md)). |
| **v0.1.0**  | 2026-11-01             | [Experimental npm SDK packaging](2026-11-01-npm-packaging.md)                           | **Complete (Packaging)**: Initial modular packaging and external tarball consumer verification from `b7951e9`; 805 unit tests and 346 browser tests passed.                                                        |

</details>

## Technical implementation reports (by date)

<details>
<summary>2026-12</summary>

### 2026-12-28

- [Dependency-aware npm publication](2026-12-28-parallel-publishing.md)
- [SDK 0.8.0 release and registry verification](2026-12-28-sdk-0.8.0.md)
- [Fixed audio playback rate](2026-12-28-playback-rate.md)
- [Diamond tile geometry](2026-12-28-diamond-tiles.md)

### 2026-12-27

- [Clock mapping, timed controls and playback](2026-12-27-timed-input.md)
- [Button names and generated audio](2026-12-27-accessible-buttons-pcm.md)
- [Playground editing and runtime fixes](2026-12-27-playground-fixes.md)
- [Documentation playground](2026-12-27-docs-playground.md)
- [Network delivery and snapshot ownership](2026-12-27-network-delivery.md)
- [v0.5.1 reliability and consumer costs](2026-12-27-v0.5.1-reliability.md)

### 2026-12-26

- [Shared game services and browser presentation](2026-12-26-shared-game-services.md)
- [Bootstrap stage lifetime](2026-12-26-bootstrap-lifetime.md)
- [Interactive npm trust verification](2026-12-26-npm-trust-tty.md)
- [npm split package bootstrap](2026-12-26-npm-bootstrap.md)
- [Independent package versions and replay contracts](2026-12-26-independent-packages.md)
- [SDK compatibility and package review](2026-12-26-compatibility-review.md)
- [Modular SDK and code-first starter](2026-12-26-sdk-packages.md)
- [Bounded UI work and WebGL shutdown](2026-12-26-windowed-ui.md)
- [Canvas traversal and incremental updates](2026-12-26-canvas-traversal.md)
- [Canvas presentation and pointer ownership](2026-12-26-canvas-pointer.md)
- [Engine boundaries and lifetime review](2026-12-26-engine-boundaries.md)

</details>

<details>
<summary>2026-11</summary>

### 2026-11-13

- [v0.3.0 world queries, masks and input activity](2026-11-13-v0.3.0-world-queries.md)

### 2026-11-10

- [Independent v0.2.0 code review, fixes and verification](2026-11-10-v0.2.0-independent-review.md)
- [v0.2.0 resource and lifecycle integration](2026-11-10-v0.2.0-assets-audio-logger.md)
- [Independent v0.1.7 review and consumer CI recovery](2026-11-10-v0.1.7-independent-review.md)
- [Comprehensive code review, design audit and quality improvements — v0.1.7](2026-11-10-v0.1.7-quality-review.md)

### 2026-11-09

- [SDK candidate CI and registry acceptance](2026-11-09-ci-sdk-candidates.md)

### 2026-11-07

- [Documentation cleanup and CHANGELOG establishment](2026-11-07-docs-cleanup-and-changelog.md)

### 2026-11-06

- [Documentation site syntax highlighting and bilingual navigation separation](2026-11-06-site-improvements.md)
- [Documentation reorganization, consolidation and direct docs site build](2026-11-06-docs-reorganization.md)

### 2026-11-05

- [Input bindings v0.1.6 final review and integration](2026-11-05-input-bindings-final-review-v0.1.6.md)

### 2026-11-04

- [Input bindings and single-input capture — v0.1.6](2026-11-04-input-bindings-v0.1.6.md)
- [Virtual sticks and generic pointer input — v0.1.5](2026-11-04-virtual-input-v0.1.5.md)

### 2026-11-03

- [Unified input, gamepads and bilingual documentation — v0.1.4](2026-11-03-unified-input-v0.1.4.md)
- [Security audit integration](2026-11-03-security-integration.md)
- [Security audit and input-validation hardening](2026-11-03-security-audit.md)

### 2026-11-02

- [Canvas screen consumer integration](2026-11-02-canvas-consumer-ui.md)
- [SDK consumer integration](2026-11-02-sdk-consumer-integration.md)
- [npm SDK documentation review](2026-11-02-sdk-docs-review.md)

### 2026-11-01

- [Tile geometry and polygon rendering](2026-11-01-tilemap-geometry.md)
- [Tilemap collision and rectangle search](2026-11-01-tilemap-collision.md)
- [Tween and animation foundation](2026-11-01-tween-animation.md)

</details>

<details>
<summary>2026-10</summary>

### 2026-10-31

- [Hover, keyboard and focus](2026-10-31-ui-focus-input.md)
- [Select and native text editing](2026-10-31-native-input.md)
- [Standard Canvas input controls](2026-10-31-canvas-controls.md)

### 2026-10-30

- [Canvas scroll input](2026-10-30-scroll-input.md)
- [Core modules and host-independent Canvas UI](2026-10-30-core-host-ui.md)

</details>

## Historical paths

<details>
<summary>Five links from earlier repository layouts</summary>

These snapshots preserve the files referenced by three reports. Use the [current guides](../README.md) when building a new game.

- [Canvas scrolling](2026-10-30-scroll-input.md) — [Host boundary](https://github.com/oz-coden/Simpludify/blob/167ee44fcd5ee8ca3344e106b1fbe4e3ce07e101/docs/host-boundary.md) · [Scrolling](https://github.com/oz-coden/Simpludify/blob/167ee44fcd5ee8ca3344e106b1fbe4e3ce07e101/docs/specs/scrolling.md)
- [SDK packaging](2026-11-01-npm-packaging.md) — [Publishing](https://github.com/oz-coden/Simpludify/blob/167ee44fcd5ee8ca3344e106b1fbe4e3ce07e101/docs/specs/npm-publishing.md) · [npm setup](https://github.com/oz-coden/Simpludify/blob/167ee44fcd5ee8ca3344e106b1fbe4e3ce07e101/site/ja/npm.md)
- [Engine boundaries](2026-12-26-engine-boundaries.md) — [Pinned consumer patch](https://github.com/oz-coden/Simpludify/blob/7d14b2f1e6bc4f08ad818e5a8f2d23149878c6f6/scripts/run-to-exit-logger.patch)

</details>
