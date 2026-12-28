# Canvas UI, Flex and Pointer input

Canvas UI state, layout and routing belong to `@simpludify/runtime`; `@simpludify/web` reexports them and supplies the Pixi/browser adapters. It draws Panels, text, Buttons and HoldButtons in the same Pixi canvas as the game, above the world. The existing DOM `Panel`, `Label`, `Button`, `HoldButton`, `Layout` and `Placement` remain available. Use CanvasScroll for bounded content lists, [Checkbox/Slider](canvas-controls.md) for boolean/numeric settings, and [Select/TextInput/NumberInput](text-input-design.md) for simple forms through standard engine APIs. Web owns the native editing/selection/IME surfaces; applications do not create or manage DOM inputs. Prefer DOM UI for document layout and richer accessibility, and Canvas UI for game HUDs and settings that belong to the rendered surface. Native platform editing and its verification limits still apply.

## A title screen and Action-driven game

```ts verify
import {
  Action,
  CanvasButton,
  CanvasColumn,
  CanvasHoldButton,
  CanvasLabel,
  CanvasPanel,
  CanvasRow,
  Character,
  defineActions,
  Game,
  KeyboardBindings,
  PointerClick,
} from "@simpludify/web";

const game = new Game<"title" | "play">();
const Actions = defineActions({ Move: Action.axis2D() });
game.scene("title", ({ canvasUI }) => {
  canvasUI(
    CanvasColumn(
      [
        CanvasLabel("Ready?", { fontSize: 30 }),
        CanvasButton("Start", () => game.changeScene("play")),
      ],
      { align: "center", justify: "center", gap: 20 },
    ),
  );
});
game.scene("play", ({ actions, canvasUI, add, pointer }) => {
  const controls = actions(Actions, { Move: KeyboardBindings.WASD });
  add(Character({ movement: controls.reader(Actions.Move) }));
  const right = CanvasHoldButton("Right", (held) => {
    source.set(Actions.Move, held ? { x: 1, y: 0 } : { x: 0, y: 0 });
  });
  const source = controls.createSource(right);
  const selected = CanvasLabel("Select the field");
  canvasUI(
    CanvasColumn(
      [
        CanvasRow(
          [selected, CanvasButton("Menu", () => game.changeScene("title"))],
          {
            gap: 12,
            wrap: true,
          },
        ),
        CanvasPanel([], { grow: 1 }),
        right,
      ],
      { padding: 12, gap: 10 },
    ),
  );
  pointer.events.on(PointerClick, (event) => {
    selected.setText(
      `World ${Math.round(event.world.x)}, ${Math.round(event.world.y)}`,
    );
  });
});
await game.run("title");
```

Hold callbacks are synchronous (a returned Promise is diagnosed and its rejection is consumed); use the async CanvasButton callback for a cancellable one-shot task. Each independently releasable hold control should own its own `ActionSource`. Contributions combine with keyboard and other sources at the existing Engine input boundary, including short Button taps and normalized axes. No per-frame UI input update is required. `context.actions(definitions, bindings?)` supplies that staged Scene and the Game input; `game.actions` supplies the current Scene, including the default Scene before `run`. The explicit Runtime `new ActionController` remains the headless/multi-owner API. Do not use `game.actions` for a different staged Scene.

## Nodes and ownership

`CanvasPanel(children?, style?)`, `CanvasRow(children, style?)`, `CanvasColumn`, `CanvasLabel(text, style?)`, `CanvasButton(text, handler, style?)` and `CanvasHoldButton(text, onHold, style?)` return `CanvasNode`. A node exposes `text`, `setText`, frozen `style`, `setStyle(patch)`, `visible`, `enabled`, `busy`, `bounds`, `events`, `onDispose` and idempotent `dispose`. Panels expose a frozen `children` list, `add(...children)`, `remove(child)`, `move(child, finalIndex)` and `clear()`. Move retains identity/subscriptions; clear disposes all children even if one cleanup fails. Removal disposes that subtree; nodes cannot be reparented or reused after disposal. Additions validate ownership/cycles before mutation. Text and style setters ignore equal values. Style patches retain unspecified fields; pass a complete new node to replace a different configuration.

A Scene has one `context.canvasUI(root, { scale? })` root. Compose overlays within its tree. Before `run` the default Scene can instead use `game.canvasUI`. One Canvas UI owns its root, which owns descendants; Scene disposal releases the entire tree, events, holds, native mirrors, text textures, masks, and owner-linked ActionSources. Web button handlers receive a native AbortSignal; Runtime handlers receive an owner CancellationSignal. Canvas nodes set `busy` while pending; DOM buttons expose `aria-busy`/`aria-disabled` and guard duplicate activation while retaining existing native focus. Both reject through the Game error observer; late results after disposal do not mutate a replacement UI. Preparation is detached until the existing Scene transaction commits. Failed setup/preparation disposes the candidate and leaves the previous presentation usable.

Canvas UI requires the default `PixiRenderer` (including its Canvas2D fallback). A custom Runtime RendererPort without the Web Canvas presentation capability rejects with `RENDERER_CAPABILITY`; DOM UI still works. It is not silently drawn into a second unrelated canvas.

## Dynamic lists, scrolling and focus

`CanvasScroll(children?, style?)` is a clipped panel, vertical by default. `scroll: "horizontal" | "both"` selects other axes; choose `direction: "row"` for a horizontal row. Its viewport needs a bounded height/width or a Flex grow allocation. Children keep their content size on the scroll main axis instead of shrinking away the overflow. `scrollTo(x,y)` and `scrollBy(dx,dy)` use UI units, clamp to `maxScrollX/maxScrollY` from the last layout, and return whether the offset changed. Resize and child removal clamp offsets during the next layout. Bounds include ancestor scroll offsets and can have negative x/y; dimensions stay nonnegative.

Web normalizes wheel pixels/lines/pages and routes to the deepest movable scroller under the pointer; at an edge its ancestor can consume the wheel. Button-based scroll controls also work on touch screens. Content dragging, per-node inertia and overlay scrollbars are implemented; see [scroll contracts](scrolling.md) for ownership, cancellation and settings. Existing rectangular masks and hit tests share the same scrolled bounds. Ordinary scrolling projects the existing tree. For long lists with fixed row height use `CanvasVirtualList`.

Retain the CanvasUI returned by `canvasUI(root)`. `ui.focus(node?)` sets/clears logical focus; `ui.focusNext(reverse?)` walks available controls, including offscreen entries, and returns undefined at a boundary. Focusing an entry reveals it through scroll ancestors. Call after initial layout/run when using computed bounds. Disabling/removing focused controls or ancestors releases focus. Web synchronizes native controls and uses this traversal for Tab/Shift-Tab without trapping focus at the tree edges. Order is depth-first declaration order, including Row/Column children, recomputed after add/remove/move/clear. Containers are not Tab stops; hidden/disabled ancestry is excluded and readonly controls remain reachable. Tab on the game host enters the first available control (revealing it if needed). At the first/last control, ordinary browser traversal resumes: Shift-Tab can reach preceding DOM controls/the game host, and forward Tab reaches subsequent DOM/page controls. There is no implicit wrap or positive tabindex override. Enter/Space activation and held-key cancellation are Runtime routing behavior.

The **UI list lab** button in Canvas trail opens a [Runtime-only screen definition](../../../examples/canvas-ui/portable-screen.ts) shared with headless tests: add, select, remove, reverse, scroll and navigate without direct DOM/Pixi operations. [Host contracts and migration](../host-boundary.md) explain portable cancellation and custom presentation adapters.

## Layout contract

UI coordinates are host CSS dimensions divided by `ui.scale` (default 1). The root fills that extent unless it has explicit dimensions. Camera, world logical resolution, world Fit bars, zoom and physical DPR do not change those units. Root `scale` and resize cause relayout. All dimensions include padding; no border width is deducted. `bounds` is a frozen, root-relative logical rectangle after the last layout. Query after `await run/changeScene` or a rendered update; setters invalidate synchronously but layout is deferred until rendering or the next pointer hit-test flush.

| Style                                    | Meaning / default                                                                                                                                          |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| direction                                | `column`; Row/Column factories set the corresponding direction                                                                                             |
| width, height                            | nonnegative finite units, or percentage strings relative to the parent's content extent; omitted means intrinsic main size / stretched cross size          |
| minWidth, maxWidth, minHeight, maxHeight | optional finite nonnegative units or percentages of parent content; clamp preferred size and participate in grow/shrink freezing; conflicting minimum wins |
| textWrap                                 | true; wrap Label/Button/HoldButton text at allocated width minus padding; false preserves explicit lines only                                              |
| padding, gap                             | uniform nonnegative units; default 0                                                                                                                       |
| grow, shrink                             | 0 and 1; free space proportional to grow, deficit proportional to shrink × basis; zero-sized items freeze during shrink redistribution                     |
| align, alignSelf                         | cross-axis `start`, `center`, `end`, `stretch`; parent default stretch; optional child override                                                            |
| justify                                  | main-axis `start`, `center`, `end`, `space-between`, `space-around`; default start                                                                         |
| wrap                                     | explicit boolean, default false; greedy lines before flex distribution; line cross size is its largest item, line gap uses gap                             |
| scroll                                   | optional vertical/horizontal/both overflow; retains main-axis content and clips descendants                                                                |
| clip                                     | rectangular clip for self and descendants; default false                                                                                                   |
| pointerEvents                            | `children` (empty space passes through), `auto` (self blocks/receives), `none` (exclude subtree); buttons and CanvasScroll default auto                    |
| hoverEffect                              | `auto` (interactive controls only), `none`, or `highlight` (explicit container opt-in); paint only, independent of PointerEnter/Leave                      |
| background, color                        | optional background and text RGB integers 0..0xffffff; text default 0xeff7f6                                                                               |
| fontSize, fontFamily                     | positive units / CSS font family; default 18 / system-ui, sans-serif                                                                                       |
| radius                                   | nonnegative background corner radius, default 6; hit regions stay rectangular                                                                              |

Numeric/percentage sizes resolve before flexible distribution. Percentage values are ignored during intrinsic measurement (the child's content still contributes), then resolve against the allocated parent content box. Avoid cyclic intrinsic/percentage dependencies; use an explicit parent size for percentage children. Min/max constrain border-box sizes before line selection and during flexible distribution. An item reaching a bound freezes and the remaining free space/deficit is redistributed using original bases. A conflicting minimum wins, including mixed absolute/percentage constraints resolved after resize. Zero is valid; negative, nonfinite and malformed dimensions reject with INVALID_UI. If minima cannot fit, overflow is retained rather than violating the constraints. The subset has no CSS basis, margins, order/reverse, align-content, absolute positioning or Grid. Flex `wrap` wraps **nodes**; `textWrap` independently wraps text and defaults to true. Nested rows and columns derive auto height from text remeasured after final horizontal allocation. Intrinsic text with no explicit width fits the available width even with `align: "start"`. Explicit heights and maxHeight can clip text; leave height omitted for content-driven buttons. Oversized children can overflow if shrink is zero or their content cannot fit; use `clip` deliberately. A maximum nesting depth of 64 is enforced during layout; all computed boxes must be finite.

A geometry or intrinsic text change inside a panel with numeric width and height can reflow just the nearest such ancestor using its allocated box. Structural or visibility changes, global font changes, UI scale and edits with no safe boundary reflow the root. A host resize can reuse layout if each changed axis is fixed and has no percentage limits. The viewport clip still changes. Flex records base rectangles and computes scroll ranges while placing children. Only branches with existing scroll or presentation offsets need a projection pass after reflow. A leaf with numeric width and height can change text without reflow. Its drawing, wrapping, clipping and accessible name still update. Hover, press and focus paint changes are scoped to changed subtrees. Moving a subtree also updates its projected positions. A Web mount reconciles the whole tree on root layout or changes to layer membership, when native editors need replacement or revised occlusion, or when a cache lease may change. Load custom browser fonts before creating the tree (for example await `document.fonts.load` in Scene setup); automatic web-font cache invalidation is not provided. Text metrics are cached, native labels update only on changes, and unchanged frames skip UI layout **and** visual tree synchronization. Explicit clipping uses Pixi masks; ordinary full-host UI does not allocate a full-screen mask per node. [Measurements](../../benchmarks/canvas-ui-performance.md) distinguish model, routing, synchronization and GPU rendering.

Flex records input order and packs bounds during arrangement. Offset branches use their final projected rectangles. Initial work and storage are linear in mounted nodes. A pick or Tab after layout can query the index immediately. Only membership or order changes require collecting a new order on ordinary screens. Point queries skip groups outside the pointer, then test actual clips and eligibility in reverse paint order. Tab starts near the current control and skips unavailable candidates. Overlapping groups and long runs of unavailable controls can still require linear work.

Changes to local hit eligibility are batched until the next point query. Sparse changes refit affected ranges. A large batch can refit the entire index once. Ancestor eligibility is checked on the candidate path.

`ui.diagnostics.regionLayouts` counts local arrangements within `layouts`. `ui.diagnostics` separates `indexBuilds` and `indexVisits` (collection and bounds maintenance) from `hitTests` (queries), `hitVisits` (groups and entries tested), `focusVisits` (new Tab candidates) and `projectionVisits` (nodes projected). `PixiRenderer.canvasDiagnostics` reports `fullSyncs` and `syncVisits` (boxes delivered to paint and the semantic mirror, counted once). These counters describe CPU work and exclude GPU draw time.

## Responsive text and size constraints

```ts verify
import {
  CanvasButton,
  CanvasColumn,
  CanvasLabel,
  CanvasPanel,
} from "@simpludify/web";
const panel = CanvasPanel(
  [
    CanvasColumn(
      [
        CanvasLabel("Status / 現在の状態\n明示的な改行も保持します。"),
        CanvasButton("Continue / 次のステージへ進む", () => {}, {
          width: "100%",
          minWidth: 120,
          maxWidth: 360,
          minHeight: 48,
        }),
      ],
      { gap: 12 },
    ),
  ],
  { width: "80%", minWidth: 200, maxWidth: 600, minHeight: 80, padding: 16 },
);
console.log(panel);
```

Sizes include padding. Percentages use the parent's content box (root percentages use the host UI extent); minima can deliberately exceed it. Constraints apply on both axes, stretch and each wrap line. Percentage constraints do not contribute a circular intrinsic size; supply a definite parent extent when using percentages on that axis.

Text preserves explicit newlines (CRLF/CR normalize to LF), empty lines and whitespace within an unwrapped line. Soft-wrap boundary spaces are omitted. `Intl.Segmenter` word/grapheme boundaries preserve emoji ZWJ sequences, skin tones, flags and combining marks. English prefers word boundaries; long words/URLs fall back to grapheme boundaries. Japanese can break between characters, with common opening/closing brackets, punctuation and small kana kept off inappropriate line edges when a fitting alternative exists. This is best-effort UI line breaking, not full UAX #14/JIS typesetting, hyphenation, bidi layout or locale-specific typography. A single grapheme or an impossible punctuation pair can exceed a very narrow content width; paint is clipped to the node's box in that case.

Measurement uses complete substrings with the same Pixi font family/size and explicit line string as the rendered Text. Pixi's separate automatic wrapper stays disabled. Final width, padding, text, font, textWrap, constraints, UI scale and host size determine remeasurement. Each live text node keeps at most eight width-specific results; content/font changes replace that cache and Scene disposal clears it. Unchanged frames do no layout, measurement or visual sync. Paint-only changes reuse metrics. Fonts must finish loading before creating the tree; automatic invalidation after an external web-font load remains deferred.

## Pointer events and ownership

`PointerDown`, `PointerMove`, `PointerUp`, `PointerCancel`, `PointerEnter`, `PointerLeave` and `PointerClick` are typed EventBus tokens. Subscribe on `node.events` for UI, or `context.pointer.events` / current `game.pointer.events` for world input. Subscriptions on those buses are released with their owners. Handlers are synchronous, as in Runtime EventBus; CanvasButton's callback is the separately owned async convenience API.

Payloads are snapshots: `pointerId`, `pointerType`, `button`, `buttons`, `screen`, `world`, `inside`. Screen is host CSS coordinates; world uses the current Camera/ViewTransform at that DOM event. No DOM event or mutable device state is retained. `inside` means the captured UI target's current clipped hit rectangle, or the world view clip. The UI's logical coordinate is screen / ui.scale. World callbacks are input delivery, not simulation updates: set an ActionSource or queue a command when deterministic step timing matters. Replay records Actions, not pointer coordinates or UI events.

The one Game-owned capture-phase DOM adapter routes these events. UI Pixi containers have `eventMode = none`, avoiding duplicate Pixi/DOM dispatch or reliance on a later window bubbling listener. Don't attach another raw DOM handler to implement the same game operation; migrate that handler to the Scene pointer channel. Existing DOM UI keeps its native events and has priority wherever it covers the canvas.

- Hit testing follows the same depth-first paint order (later siblings/descendants win), enabled/visible ancestry and rectangular clips. There is no bubbling between Canvas nodes. A label/panel receiving events needs pointerEvents auto. No Actor/collider hit-test subscription is implicit: world events provide already converted world coordinates for game-specific selection.
- Down locks the UI target or world channel, with one deliberate UI-only exception: an eligible original ancestor scroller can claim a threshold-crossing content drag after cancelling the old target. Capture is automatic; dragging outside UI keeps that target. A HoldButton stays held until up/cancel, even outside. Click/activation requires primary-button down and up inside the original target. Secondary mouse buttons can deliver Down/Move/Up but do not hold/activate buttons.
- World downs outside `view.clip` are ignored; UI in Fit bars remains interactive. UI will not steal an already-started world gesture. World clicks require release inside the view clip. Each pointer is independent.
- Cancel/lost capture, window blur, hidden document, disable, removal, Scene replacement and Game disposal release relevant holds. Invalidated gesture IDs remain suppressed until their physical up/cancel or a fresh down, preventing a transfer into a new Scene. Removing a UI never turns its pending drag into a world drag. [Scroll contracts](scrolling.md) specify content/thumb arbitration and momentum. Terminal disposal clears all routing state.
- If release arrives at a new position, the final move runs before release. A failing final move cancels the original capture and reports the error. Switching Scene during delivery stops subsequent clicks and activation on the outgoing UI. A new capture with the same ID survives the previous release.
- The router accepts key presses only for available interactive controls in the attached UI with `pointerEvents: "auto"`. A failed subscription to a disposed replacement leaves the active route intact. Use `reset()` to detach for reuse. `dispose()` is terminal.
- Move/hover without a held gesture goes to the current hit. Enter/Leave are per UI target, without bubbling. Layout changes affect the next hit test; hover is not synthesized continuously while the device is stationary. Moving UI under a held pointer changes inside/click eligibility, but not ownership.
- UI/world events are live while simulation is paused. `game.pause/resume` release gestures/keyboard holds; Engine state changes silently clear Action contributions and pending edges. A held control must be released/repressed to contribute again. Direct Runtime pause/resume still has its documented silent reset; Web release is additional host cleanup.

## Keyboard and accessibility scope

`CanvasButton` and `CanvasHoldButton` accept either a string or `{ text, accessibleName? }`. Layout and paint use `text`. Give an icon a name that identifies its action and target. `setAccessibleName(name)` changes only the name. Omit the argument to resume using the current caption. Empty and whitespace-only overrides are invalid.

Web updates the matching native button in place. Changing the name alone preserves focus without requesting a layout or repaint.

Rendered buttons have native, invisible, pointer-transparent button mirrors using the same resolved/clipped bounds, name, busy/disabled/held state and tree order. Tab/Shift-Tab focus them; Canvas draws a gold focus ring. Enter/Space press/release the focused control; autorepeat does not create repeated presses and an unmatched keyup cannot activate. Blur releases keyboard holds. Invisible/clipped/disabled controls are excluded or disabled in the native mirror; Runtime traversal can reveal offscreen entries in a scroll container. Native input/select fields use their existing [editing sessions](text-input-design.md).

Only mounted presentations listen for host focus events. Native editors are clipped against later interactive surfaces and scrollbar tracks in paint order. Uncovering a fully covered editor restores its availability even if the editor itself has not changed.

Logical UI focus, native DOM focus, pointer gesture ownership and gameplay keyboard state are separate. Clicking a Canvas Button/Checkbox/Slider or dragging/wheeling a scroller preserves held gameplay keys. A pointer gesture retains a compatible engine button's existing DOM focus; it can grant game-surface focus from outside/editor focus. An explicit world click selects the game host, restoring its full bindings (including Enter/Space) without clearing unrelated held keys. A logical focus change is mirrored once, rather than recapturing DOM focus on every hover/value repaint. Reordering moves native siblings around the active editor without detaching it, preserving selection/composition.

| Focus/operation                                                               | Keyboard priority                                                      |
| ----------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Game host                                                                     | Active Action bindings; Tab is browser/UI traversal                    |
| Engine DOM/Canvas Button, HoldButton, Checkbox                                | Enter/Space activate UI; other accepted gameplay keys remain available |
| Focused Canvas Slider                                                         | Slider commands win; unrelated gameplay keys remain available          |
| Focused control inside Scroll                                                 | Ancestor navigation commands win when they move the scroller           |
| Native TextInput/NumberInput/Select, contenteditable, unmanaged native button | Native control owns keys; browser gameplay source is cleared           |
| IME composition/process-key events                                            | Native editing only; no gameplay contribution                          |

Consumed/default-prevented keydown is not also delivered to gameplay. This includes control-specific commands and scroll navigation; no global arrow/letter blacklist is imposed. Capturing keyup releases browser state even if a control stops propagation. Editor entry, outside focus, window blur, hiding and Scene/Game changes release held input. After an editor/blur clear, physically held autorepeat does not restore movement; release and press again. Enter/Escape accepts/cancels a text transaction **while retaining editor focus**. Tab to an engine button permits gameplay again without clicking the world. A focused busy Canvas Button leaves Runtime focus/Tab order; Web hands its native focus to the game host before disabling the mirror, preserving unrelated held game keys. Settling does not steal focus back. Pending DOM buttons instead retain their current native focus using guarded aria-disabled semantics. Independent touch/program Action sources retain their existing ownership semantics.

Noninteractive Panel/Row/Column/Scroll backgrounds do not brighten by default. `hoverEffect: "highlight"` explicitly opts a custom pointer panel into the highlight; `"none"` suppresses a control's highlight. Neither changes hit tests, PointerEnter/Leave delivery, interactivity or Tab order. Use `pointerEvents: "auto"` separately when a panel should receive pointer events.

A native accessibility activation invokes Button callbacks. Since v0.1.3, CanvasLabel text is mirrored in reading order, with optional heading/status/alert semantics. Panels are not a general semantic document and HoldButton is not a universal assistive-technology gesture replacement. No actual screen-reader/OS IME/physical mobile conformance is claimed. Use DOM UI for those richer requirements. Focus is released when a Scene UI is removed; the application/browser chooses the next focus, and the engine does not trap Tab.

Run [Canvas trail](../../../examples/canvas-ui/README.md) for the complete Sprite/Tilemap/Collision/HUD/input/Scene integration example. [Implementation and validation](../../archive/canvas-ui-implementation.md) records actual gates and limitations.

[Touch dragging, inertia, overlay scrollbars and dynamic policy](scrolling.md) document the current portable scrolling API. [Measured projection costs](../../benchmarks/scroll-performance.md) separate layout work from actual renderer performance.

## Layout-owned world viewport (since v0.1.2)

The Web-only `game.bindViewport(ui, region)` uses a dedicated unscrolled Canvas layout slot as the world viewport. It resolves Flex geometry before rendering and pointer conversion, follows UI scale and host resize, and releases with the UI/region. A `pointerEvents: "none"` slot remains a visible world region; input transparency does not hide it. Hidden/disabled/empty slots clip world rendering and pointer input. Existing `setViewport` is the manual fallback after unbinding. See the [SDK integration lab](../../../examples/sdk-integration/README.md) for complete ownership, empty-region and replacement semantics. This helper is unavailable in immutable npm v0.1.1.

## Semantic label text (since v0.1.3)

Web mirrors CanvasLabel text in tree reading order alongside the existing interactive controls. Labels add no Tab stops and never own pointer input. Hidden/disposed labels are removed; zero-opacity text is excluded. Scroll-clipped label text remains available for semantic reading. Text updates and sibling reorder preserve the active native editor and its selection/composition session. This is an accessibility-tree contract, not certification for a physical screen reader. Labels are ordinary text by default. For document headings or concise state/error announcements use the options form:

```ts
CanvasLabel({ text: "Plan", role: "heading", level: 2 });
const status = CanvasLabel({ text: "Ready", role: "status" });
const error = CanvasLabel({ text: "", role: "alert" });
```

Headings require level 1–6. Status/alert mirror polite/assertive atomic live regions; keep the node mounted and update its text rather than recreating it. These creation-time semantics do not add Tab stops or change layout. Do not mark every simulation tick or log row as a live region: excessive announcements obscure useful state changes. Actual speech delivery/timing depends on the browser and assistive technology and is not certified by DOM attribute tests.

Published 0.1.2 mirrors interactive controls only. Full Canvas consumers need v0.1.3 or later for semantic label text. Keep document titles/language and mount sizing in the host document.

After the first Host layout, explicit focus and traversal also resolve pending layout mutations using that Host's last text metrics. A newly added or newly visible input can receive focus immediately; callers do not need a frame callback solely to acquire nonzero bounds. Ownership, visibility and permanent clipping restrictions still apply. This correction is included in v0.1.3 alongside label semantics.


## Virtual lists

Use `CanvasVirtualList(options, style?)` for a vertical list with fixed-height slots. This Runtime factory is also exported from Web. Attach the resulting panel as a root or a child. The model owns only the current window. Ordinary `CanvasScroll` retains all rows and suits variable-height forms or content that must remain present in the accessibility tree.

<!-- playground: 4 -->
```ts verify
import { CanvasButton, CanvasVirtualList } from "@simpludify/runtime";

let selected = -1;
const list = CanvasVirtualList(
  {
    count: 100_000,
    rowHeight: 36,
    overscan: 2,
    createRow: (index) =>
      CanvasButton(
        String(index + 1),
        () => {
          selected = index;
        },
        { padding: 4 },
      ),
  },
  { width: 240, height: 180, gap: 2 },
);

export const inventory = { list, selection: () => selected };
```

- `count` is a nonnegative safe integer. `rowHeight` must be finite and positive in UI units. `overscan` adds whole rows on each side and defaults to 1. Use a bounded viewport. Both axes default to 100%. The list controls each row's position, content width and height. Use normal Flex inside a row. `gap` and `padding` belong to the list. Content must fit in the slot or use a clipped panel. Horizontal scrolling, wrapping and other justification modes are unsupported.
- `createRow(index)` runs synchronously with a zero-based index and must return a fresh unowned tree. Build the row without mutating the mounted UI. A retained index keeps its row. Eviction disposes the entire row, cancels its pending operations and removes its semantic mirror. Keep persistent values in the data model. The list does not recycle a pressed control for a different row.
- `list.children` contains mounted rows in index order. `list.getRow(i)` returns undefined for an unmounted row. After initial layout use `list.scrollToRow(i)` to align a valid row at the top, clamped at the end. Inspect the new window after the next layout. `list.refresh(count?)` discards current rows and rereads data at the next layout. `list.clear()` sets the count to zero. Edit the data instead of using `add`, `move` or `remove` on this panel.
- Tab and Shift-Tab follow logical row and child order. The search may mount one extra row and reveal the selected control. For display-only lists set `nextFocusableRow: () => undefined`. For sparse data, `nextFocusableRow(from, reverse)` returns the nearest candidate index including `from` in the requested direction, or undefined at the boundary. The engine still checks the actual row. The default may inspect every skipped row. Only mounted rows have DOM semantics.
- A window change is structural. It can reflow and synchronize the current mounted tree, including other panels. A jump does not instantiate intermediate rows. Work depends on the viewport, overscan, row complexity and other mounted UI. Use `node scripts/benchmark-windowed-ui.mjs` in a clean checkout to measure the model.

## Paint culling and scroll-screen caching

Web releases the Pixi objects of fully clipped nodes. Ordinary screens retain their semantic controls and labels. Revealed items rejoin the original paint order. `PixiRenderer.canvasDiagnostics.visibleNodes` counts paint-visible entries separately from model nodes. Bounded WebGL scroll screens automatically cache their composed UI until changes; Canvas2D and ordinary non-scroll HUDs draw directly. The cache follows renderer DPR and UI scale, and is skipped above a 4096-physical-pixel host edge. No game configuration is needed.

Disabling or disposing the UI returns its intact texture lease to Pixi's pool for reuse. Idle pool backing is not a live Scene allocation; the renderer releases its managed GPU data at Game disposal. Do not unload only a pooled texture source: its cached framebuffer must remain synchronized. No application or global pool clearing is required.

## Update the caption and accessible name independently

Press the arrow to change its destination. The third press restores the caption as the accessible name.

```ts verify
import { CanvasButton, CanvasColumn, CanvasLabel, Game } from "@simpludify/web";

const game = new Game();
let step = 1;
const current = CanvasLabel("Step 1");
const next = CanvasButton({ text: "→", accessibleName: "Go to step 2" }, () => {
  step = step === 4 ? 1 : step + 1;
  current.setText(`Step ${step}`);
  next.setText(step === 4 ? "Restart" : "→");
  next.setAccessibleName(step === 4 ? undefined : `Go to step ${step + 1}`);
});
game.canvasUI(CanvasColumn([current, next], { padding: 32, gap: 12 }));
await game.run();
```
