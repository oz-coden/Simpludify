# 盤面と地形

[API 一覧](../api.md) · Grid、GridView の部分更新、Tilemap、タイルの座標変換

## 2次元固定サイズデータ（Grid）

`Grid<T>`は`new Grid(width,height,initial)`、`Grid.generate(width,height,(x,y)=>value)`、読み取り専用のwidth/height、`inBounds`、厳密な`get`/`set`、`fill`、`forEach`、`forEachRect`を提供します。Engine・ライフサイクル・描画から独立し、所有権を持たずに参照を保持し、内部的には行優先の非公開Arrayを使用します。初期値の共有、範囲外エラー、走査順序、サイズ上限については[Gridの契約と例](../specs/grid.md)を参照してください。

Grid 0.2.0 から、範囲外を許容する `tryGet` と、条件が確定した時点で走査を終える `some`、`every`、`find` が使えます。

## 図形、グリッド、必要時の描画

Graphics の Box と Circle は中心座標を指定する図形です。幅、高さ、半径は正のワールド単位です。戻り値の Actor は transform と visual を持ち、当たり判定は必要に応じて追加します。固定の `width`、`height` と `get(x, y)` を持つ `GridSource<T>` を渡せます。Tilemap と GeometryTilemap は生成時に値をコピーします。Tilemap の GridView は行順に各マスの表示を一度作ります。第4引数は原点の移動量です。pick はワールド座標からマスを返し、範囲外は undefined です。データ変更後は refresh で現在値を反映します。自動監視や Actor の破棄は行いません。

1マスの変更には `refreshAt(x, y, update)`、複数マスにはグリッド座標 `{ x, y }` の反復可能な列を渡す `refreshCells(cells, update)` を使います。コールバックは全件更新の `refresh(update)` と共通の `update(view, value, x, y)` です。指定順に1回ずつ読み取り、重複もそのまま処理します。不正な座標ではそのマスを読み取る前に例外が発生し、反映済みの更新は残ります。変更箇所が不明なときは全件更新を使います。

Web は既定で連続描画します。必要時描画では各フレームで図形の変更、座標、カメラ、タイル、Actor の増減を確認します。入力、シミュレーション、タイマー、アニメーションは継続します。Canvas UI や表示中の仮想操作部品がある場合は連続描画します。最後の部品を隠すと一度再描画してから静止します。非表示でも入力は受け付けます。独自の描画データが変わったら game.requestRender() を呼びます。複数の要求は次の可視フレームでまとめて処理します。リサイズ、シーンの有効化や読み込み完了でも描画します。変化が多い場面では状態比較の負担が増える場合があります。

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

## イベント駆動の盤面

手を決めるまで静止する盤面には `new Game({ renderMode: RenderMode.EventDriven })` を使えます。`run()` で初回描画を終えると、待機中の Game はフレームを要求しません。PixiJS の共有 Ticker は描画資源の管理などで動作することがあります。ゲーム領域のキー、ポインター、ホイール、フォーカス、フォーム操作はフレームごとに一度の入力処理にまとまります。シミュレーションの待機中は経過時間 0 秒で処理します。ポインターのコールバックは個々のイベントを受け取ります。フォーカス移動でも更新が起きるため、手を進める処理は入力に結び付けてください。

外部の HTML ボタンなどで Actor、タイル、カメラを変更したら `game.requestRender()` を呼びます。複数回呼んでも描画は 1 回で、この要求だけではシミュレーションは進みません。リサイズ、素材の読み込み完了、ページの再表示でも画面を更新できます。

- **再生やタイマー**を始めるときに一度だけ `const release = context.requestContinuousFrames()` を呼び、一時停止・終了・取り消し時に `release()` を呼びます。要求ごとに解除関数があり、同じ関数を繰り返し呼んでも安全です。最後の要求を解除すると待機できます。現在のシーンには `game.requestContinuousFrames()`、準備中のシーンには context のメソッドを使います。保持したシーンの要求は離れている間は休止し、戻ると再開します。破棄時に要求も終了します。常時描画と必要時描画では元から時計が動いています。
- **アニメーション**は自動で更新を始めます。`scene.tweens` はシミュレーションを進めます。`scene.presentationTweens` は `game.pause()` 中も表示を更新し、演出だけが残っている間はゲームの更新処理やタイマーを進めません。`scheduler.running` は一時停止中のハンドルと速度 0 の時計を除外します。Tween を再開すると自動で更新に戻ります。
- **時間**はシミュレーションの開始時に経過 0 秒から数え、待機中やタブの非表示中の時間を持ち越しません。`maxDelta` で上限を設け、`game.speed` はシミュレーションだけに適用します。停止と再開には `game.pause()` と `game.resume()` を使います。要求を解除した後も予約済みのフレームで最後の変更を描画することがあります。

スプライト再生、慣性スクロール、ゲームパッド監視などは必要な間だけ更新を要求するか、常時更新する `Continuous` または `OnDemand` を使います。`EventDriven` と `fixedStep` を併用すると構築時に `INVALID_VALUE`、リプレイの開始時には `REPLAY_STATE` になります。

## Tilemap配置

[Tilemap](../specs/tilemap.md)は、マップごとに1つの既存Actor/TilemapLayer配置をラップするファサードです。Grid/行データをコピーし、型付けされたタイルID、set/fill、タイル／ワールド変換、平行移動、深度／可視性を公開します。Webはカリングされた増分可視セルレンダラーと共有シートリースを所有します。任意の[地形衝突](../specs/tilemap-collision.md)は、同じCollisionWorldをID既定値／セル上書きおよび専用のTileContactイベントと共に使用します。セルごとのActor/Componentは追加されません。

Tilemapは新しいワールド空間セル矩形を取得する`tileBounds(x,y)`も提供します。`CollisionWorld({ tileSearch: "rectangles" })`は、オプションで遅延16×16チャンク内の同ポリシー候補領域をマージします。既定の`"cells"`は直接検索を維持します。[地形契約](../specs/tilemap-collision.md#任意の矩形候補探索tilesearch-rectangles)を参照してください。

## 多角形タイル幾何（TileGeometry）

Spatial では `TileGeometry.diamond({ width: 64 })` でひし形のセルを作れます。小数座標の投影と逆変換には `DiamondProjection` を使います。現行 SDK では Spatial、Runtime、Web から利用できます。

[幾何タイル](../specs/tile-geometry.md)は、TileGeometry.square/diamond/triangle/hex、有限のGeometryTilemap RGB/nullレイヤー、決定論的な多角形選択、隣接／範囲、Actor Shape.Hexagonを規定します。既存の正方形画像Tilemapおよび円／箱Collisionはそのまま機能します。多角形の画像や物理演算は含まれません。

## 等コストのグリッド経路探索

一度だけなら `findGridRoute(grid, start, goal, { walkable })`、繰り返しなら `new GridRouter(grid)` の `find(start, goal, options)` を使います。後者は型付き配列と優先度別のキューを再利用します。盤面は幅と高さが正の整数で固定、最大16,777,216セル、`get(x, y)` を持つものです。通行判定 `walkable(tile, x, y)` にはセル値と0始まりの座標が渡ります。地形の更新は探索の合間に行います。

<!-- playground: grid-route -->

```ts verify
import { Grid, GridRouter } from "@simpludify/runtime";
const router = new GridRouter(new Grid(8, 8, 0));
const path = router.find(
  { x: 0, y: 1 },
  { x: 4, y: 3 },
  {
    walkable: (tile) => tile !== 3,
  },
);
console.log(path?.steps);
```

既定はマンハッタン距離の A* で、上・左・右・下の順に調べ、同じ優先度なら先着順です。`diagonal: true` はチェビシェフ距離を使い、両脇が通れる場合に左上・右上・左下・右下も調べます。全方向とも1歩のコストは1です。幅優先順は `algorithm: "bfs"`、重み付きグラフには `findRoute` を使います。

両端のいずれかが通行不可、または到達できない場合は `null`、成功時は `{ steps, cost, visits }` を返します。始点は含まず、通行可能な同一地点間の経路は空です。不正な寸法・座標・訪問上限と `maxVisits`（既定はセル数）の超過は RangeError、同じ探索器への再入は Error です。
