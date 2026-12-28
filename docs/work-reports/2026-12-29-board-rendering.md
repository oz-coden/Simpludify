# Board rendering and SDK 0.9.0

Baseline main 4a5a36f401f1cfcb6dac058387b90a38d6e395d5. The motivating workload is a static board with pointer-driven updates. Graphics adds Box and Circle compositions without physics, Tilemap adds GridView for placement, picking and live data refresh, and Web adds RenderMode and requestRender. Frame stepping remains continuous to preserve input and timers. Demand tracking compares visual state each frame because Transform fields are mutable. Canvas UI and virtual controls retain continuous presentation.

Initial checkpoint: npm ci succeeded. Selected Graphics and Tilemap 0.2.0, Core and Web 0.9.0 and the dependent Animation, Character and Collision World patch versions with version:sdk. Unit and browser tests, distribution, integration and registry verification pending.

## Validation checkpoint

[Initial branch CI](https://github.com/oz-coden/Simpludify/actions/runs/52336113981) flagged formatting and a missing Playground key for the two API examples. Formatted both and assigned the grid-view key. Local site:build and site:check for /Simpludify/ passed (110 pages, 7553 references, 129 standalone examples, 174 Playground entries). The first local pack raced Playwright's test-results cleanup. Repacking separately succeeded. The publish dry run found 7 new versions and 20 byte-identical archives.

Local npm test passed 1065 checks. Web production build and test:build passed. The initial render-demand test passed both viewport projects. Added a further check for continuing simulation callbacks. No changes to the default renderer cadence.
