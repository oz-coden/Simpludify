# 入力と UI

[API 一覧](../api.md) · Canvas と DOM、仮想入力、ポインターの通過時刻

## Canvas UIとPointer

`CanvasButton` と `CanvasHoldButton` は文字列または `{ text, accessibleName? }` を受け取ります。表示と計測には `text` を使います。記号だけでは意味が伝わりにくい場合に、操作と対象を示す名前を指定します。`setAccessibleName(name)` は名前だけを変更します。引数を省くと現在の表示文字に戻ります。空文字と空白だけの名前は指定できません。

`CanvasVirtualList({ count, rowHeight, createRow, overscan?, nextFocusableRow? }, style?)` は固定行高の縦リストを作ります。行の寿命、Tab移動、`getRow`、`scrollToRow`、`refresh` は[仮想リスト](../specs/canvas-ui.md#仮想リスト)を参照してください。

Webの`context.actions(definitions, bindings?)`は、factoryのSceneとGame入力を使用してActionControllerを作成します。`game.actions`は現在のSceneを使用します。Runtimeの明示的な構築も変更ありません。`context.canvasUI(root, { scale? })`はステージされた単一のCanvasツリーを所有し、`game.canvasUI`はrunの前に既定のSceneを設定します。RuntimeのCanvasPanel / Row / Column / Scroll / Label / Button / HoldButton（Webによって再export）は、検証済みのスタイル変更、テキスト変更、可視性、有効化、ノードイベント、およびScene連動のクリーンアップを公開します。有界なFlexサブセットがダーティな幾何形状／コンテンツでのみ実行されます。UI単位はホストCSSピクセル / UI scaleであり、CameraやDPRから独立しています。

`context.pointer.events`（または現在の`game.pointer.events`）は、ワールド専用のPointerDown / Move / Up / Cancel / Clickを受信します。ノードは自身のイベントバスを通じて型付けされたPointerイベントを受信します。Downによって解放までのルーティングが固定されます。元の祖先スクローラーは、以前のターゲットをキャンセルした後にUIドラッグを要求できます。ワールドジェスチャーは固定されたままです。キャプチャは自動です。ネイティブの透明なボタンミラーが描画フォーカス付きでTab/Enter/Spaceを提供します。これらはポインターのヒットテストを実行しません。DOM UIも維持されます。[完全な契約・例・制約](../specs/canvas-ui.md)を参照してください。

Canvasパネルは、破棄を伴わない`move(child, finalIndex)`および集約クリーンアップを伴う`clear()`もサポートします。`clear()` は呼び出し時の子を一括で切り離してからクリーンアップを実行します。破棄待ちの子は再利用できません。コールバック内で新たに追加した子は残ります。CanvasUIは論理フォーカスとスクロール境界を所有します。[Canvas契約](../specs/canvas-ui.md)および[Host境界](../host-boundary.md)でスクロール範囲、厳密なテキストメトリクス、ネイティブAbortSignal互換性、移植可能なCancellationSignalを扱っています。

CanvasScrollはノードごとのdragScroll/inertia/scrollbar/dragThreshold、直接のつまみ操作、キーボードスクロールをサポートします。[スクロール契約](../specs/scrolling.md)で既定値、タイムスタンプ、Runtimeのadvance(seconds)、実行時変更、キャンセルを扱っています。オフセットのみの更新はFlexを繰り返さずにキャッシュされたレイアウトを投影します。

CanvasLabelは文字列またはCanvasLabelOptions（textと任意の`role: "status" | "alert"`、または`role: "heading"`と`level: 1..6`）を受け取ります。これらの作成時テキストセマンティクスはフォーカス／ポインター所有権を追加せず、Webが見出しやアトミックライブ領域のセマンティクスを供給します。[セマンティックLabelテキスト](../specs/canvas-ui.md#sdk-013の入力改善)を参照してください。

## 標準Canvas値コントロール

Runtime/Webの`CanvasCheckbox(label, { checked?, readOnly? }, style?)`および`CanvasSlider({ label?, min?, max?, step?, value?, readOnly? }, style?)`は型付けされたCanvasInputNodeサブクラスを返します。値、onChange/onCommit/onCancel、実行時範囲更新、読み取り専用の挙動、ライフサイクルは[Canvasコントロール](../specs/canvas-controls.md)で定義されています。どちらもCanvasUIのフォーカスとPointerRoutingを再利用し、RuntimeはHostから独立しています。`CanvasSelect(options, config?, style?)`、`CanvasTextInput(options?, style?)`、`CanvasNumberInput(options?, style?)`は受け入れ値、ネイティブドラフトセッション、フォーカス、ライフサイクルのクリーンアップを追加します。[ネイティブ文字編集契約](../specs/text-input-design.md)でオプション、数値解析、キーボード操作、Host移行を定義しています。

## 仮想ポインターコントロール

`context.virtualInput` / `game.virtualInput`は、既存のActionSourceを使用してScene所有のVirtualStickおよびVirtualButtonコントロールを作成します。[仮想入力の契約](../specs/virtual-input.md)で固定・浮動・追従モード、相対／画面／カスタムの有効化領域、放射状の正規化、独立した可視性／有効性、任意のドラッグ方向、hold/end/cancelコールバック、調停を定義しています。同一のPointerRoutingがCanvas UI、仮想コントロール、ワールドジェスチャーを所有します。Canvas UIが最優先され、仮想ボタンはスティックを上書きし、同じ優先度の曖昧な仮想領域は拒否されます。指が交差しても物理ポインターの同一性が入れ替わることはありません。

## ポインターの通過位置と時刻

Pointer、Runtime、Web の `pointerCrossings(from, to, { axis, lines, space? })` に、同じ操作中の連続した 2 点を渡します。縦線には `axis: "x"`、横線には `"y"` を指定します。標準の `"screen"` はホスト内の CSS ピクセル、`"world"` はワールド座標です。`lines` は有限な座標を小さい順に重複なく並べます。

逆向きに動かした場合も通過順に返します。各要素は元の線の `index`、`pointerId`、線分上の割合 `fraction`、補間した `screen` と `world` を持ち、両端に時刻があればホストの秒数 `time` も含みます。始点を除いて終点を含め、線上に沿った移動は数えません。座標が不正な場合、ポインター ID が異なる場合や時刻が逆行する場合は `INVALID_VALUE` になります。2 点間を直線と仮定した推定で、イベントの発行は行いません。操作をキャンセルしたときや指を離したときは前回の点を破棄します。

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

**1次元の通過判定（未リリース）**　レーン番号などの移動には Pointer、Runtime、Web の `axisCrossings(from, to, lines)` を使えます。2つの `AxisSample` と、昇順で重複のない通過位置の配列を渡します。位置と移動量は有限値、任意の時刻は前後で逆転しない有限値とし、不正な入力では `INVALID_VALUE` を送出します。

<!-- playground: axis-crossings -->

```ts verify
// 未リリースのため、ZIP で動かす場合はソースからビルドした SDK を使います。
import { axisCrossings } from "@simpludify/runtime";

const hits = axisCrossings(
  { position: 6, time: 8000 },
  { position: 4, time: 8400 },
  [1, 2, 3, 4, 5, 6],
);
for (const hit of hits) console.log(hit.position, hit.time);
```

この例では 8200 ms に位置 5、8400 ms に位置 4 を通過します。始点を除き、終点を含めます。`AxisCrossing` は移動順に並び、通過位置 `position`、元の配列での添字 `index`（0始まり）、区間内の割合 `fraction` を返します。両方の点に時刻がある場合だけ、入力と同じ単位の `time` が付きます。

## DOM UIとスタイリング

`Label(text, { muted? })`はsetTextを公開し、テキストが変更されたときのみ購読者を更新します。`Button(text, handler)`はネイティブボタンであり、ハンドラはマウント解除時に中断されるAbortSignalを受け取ります。非同期ハンドラの実行中は自身を無効化し、失敗を報告します。`HoldButton(text, onHold)`はマウス／タッチポインターおよびEnter/Spaceにわたるブール値の保持状態を報告し、同時ポインターにも対応します。押し続けによる重複コールバックは発生しません。解放、ポインターキャンセル、キャプチャ喪失、blur、非表示、UI破棄によって関連する保持が解放されます。独立して解放可能なコントロールグループごとに個別のActionSourceを使用してください。`Panel(children, { title?, layout?, placement? })`は既定でLayout.ColumnとPlacement.Topを使用します。Rowは折り返し、Gridは自動配置します。パネルは内在サイズ、最大幅30rem、セーフエリアの間隔、ネイティブオーバーレイのスクロールを使用します。テキストはtextContentで挿入されます。空のオーバーレイ領域はポインターイベントをワールドへ通過させます。

`Theme.Dark/Light`と部分的なtokensでタイポグラフィと色を上書きできます。色トークンはホストブラウザが受け入れるCSS色でなければなりません。背景はbackground-colorとして適用されるため、画像関数はサポートされません。フォントトークンは引用符／エスケープされたCSSファミリ名とフォールバックスタックを受け入れます。不明なテーマ名は`INVALID_THEME`、不明なトークン名、空の値、不正な色または安全でないフォント構文はホストDOM作成前に`INVALID_THEME_TOKEN`をスローします。パッケージ化されたフォントには通常の@font-faceを使用します。Tab/Enter/Spaceはネイティブボタン操作を保持します。
