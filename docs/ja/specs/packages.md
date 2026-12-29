# SDK のパッケージ構成

**Simpludify 0.11.1** のパッケージ構成です。公開済みの版は[互換性一覧](../compatibility.md)で確認できます。

## 入口の選び方

- ブラウザゲームなら `@simpludify/web` から Game、Character、UI をまとめて読み込めます。
- 標準構成は `@simpludify/runtime` から読み込みます。
- 最小構成は `@simpludify/core` に必要なパッケージだけを追加します。

**Core 0.10 から更新する場合**、`Engine` に加えて `Action`、`RandomManager`、`ReplayRecorder` などを使うコードは、直接依存と import 先を `@simpludify/runtime` に変更します。Web 経由の import はそのまま使えます。保存済みの [Replay](replay.md) は `simulationVersion: 2` が必要です。形式番号だけを書き換えても同じ挙動は保証できません。

## Core だけで時間を進める

描画やデバイス入力を使わず、1 秒を 60 回に分けて進めます。結果は Playground のコンソールで確認できます。

<!-- playground: minimal-engine -->
```ts verify
import { createHeadlessEngine } from "@simpludify/core";

const engine = createHeadlessEngine();
let elapsed = 0;
engine.use(({ scene }) =>
  scene.onUpdate((dt) => {
    elapsed += dt;
  }),
);
for (let i = 0; i < 60; i++) engine.step(1 / 60);
console.log(engine.stepCount, elapsed.toFixed(2));
engine.dispose();
```


## 標準構成で記録する

`@simpludify/runtime` には入力や乱数、リプレイが含まれます。次の例はシードを指定して開始し、1 回分のステップを記録します。プラグイン内でも標準構成の乱数ストリームを参照できます。

<!-- playground: standard-engine -->
```ts verify
import { createDefaultEngine, ReplayRecorder } from "@simpludify/runtime";

const engine = createDefaultEngine({ seed: 42 });
engine.use(({ scene, random }) =>
  scene.onUpdate(() => console.log(random.stream("demo").next())),
);
const recording = new ReplayRecorder(engine, { controllers: {} });
engine.step(1 / 60);
console.log(recording.finish().steps.length);
engine.dispose();
```

## npm から個別に導入する

既存のプロジェクトで必要な行だけを実行します。Grid と Random はどちらも依存パッケージがありません。

```sh
npm install --save-exact @simpludify/grid@0.2.0
npm install --save-exact @simpludify/random@0.1.0
```

## ソースからパッケージを選んで試す

リポジトリのルートで `npm ci` を済ませてから実行します。新しいディレクトリに最小の ESM プロジェクトが作られます。最後のコマンドは `5` を表示します。

```sh
npm run create -- ../logic --packages gameplay,animation
cd ../logic
npm install --offline
node --input-type=module -e "import { BoundedValue } from '@simpludify/gameplay'; console.log(new BoundedValue(5, { max: 7 }).value)"
```

名前は `@simpludify/` を除いてカンマで区切ります。この例では指定した 2 つと foundation、time、scene、spatial、graphics の合計 7 つのアーカイブが `.sdk/` に入ります。生成した lockfile と一緒に保存してください。`web` を指定した場合は外部依存の PixiJS も必要です。Vite と起動用のコードも用意する場合は `--packages` を省略します。

## 責務と直接依存

各名前の先頭には `@simpludify/` が付きます。表には型参照も含め、SDK 内の直接依存を載せています。

| 名前              | 担当                                                          | 直接依存                                                                                                                                                                                                                    |
| ----------------- | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `foundation`      | 診断、ログ、イベント、キャンセル、寿命管理                    | —                                                                                                                                                                                                                           |
| `grid`            | 固定サイズの二次元データと矩形走査                            | —                                                                                                                                                                                                                           |
| `random`          | シード付き乱数、名前付きストリーム、状態記録                  | —                                                                                                                                                                                                                           |
| `gameplay`        | 上下限つき整数と経過時間による再使用制限                      | —                                                                                                                                                                                                                           |
| `time`            | タイマー、数値 Tween、イージング                              | foundation                                                                                                                                                                                                                  |
| `scene`           | Scene、Actor、Component、同期更新順序                         | foundation, time                                                                                                                                                                                                            |
| `spatial`         | Transform、座標変換、カメラ、タイルの幾何                     | foundation, scene                                                                                                                                                                                                           |
| `graphics`        | 描画用データ、スプライト、画像の切り出し                      | foundation, scene, spatial                                                                                                                                                                                                  |
| `ui`              | Canvas UI の状態、レイアウト、フォーカス、仮想リスト          | foundation, time                                                                                                                                                                                                            |
| `input`           | 入力元、Action、Binding、仮想操作、Scene のポインターイベント | foundation, scene, spatial                                                                                                                                                                                                  |
| `pointer`         | UI とワールド間のポインター配信、ドラッグとスクロールの調停   | foundation, input, ui                                                                                                                                                                                                       |
| `motion`          | 方向入力と移動の積分                                          | foundation, scene, spatial                                                                                                                                                                                                  |
| `animation`       | スプライト再生と Actor の表示用 Tween                         | foundation, graphics, scene, time                                                                                                                                                                                           |
| `character`       | Actor、描画、移動を組み合わせた Character                     | graphics, motion, scene, spatial                                                                                                                                                                                            |
| `colliders`       | 形状、接触ルール、位置補正の重み                              | foundation, scene, spatial                                                                                                                                                                                                  |
| `tilemap`         | 画像・幾何タイルの配置、地形セルのルール                      | colliders, foundation, graphics, grid, scene, spatial                                                                                                                                                                       |
| `collision-world` | 接触、位置補正、地形検索、レイ判定                            | colliders, foundation, scene, spatial, tilemap                                                                                                                                                                              |
| `runtime`         | 標準エンジン、移植可能な SDK、リプレイ、描画ポート            | animation, character, collision-world, foundation, gameplay, graphics, grid, history, input, motion, network, pathfinding, persistence, pointer, random, core, scene, session, simulation, spatial, tilemap, ui, validation |
| `history`         | 上限付きスナップショット履歴と巻き戻し・やり直し              | —                                                                                                                                                                                                                           |
| `network`         | 接続の寿命、ローカル通信と文字列ソケット                      | —                                                                                                                                                                                                                           |
| `pathfinding`     | グラフの幅優先探索、Dijkstra、A*                              | —                                                                                                                                                                                                                           |
| `persistence`     | 保存形式、移行とストレージ接続                                | —                                                                                                                                                                                                                           |
| `session`         | 参加者、権限とリビジョン付き状態同期                          | —                                                                                                                                                                                                                           |
| `simulation`      | 離散ステップ、速度、一時停止と手動進行                        | —                                                                                                                                                                                                                           |
| `validation`      | 入力データの検証とエラー箇所の特定                            | —                                                                                                                                                                                                                           |
| `core`            | 基本エンジン、固定時間更新、プラグインの管理                  | foundation, scene, time                                                                                                                                                                                                     |
| `web`             | ブラウザー向け実行環境と Runtime の再公開                     | foundation, graphics, input, pointer, runtime, scene, spatial, tilemap, time, ui                                                                                                                                            |

Scene は入力の所有者を参照の同一性で確認します。入力デバイスを生成するのは Runtime や Host です。UI と入力を組み合わせる処理は Pointer に集めています。Tilemap と Collision は同じ Colliders のルールを使い、Tilemap 自体が衝突の解決処理を起動することはありません。

## 単独で使える Grid と乱数

`grid` と `random` はそれぞれ依存ゼロです。片方だけ必要なら `npm run create -- ../cells --packages grid` または `npm run create -- ../rolls --packages random` を使います。作成先で `npm install --offline` を実行してください。次の例は両方を選んだ場合です。

```ts verify
import { Grid } from "@simpludify/grid";
import { RandomManager } from "@simpludify/random";

const random = new RandomManager(42);
const terrain = Grid.generate(8, 6, () => random.next() < 0.25);
console.log(terrain.get(0, 0));
random.dispose();
```

入力の検証エラーは `GridError` または `RandomError` が保持する `code` で判別します。移動には `DirectionSource` を渡せます。2 軸の ActionReader はこの契約を満たします。移動や入力、当たり判定形状だけを扱う場合、描画パッケージは不要です。

## 数値と時間の組み合わせ

```ts verify
import { BoundedValue, Cooldown } from "@simpludify/gameplay";
import { tryConsumeWithCooldown } from "@simpludify/gameplay/presets";

let seconds = 0;
const energy = new BoundedValue(10, { max: 10 });
const delay = new Cooldown(1, () => seconds);
const fire = () => tryConsumeWithCooldown(energy, 3, delay);

fire(); // true, 7
fire(); // false, 7
seconds = 1;
fire(); // true, 4
energy.decrease(8); // 0
```

- `BoundedValue` は上下限を含む安全な整数を保持します。下限の既定値は 0 です。増減量は正の安全な整数です。`increase` と `decrease` は端で止まります。`canConsume` は残高を調べ、`tryConsume` は全量を引ける場合だけ減らします。不正な数値や範囲で `RangeError` が発生します。
- `Cooldown` には秒数と、単調に進む経過秒数を副作用なしで返す関数を渡します。`tryStart()` が成功すると期限を記録し、`ready` と `remaining`（秒）は読み取り時に計算します。`reset()` で即座に解除できます。時刻・期間・期限は非負の安全な整数マイクロ秒に収まる必要があります。0 秒は即時再使用できます。正の期間が丸めで 0 になると `RangeError` です。
- `tryConsumeWithCooldown` は残量不足と待ち時間中に false を返し、値も期限も変えません。使用可能な場合に消費して期限を設定します。例では同じ時計を共有し、各値をフレームごとに更新する必要はありません。自動通知が必要な場合は Scene のタイマーが使えます。

期限は時計を共有する間だけ有効です。Scene の再作成などで経過時間が 0 に戻るときは、新しい Cooldown を作成するか、同じ時計関数が新しい時刻を返す状態で `reset()` します。リプレイでは同じ初期値、ステップ、ポーズと操作順を再現します。実時間を使うと再現性は保証されません。

[Signal Run](../../../examples/signal-run/logic.ts) と [Prism Raid](../../../examples/prism-raid/logic.ts) は通常の被弾に同じプリセットを使います。Prism Raid で敵の通過時に無敵時間を無視する処理はゲーム側に置き、同じ残量を直接減らします。ポーズ中に時計を止めるかどうかも利用側が決めます。

## 拡張時の検査

公開入口と明示したサブパスだけを使用します。各パッケージは依存先ごとに互換範囲を指定します。`npm run check` は [依存の定義](../../../scripts/sdk-packages.mjs)、manifest、lockfile とソースの一致、循環、内部ファイルへの参照を検査します。Web を除くすべてのパッケージを ES2022 の型だけで検査します。[Host の契約](../host-boundary.md)も参照してください。

## ゲームの共通機能

以下の7パッケージはそれぞれ単独で使用できます。たとえば経路探索だけが必要な場合は `npm install --save-exact @simpludify/pathfinding@0.1.0` を実行します。

- `pathfinding` の `findRoute(start, goal, options)` は既定で幅優先探索を行います。有限の隣接列を渡し、オブジェクトには安定したキーを指定します。Dijkstra と A* のコストは有限かつ非負、A* の推定値は非負で過大評価しない値にします。同順位では追加順を保ち、経路は出発点を除きます。到達不能は null、不正なコストや探索上限の超過は例外です。
- `simulation` の `StepClock` は秒単位の間隔、正の速度（既定1倍）、追いつき上限（既定8回）を受け取ります。上限超過分の整数ステップを捨て、一時停止中は端数を保持します。手動進行は停止して端数をリセットします。 短いフレームの加算誤差を補正し、境界までの不足が 10⁻¹² ステップ以内なら到達済みとして扱います。
- `history` の `SnapshotHistory(capacity, copy)` には初期状態から順に記録します。undo と redo はコピーを返し、端では undefined を返します。巻き戻し後の記録で未来の履歴を破棄します。不変データに限りコピーを省けます。
- `validation` は JSON の値を `recordValue`、余分なキーを拒否する `fields`、長さを制限する `listOf`、`integerIn`、`oneOf` で検証します。`ValidationError` には失敗箇所が入ります。ID とルールはゲームが定義します。
- `persistence` の `SaveCodec` は同期式の getItem/setItem を使います。形式 ID、正整数の版、JSON データの検証関数、移行元の版ごとの変換関数を指定します。未保存は null、不正な形式、未来の版、移行漏れ、ストレージ失敗は例外です。既定の上限は UTF-16 で 1,048,576 単位です。読み込みでは書き換えません。
- `network` は同期式の `localPair(copy)` と接続済みソケット用の `textConnection(openSocket)` を提供します。購読解除と接続終了は所有者が行います。文字列接続はバイナリ受信で閉じます。接続確立・本人確認・再接続はホストが担当します。 受信処理中の同じ接続への再送信はキューの末尾に入り、受信順に配信されます。切断時は未配信分を破棄します。すべての切断通知と接続の終了処理を試みてから、単独の例外または AggregateError を送出します。 購読解除は即時に反映し、再登録を含む新規購読は次のメッセージから有効です。受信者が同期的に例外を投げても、残りの購読者と待機中のメッセージの配信を続けます。配信を開始した呼び出しに対し、例外が1件ならそのまま、複数なら AggregateError にまとめて送出します。
- `session` の `CommandSession` は参加、離脱、操作の受理でリビジョンを進めます。管理側が接続から参加者を確定し、検証済みの操作とリビジョンを渡します。古い操作には現在のスナップショットを返します。副作用のない規則と独立したコピーを使い、送信前に非公開情報を除いてください。 副作用のない `allow` が参照した作業用コピーを `apply` が更新できます。受理時は規則の戻り値を返し、内部には独立したコピーを保持します。コピー関数は計2回呼ばれます。参照を共有する場合は全階層を不変にしてください。

### Web の表示と速度

`fullscreenControl(surface, render, { orientation: "landscape" })` の `toggle()` をユーザー操作から呼び出します。render には実際の状態、処理中、失敗の各情報が届きます。処理中になるのは全画面の開始・終了だけです。回転固定の結果を待たずに再操作できます。終了後に成功した固定は、より新しい要求がない限り解除します。dispose で固定と監視を解除します。全画面の終了はホストが管理します。viewport に `viewport-fit=cover` を設定し、ゲームの親に `simpludify-safe-area` クラスを付けます。`observeLayout(game.element, choose, apply)` はリサイズ時に利用可能な CSS ピクセルの幅と高さから表示モードを選びます。戻り値をシーン終了時に呼びます。

`Game.speed` は起動時にも指定でき、既定は1倍です。正の倍率を可変ステップでは経過時間の制限後、固定ステップではランナーの制限前に適用します。リプレイと描画演出は独立した時間で進みます。UI の速度を保ってゲーム固有の進行を変える場合は StepClock を使います。

### 経路を1マスずつ進めて保存する

この例は直線上の0から3までを幅優先探索し、0.5秒で2マス進めます。復元する値は0〜3の整数に限定します。

```ts verify
import { findRoute } from "@simpludify/pathfinding";
import { StepClock } from "@simpludify/simulation";
import { SnapshotHistory } from "@simpludify/history";
import { fields, integerIn } from "@simpludify/validation";
import { SaveCodec } from "@simpludify/persistence";

const route = findRoute<number>(0, 3, {
  neighbors: (n) => [n - 1, n + 1].filter((x) => x >= 0 && x <= 3),
});
if (!route) throw new Error("No route");
const trail = new SnapshotHistory<number>(4, (n) => n);
trail.record(0);
const clock = new StepClock({ interval: 0.25 });
let next = 0;
clock.advance(0.5, () => {
  const cell = route.steps[next++];
  if (cell !== undefined) trail.record(cell);
});
const save = new SaveCodec({
  id: "route",
  version: 1,
  decode: fields({ cell: integerIn(0, 3) }),
});
const text = save.encode({ cell: trail.current ?? 0 });
console.log(save.decode(text).cell, trail.undo()); // 2 1
```

### 接続と操作権限を分ける

同じプロセス内で、接続を作った側が操作する人物を決めます。2回目の送信は同じリビジョンなので拒否されます。外部接続では検証エラーと再同期の通知をホストで処理してください。

```ts verify
import { localPair } from "@simpludify/network";
import { CommandSession } from "@simpludify/session";
import { fields, integerIn } from "@simpludify/validation";

const [client, host] = localPair<string>((text) => text);
const game = new CommandSession<number, number>(0, {
  copy: (value) => value,
  allow: (actor, amount) => actor === "a" && amount === 1,
  apply: (_actor, amount, value) => value + amount,
});
game.join("a");
const parse = fields({
  revision: integerIn(0, Number.MAX_SAFE_INTEGER),
  amount: integerIn(1, 5),
});
host.subscribe((text) => {
  const { revision, amount } = parse(JSON.parse(text));
  const result = game.dispatch("a", revision, amount);
  console.log(result.accepted);
});
const message = JSON.stringify({
  revision: game.snapshot().revision,
  amount: 1,
});
client.send(message); // true
client.send(message); // false
client.close();
```
