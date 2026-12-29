# Input and UI

[API index](../api.md) · Canvas and DOM controls, virtual input and pointer crossings

## Canvas UI and Pointer

`CanvasButton` and `CanvasHoldButton` accept either a string or `{ text, accessibleName? }`. Layout and paint use `text`. Give an icon a name that identifies its action and target. `setAccessibleName(name)` changes only the name. Omit the argument to resume using the current caption. Empty and whitespace-only overrides are invalid.

`CanvasVirtualList({ count, rowHeight, createRow, overscan?, nextFocusableRow? }, style?)` creates a vertical window of fixed-height rows. See [virtual lists](../specs/canvas-ui.md#virtual-lists) for ownership, Tab traversal, `getRow`, `scrollToRow` and `refresh`.

Web `context.actions(definitions, bindings?)` creates the existing ActionController with the factory's Scene and Game input. `game.actions` uses the current Scene; Runtime explicit construction is unchanged. `context.canvasUI(root, {scale?})` owns one staged Canvas tree; `game.canvasUI` configures the default Scene before run. Runtime CanvasPanel/Row/Column/Scroll/Label/Button/HoldButton (reexported by Web) expose validated style patches, text changes, visibility, enablement, node events and Scene-linked cleanup. A bounded Flex subset runs on dirty geometry/content only. UI units are host CSS pixels / UI scale, independent of Camera and DPR.

`context.pointer.events` (or current `game.pointer.events`) receives world-only PointerDown/Move/Up/Cancel/Click. Nodes receive typed Pointer events through their own events bus. Down fixes routing until release; an original ancestor scroller may claim a UI drag after cancelling the old target. World gestures remain fixed. Capture is automatic. Native transparent button mirrors supply Tab/Enter/Space with drawn focus; they do not perform pointer hit testing. DOM UI is retained. [Full contracts, examples and limits](../specs/canvas-ui.md) define clips, ordering, async button cancellation and supported accessibility scope.

Canvas panels also support `move(child, finalIndex)` without disposal and `clear()` with aggregate cleanup. `clear()` detaches the current children together before running cleanup callbacks. New children added by a callback survive the operation. A sibling awaiting cleanup is already disposed for ownership checks. CanvasUI owns logical focus and scrolled bounds; [Canvas contracts](../specs/canvas-ui.md) and [Host migration](../host-boundary.md) cover scroll range, exact text metrics, native AbortSignal compatibility and the portable CancellationSignal.

CanvasScroll supports per-node dragScroll/inertia/scrollbar/dragThreshold, direct thumbs and keyboard scrolling. [Scroll contracts](../specs/scrolling.md) cover default values, timestamps, Runtime advance(seconds), runtime mutation and cancellation. Offset-only updates now project cached layout instead of repeating Flex.

CanvasLabel accepts a string or CanvasLabelOptions with `text` and optional `role: "status" | "alert"`, or `role: "heading"` with `level: 1..6`. These creation-time text semantics add no focus/pointer ownership; Web supplies heading or atomic live-region semantics. See [semantic label text](../specs/canvas-ui.md#semantic-label-text).

## Standard Canvas value controls

Runtime/Web `CanvasCheckbox(label, {checked?, readOnly?}, style?)` and `CanvasSlider({label?, min?, max?, step?, value?, readOnly?}, style?)` return typed CanvasInputNode subclasses. Values, onChange/onCommit/onCancel, runtime range updates, read-only behavior and lifecycle are defined in [Canvas controls](../specs/canvas-controls.md). Both reuse CanvasUI focus and PointerRouting; Runtime remains Host-independent. The [settings screen](../../../examples/canvas-ui/settings-screen.ts) uses standard Runtime APIs only. `CanvasSelect(options, config?, style?)`, `CanvasTextInput(options?, style?)` and `CanvasNumberInput(options?, style?)` add accepted values, native draft sessions, focus and lifecycle cleanup. [Native editing contracts](../specs/text-input-design.md) define options, numeric parsing, keyboard operations, Host migration and unverified OS IME/mobile targets.

## Virtual pointer controls

`context.virtualInput` / `game.virtualInput` creates Scene-owned VirtualStick and VirtualButton controls using existing ActionSources. [Virtual input contracts](../specs/virtual-input.md) define fixed/floating/follow modes, relative/screen/custom activation regions, radial normalization, independent visibility/enablement, optional drag direction, hold/end/cancel callbacks and arbitration. The same PointerRouting owns Canvas UI, virtual and world gestures. Canvas UI wins first; virtual buttons override sticks; ambiguous same-priority virtual regions are rejected. Physical pointer identity never transfers when fingers cross.

## Pointer crossings

Pointer, Runtime and Web export `pointerCrossings(from, to, { axis, lines, space? })`. Pass successive snapshots from the same gesture. Use `axis: "x"` for vertical lines or `"y"` for horizontal lines. Coordinates default to `"screen"` in host CSS pixels. Choose `"world"` for world units. Lines must be finite and strictly increasing.

Results follow travel order, including reverse motion. Each crossing has the original line `index`, `pointerId`, `fraction` along the segment, interpolated `screen` and `world` points and an optional `time` in host seconds when both timestamps exist. A segment excludes its start and includes its end. A motion along a line produces no hit. Invalid coordinates, mixed pointer IDs or decreasing timestamps throw `INVALID_VALUE`. These estimates assume straight motion between samples. No events are dispatched. Discard the last sample on cancellation or release.

<!-- playground: pointer-crossings -->

```ts verify
import { pointerCrossings, screenPoint, worldPoint } from "@simpludify/web";

const from = {
  pointerId: 1,
  screen: screenPoint(0, 0),
  world: worldPoint(0, 0),
  time: 1,
};
const to = {
  pointerId: 1,
  screen: screenPoint(80, 0),
  world: worldPoint(40, 0),
  time: 1.5,
};
const [hit] = pointerCrossings(from, to, { axis: "x", lines: [40] });
console.log(hit?.world.x, hit?.time); // 20, 1.25
```

**One-dimensional crossings (unreleased).** Pointer, Runtime and Web export `axisCrossings(from, to, lines)` for positions such as lane numbers. Supply two `AxisSample` values and strictly increasing coordinates. Positions, displacement and coordinates must be finite. Optional timestamps must be finite and nondecreasing. Invalid input throws `INVALID_VALUE`.

<!-- playground: axis-crossings -->

```ts verify
// Unreleased. Use an SDK built from source when running the exported ZIP.
import { axisCrossings } from "@simpludify/runtime";

const hits = axisCrossings(
  { position: 6, time: 8000 },
  { position: 4, time: 8400 },
  [1, 2, 3, 4, 5, 6],
);
for (const hit of hits) console.log(hit.position, hit.time);
```

The example crosses 5 at 8200 ms and 4 at 8400 ms. Results exclude the start and include the end. Each `AxisCrossing` gives the crossed `position`, original zero-based `index` and segment `fraction` in travel order. It includes `time` in the supplied units only when both samples have timestamps.

## DOM UI and styling

Label(text, {muted?}) exposes setText and only updates subscribers when text changes. Button(text, handler) is a native button; the handler receives the mounted overlay's AbortSignal, aborted on unmount. It disables itself while an async handler runs and reports failures. HoldButton(text, onHold) reports a boolean held state across mouse/touch pointers and Enter/Space, including simultaneous pointers. Repeated presses do not repeat callbacks. Release, pointer cancellation, lost capture, blur, hiding and UI disposal release the relevant hold. Errors reach the UI observer. Use a separate owned ActionSource for each independently releasable control group. Panel(children, {title?,layout?,placement?}) defaults to Layout.Column and Placement.Top; Placement.Center/Bottom align an outer panel within the overlay. Row wraps and Grid auto-fits. Panels use intrinsic sizing, a 30rem maximum width, safe-area spacing and native overlay scrolling. Text is inserted with textContent. Empty overlay space passes pointer events to the world.

Theme.Dark/Light and partial tokens override typography/colors. Color tokens must be CSS colors accepted by the host browser; backgrounds apply them as background-color, so image functions are not supported. The font token accepts quoted/escaped CSS family names and fallback stacks. Unknown theme names throw INVALID_THEME; unknown token names, blank values and invalid colors or unsafe font syntax throw INVALID_THEME_TOKEN before host DOM creation. Packaged fonts use ordinary @font-face; await document.fonts.load before run when needed for first-frame font readiness. DOM layout follows browser text/font/viewport invalidation; no custom font or layout manager is required. Application token overrides must preserve accessibility. Tab/Enter/Space retain native button interaction.
