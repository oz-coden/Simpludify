# SDK 0.11 pre-release review

Baseline main [6ab6956](https://github.com/oz-coden/Simpludify/commit/6ab6956c09b6ebaefbe0ed03471a384df5b13818). Work branch `review/sdk-011`. Scope includes the 27 SDK workspaces, packaging and version selection, browser host, Playground and both documentation trees. No npm publication.

## Engine checkpoint

- Moved the internal execution driver contract from Scene to Core. Runtime obtains shared exports from Core once, retains direct Scene and Foundation imports, and no longer needs a direct Time dependency. No package names change. The four-package Core closure and the standard Web entry remain independent of this change.
- Initial paused steps now activate and capture the scene before a resume callback can run simulation. Installing a plugin cannot start a step before its teardown is registered. Installers infer the concrete engine type. Deactivation uses a stable callback list.
- A closed player stops catch-up and releases Web playback on the next clock interaction. A failed recording or player remains failed regardless of the thrown value. Because activation order affects simulation, playback now requires simulation version 2. Storage format 2 is unchanged.
- GridView uses a fixed-size structural model and its own view bounds. Unlike a tilemap copy it still reads live cells during refresh.

Seven new runtime cases failed on the previous behavior. After fixes, 71 tests passed in the six targeted suites. Fresh npm ci succeeded. Full CI and Playground review pending at this checkpoint.
