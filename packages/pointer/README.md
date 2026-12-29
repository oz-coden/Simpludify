# @simpludify/pointer

Pointer routing and gesture arbitration across canvas UI and scene targets. Experimental v0.1.4.

Use `pointerCrossings(previous, current, { axis: "x", lines: [40, 80] })` with consecutive snapshots from one pointer. Results include both coordinate spaces and an estimated time in seconds when both samples have a timestamp. The helper only computes intersections and leaves event delivery to the caller.

The unreleased source build also exports `axisCrossings({ position: 0, time: 1 }, { position: 8, time: 2 }, [4])` for one-dimensional motion. The crossing at 4 has time 1.5 in the supplied units.

```sh
npm install @simpludify/pointer@0.1.4
```

The command targets the matching release. For development builds use the [source workspace and SDK archive instructions](https://github.com/oz-coden/Simpludify/blob/main/docs/en/npm.md).

[Package guide](https://github.com/oz-coden/Simpludify/blob/main/docs/en/specs/packages.md) · [API](https://github.com/oz-coden/Simpludify/blob/main/docs/en/api.md) · MIT
