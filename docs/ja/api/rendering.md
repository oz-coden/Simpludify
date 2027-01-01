# 描画とカメラ

[API 一覧](../api.md) · 座標変換、スプライト、Tween、マスク

## カメラと座標空間

<!-- playground: 6 -->
```ts
import {
  Camera,
  createViewTransform,
  worldPoint,
  worldToScreen,
  screenToWorld,
} from "@simpludify/runtime";
const camera = new Camera({ x: 100, y: 50, zoom: 2 });
const view = createViewTransform({
  viewport: { x: 20, y: 30, width: 800, height: 450 },
  resolution: { width: 800, height: 450 },
  camera,
});
const screen = worldToScreen(view, worldPoint(500, 275));
const world = screenToWorld(view, screen);
```

`WorldPoint`、`ScreenPoint`、`PhysicalPoint`は空間タグを持っており、異なる空間同士の誤った呼び出しは型検査でエラーになります。worldPoint/screenPointは有限の座標を構築します。スクリーン単位はホストローカルのCSSピクセルであり、Viewportのx/yオフセットを含みます。LogicalResolutionは公称の表示範囲であり、バッキングバッファの寸法ではありません。Cameraのx/yは公称表示のワールド左上座標であり、zoomはその範囲の中心を基準とします。Cameraの既定値は(0,0,1)で、非有限の座標や正でないzoomは拒否されます。

`Aspect.Fit`はアスペクト比を維持して中央揃えの黒帯を付け、フィットした矩形にクリップします。`Fill`は比率を維持してViewportに合わせてクロップします。`Adaptive`はViewportのCSSサイズを論理範囲として使用します。`containsScreenPoint(view, point)`は可視クリップ境界内かを検査します。`screenToPhysical(point, dpr)`は描画ピクセルのみをスケーリングし、DPRがワールド／スクリーン変換に含まれることはありません。

`Game.camera`は変更可能です。`Game.view`は現在キャッシュされている投影を返し、worldToScreen/screenToWorldメソッドはこれを使用します。`Game.pointerToWorld({ clientX, clientY })`はホストの境界とスケーリングを考慮してWorldPointを返します。黒帯領域内のクリックを無視したい場合は`containsScreenPoint`を呼び出してください。`Game.setViewport(rect)`は固定CSS矩形を選択し、`setViewport()`はホスト全体の追従を復元します。オーバーレイはホスト全体でレスポンシブであり、Cameraの影響を受けません。

### CameraFollow

`new CameraFollow(camera, { resolution?, bounds?, responsiveness? })`は、任意のワールド空間追従を提供します。resolutionの既定値は800×450、boundsは任意のワールド矩形、responsivenessの既定値は0（即時追従）です。`follow.update(target, seconds)`は有限のx/y点を追従し、負または非有限の時間を拒否します。位置補正の後に追従させるため、Scene.onUpdateなどから呼び出してください。これは購読、Scene、ホストリソースを所有しません。

ビューの中心はターゲットに追従し、camera.zoomを使用して可視端が可能な限り境界内に収まるようクランプされます。ワールドが表示範囲より小さい場合は中央揃えされます。正のresponsivenessはシミュレーション秒あたりの指数平滑化を使用します。0は時間0の更新であっても即座にスナップします。ポインター変換が次のシミュレーションstepの前に新しくクランプされたカメラを使用する必要がある場合、zoom変更時に直ちにfollowerを更新してください。

## SpriteSheetとSpriteAnimation

[Spriteの契約と例](../specs/sprites.md)で、グリッド／名前付き／矩形の画像ソース、シミュレーション時間での再生、Renderable sourceの所有権、遅延境界検査、共有切り抜き／ソースのクリーンアップを定義しています。どちらのAPIもRuntimeおよびWebからexportされています。SpriteAnimationはRenderableを必要とし、LateUpdateで実行され、ホストタイマーや非同期Coreライフサイクルを追加することはありません。

## Tweenと表示アニメーション

[数値Tweenリファレンス](../specs/tween.md)でTween、Easing、TweenScheduler、Playback、Scene/Gameクロック、actorTween、canvasTween、sliderTweenを定義しています。すべてRuntimeおよびWebからexportされています。Renderableの描画オフセット、相対回転／拡縮、Canvas表示は、ワールド物理やFlexレイアウトから独立しています。既存のSpriteAnimationはソース／フレーム再生を担当し続けます。カスタムHostは`Scene.advancePresentation`を通じて明示的な表示秒数を供給し、Webは自動的にこれを供給します。

## ワールド空間マスクと入力元の取得

`game.setWorldMask(regions, scene?)` は矩形・円・単純多角形の和集合でワールド描画を切り抜きます。PixiのWebGLとCanvas2Dはワールドと同じカメラ変換をマスクに適用します。カメラ移動・ズーム・リサイズ・DPR変更後も、領域はワールド座標で指定できます。空配列はワールド全体を隠し、引数なしの呼び出しで解除します。準備中のSceneにはファクトリーで受け取ったSceneを渡します。

```ts verify
import {
  Actor,
  Game,
  Renderable,
  Transform,
  type WorldMaskRegion,
} from "@simpludify/web";

const game = new Game<"arena">();
game.scene("arena", ({ scene, add }) => {
  const terrain = add(new Actor());
  terrain.add(new Transform({ x: 200, y: 150 }));
  terrain.add(new Renderable({ width: 400, height: 300, color: 0x638ce6 }));
  const regions: WorldMaskRegion[] = [
    { kind: "circle", x: 140, y: 140, radius: 65 },
    { kind: "rectangle", x: 220, y: 95, width: 100, height: 90 },
    {
      kind: "polygon",
      points: [
        { x: 315, y: 215 },
        { x: 390, y: 245 },
        { x: 330, y: 280 },
      ],
    },
  ];
  game.setWorldMask(regions, scene);
});
await game.run("arena");
console.log(game.lastInputDevice ?? "入力待ち");
```

Gameが領域を検証してからコピーを描画側へ渡します。形が変わるときは新しい領域を設定してください。マスクはTilemapを含むワールド描画に適用されます。背景、DOM／Canvas UI、入力の当たり判定、シミュレーションには影響しません。保持されたSceneはマスク設定も保持します。凹多角形を使う場合も、自己交差や穴のない輪郭を指定します。レイヤー別のマスク、反転、ぼかしはこのAPIの対象外です。

読み取り専用の `game.lastInputDevice` は `ActiveInputDevice | undefined` 型で、初期値は `undefined` です。有効なキー割り当ての押下は `"keyboard"`、受理されたマウスの押下やスクロール、フォーカス中のワールド上で論理画面上8ピクセル以上の移動は `"mouse"` になります。受理されたタッチの開始は `"touch"` です。タッチ移動・終了・キャンセルでは切り替わりません。ゲームパッドは有効な割り当てがニュートラルを通過したあと、ボタンの押下またはデッドゾーン適用後の軸が0.12に達した時に `"gamepad"` になります。押し続けるだけでは更新しません。切断やフォーカス喪失で保持入力は解除され、最後の入力元は残ります。無効な割り当て、キーリピート、文字入力、プログラムによるActionとリプレイは記録しません。

## 描画前後のコールバック

`game.onBeforeRender(callback)` は投影と再描画判定の前に走ります。カメラや描画範囲の調整に使えます。`game.onAfterRender(view => …)` は描画を実行した場合だけ、使用した投影を渡して呼びます。GPU の完了は待ちません。どちらも解除関数を返します。コールバック内の描画範囲変更で再帰描画は発生しません。後から変更した場合は `requestRender()` が使えます。

シーンのコンテキストでも同じメソッドを使えます。順序は Game 前、アクティブシーン前、描画、シーン後、Game 後です。保持中の非アクティブなシーンでは休止し、破棄すると解除します。各段階の実行中に追加した関数はその段階の次回から参加し、解除は即座に反映されます。同期実行で起動やリサイズ時にも呼ばれます。例外は呼び出し元の起動・フレーム処理・明示的な描画操作に伝わります。
