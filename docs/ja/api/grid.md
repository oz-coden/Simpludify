# 盤面と地形

[API 一覧](../api.md) · Grid、GridView の部分更新、Tilemap、タイルの座標変換

## 2次元固定サイズデータ（Grid）

`Grid<T>`は`new Grid(width,height,initial)`、`Grid.generate(width,height,(x,y)=>value)`、読み取り専用のwidth/height、`inBounds`、厳密な`get`/`set`、`fill`、`forEach`、`forEachRect`を提供します。Engine・ライフサイクル・描画から独立し、所有権を持たずに参照を保持し、内部的には行優先の非公開Arrayを使用します。初期値の共有、範囲外エラー、走査順序、サイズ上限については[Gridの契約と例](../specs/grid.md)を参照してください。

Grid 0.2.0 から、範囲外を許容する `tryGet` と、条件が確定した時点で走査を終える `some`、`every`、`find` が使えます。

## 図形、グリッド、必要時の描画

Graphics の Box と Circle は中心座標を指定する図形です。幅、高さ、半径は正のワールド単位です。戻り値の Actor は transform と visual を持ち、当たり判定は必要に応じて追加します。固定の `width`、`height` と `get(x, y)` を持つ `GridSource<T>` を渡せます。Tilemap と GeometryTilemap は生成時に値をコピーします。Tilemap の GridView は行順に各マスの表示を一度作ります。第4引数は原点の移動量です。pick はワールド座標からマスを返し、範囲外は undefined です。データ変更後は refresh で現在値を反映します。自動監視や Actor の破棄は行いません。

1マスの変更には `refreshAt(x, y, update)`、複数マスにはグリッド座標 `{ x, y }` の反復可能な列を渡す `refreshCells(cells, update)` を使います。コールバックは全件更新の `refresh(update)` と共通の `update(view, value, x, y)` です。指定順に1回ずつ読み取り、重複もそのまま処理します。不正な座標ではそのマスを読み取る前に例外が発生し、反映済みの更新は残ります。変更箇所が不明なときは全件更新を使います。

Web は既定で連続描画します。必要時描画では各フレームで図形の変更、座標、カメラ、タイル、Actor の増減を確認します。入力、シミュレーション、タイマー、アニメーションは継続します。Canvas UI と仮想入力の使用中は連続描画します。独自の描画データが変わったら game.requestRender() を呼びます。複数の要求は次の可視フレームでまとめて処理します。リサイズ、シーンの有効化や読み込み完了でも描画します。変化が多い場面では状態比較の負担が増える場合があります。

<!-- playground: grid-view -->

```ts verify
import {
  Box,
  Circle,
  Game,
  Grid,
  GridView,
  PointerDown,
  TileGeometry,
} from "@simpludify/web";

const game = new Game({ renderMode: "on-demand" });
const cells = new Grid(8, 8, false);
const board = new GridView(
  cells,
  TileGeometry.square({ width: 48 }),
  ({ x, y }) => {
    game.add(Box({ x, y, width: 46, height: 46, color: 0x288269 }));
    return game.add(Circle({ x, y, radius: 18, visible: false }));
  },
);
game.pointer.events.on(PointerDown, ({ world, inside, button }) => {
  const tile = board.pick(world);
  if (!inside || button !== 0 || !tile) return;
  cells.set(tile.x, tile.y, true);
  board.refreshAt(tile.x, tile.y, (disc, value) => {
    disc.visual.visible = value;
  });
});
await game.run();
```

## イベント駆動の盤面（未リリース）

静止する盤面では、ソース版で `new Game({ renderMode: RenderMode.EventDriven })` を指定できます。`run()` で初回描画を終えると、待機中の Game はフレームを要求しません。停止の対象は Game の更新ループです。PixiJS の共有 Ticker は描画資源の管理などのために動作することがあります。ゲーム領域のキー、ポインター、ホイール、フォーカス、フォーム操作を次の可視フレームでまとめ、経過時間 0 秒で入力とシミュレーションを 1 回更新します。その後の描画判定は必要時描画と同じです。ポインターのコールバックは個々のイベントを受け取ります。フォーカス移動でも更新が起きるため、手を進める処理は入力に結び付けてください。

外部から Actor、タイル、カメラを変更したら `game.requestRender()` を呼びます。複数回呼んでも描画は 1 回で、シミュレーションは進みません。同じフレームに入力があれば更新も行います。リサイズ、素材の読み込み完了、ページの再表示でも画面を更新できます。シーン切り替えや破棄の際は保留中の要求を取り消します。

タイマー、Tween、慣性スクロール、長押し移動、ゲームパッドの継続監視には `Continuous` または `OnDemand` を使います。`EventDriven` は待機時間を持ち越しません。`fixedStep` を併用すると構築時に `INVALID_VALUE`、リプレイを開始すると `REPLAY_STATE` になります。

## Tilemap配置

[Tilemap](../specs/tilemap.md)は、マップごとに1つの既存Actor/TilemapLayer配置をラップするファサードです。Grid/行データをコピーし、型付けされたタイルID、set/fill、タイル／ワールド変換、平行移動、深度／可視性を公開します。Webはカリングされた増分可視セルレンダラーと共有シートリースを所有します。任意の[地形衝突](../specs/tilemap-collision.md)は、同じCollisionWorldをID既定値／セル上書きおよび専用のTileContactイベントと共に使用します。セルごとのActor/Componentは追加されません。

Tilemapは新しいワールド空間セル矩形を取得する`tileBounds(x,y)`も提供します。`CollisionWorld({ tileSearch: "rectangles" })`は、オプションで遅延16×16チャンク内の同ポリシー候補領域をマージします。既定の`"cells"`は直接検索を維持します。[地形契約](../specs/tilemap-collision.md#任意の矩形候補探索tilesearch-rectangles)を参照してください。

## 多角形タイル幾何（TileGeometry）

Spatial では `TileGeometry.diamond({ width: 64 })` でひし形のセルを作れます。小数座標の投影と逆変換には `DiamondProjection` を使います。現行 SDK では Spatial、Runtime、Web から利用できます。

[幾何タイル](../specs/tile-geometry.md)は、TileGeometry.square/diamond/triangle/hex、有限のGeometryTilemap RGB/nullレイヤー、決定論的な多角形選択、隣接／範囲、Actor Shape.Hexagonを規定します。既存の正方形画像Tilemapおよび円／箱Collisionはそのまま機能します。多角形の画像や物理演算は含まれません。
