# SDK のパッケージ構成

**Simpludify 0.4.0** では Core と Web を 0.4.0、ほかの18個を 0.1.0 として npm で提供しています。[導入手順](../npm.md)と[パッケージ互換性](../compatibility.md)も参照してください。

## 入口の選び方

- ブラウザゲームなら `@simpludify/web` から Game、Character、UI をまとめて読み込めます。
- 描画なしですべての標準機能を試すなら `@simpludify/core` を使います。Core は各機能の再公開と自身の版情報を担当します。
- 必要な機能だけを導入するときは、たとえば `@simpludify/runtime` と `@simpludify/motion` を直接指定します。これらは Canvas UI、Web、PixiJS に依存しません。直接 import するパッケージは自身の依存に宣言してください。

## npm から個別に導入する

既存のプロジェクトで必要な行だけを実行します。Grid と Random はどちらも依存パッケージがありません。

```sh
npm install --save-exact @simpludify/grid@0.1.0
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

| 名前              | 担当                                                             | 直接依存                                                                                                                                                |
| ----------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `foundation`      | 診断、ログ、イベント、キャンセル、寿命管理                       | —                                                                                                                                                       |
| `grid`            | 固定サイズの二次元データと矩形走査                               | —                                                                                                                                                       |
| `random`          | シード付き乱数、名前付きストリーム、状態記録                     | —                                                                                                                                                       |
| `gameplay`        | 上下限つき整数と経過時間による再使用制限                         | —                                                                                                                                                       |
| `time`            | タイマー、数値 Tween、イージング                                 | foundation                                                                                                                                              |
| `scene`           | Scene、Actor、Component、同期更新順序                            | foundation, time                                                                                                                                        |
| `spatial`         | Transform、座標変換、カメラ、タイルの幾何                        | foundation, scene                                                                                                                                       |
| `graphics`        | 描画用データ、スプライト、画像の切り出し                         | foundation, scene, spatial                                                                                                                              |
| `ui`              | Canvas UI の状態、レイアウト、フォーカス、仮想リスト             | foundation, time                                                                                                                                        |
| `input`           | 入力元、Action、Binding、仮想操作、Scene のポインターイベント    | foundation, scene, spatial                                                                                                                              |
| `pointer`         | UI とワールド間のポインター配信、ドラッグとスクロールの調停      | foundation, input, ui                                                                                                                                   |
| `motion`          | 方向入力と移動の積分                                             | foundation, scene, spatial                                                                                                                              |
| `animation`       | スプライト再生と Actor の表示用 Tween                            | foundation, graphics, scene, time                                                                                                                       |
| `character`       | Actor、描画、移動を組み合わせた Character                        | graphics, motion, scene, spatial                                                                                                                        |
| `colliders`       | 形状、接触ルール、位置補正の重み                                 | foundation, scene, spatial                                                                                                                              |
| `tilemap`         | 画像・幾何タイルの配置、地形セルのルール                         | colliders, foundation, graphics, grid, scene, spatial                                                                                                   |
| `collision-world` | 接触、位置補正、地形検索、レイ判定                               | colliders, foundation, scene, spatial, tilemap                                                                                                          |
| `runtime`         | Engine、固定ステップ、リプレイ、描画ポート                       | foundation, input, random, scene, spatial                                                                                                               |
| `core`            | 全ポータブル機能を再公開する入口                                 | animation, character, collision-world, foundation, gameplay, graphics, grid, input, motion, pointer, random, runtime, scene, spatial, tilemap, time, ui |
| `web`             | ブラウザ起動、PixiJS、DOM、入力、素材、非同期遷移、Core の再公開 | core, foundation, graphics, input, pointer, runtime, scene, spatial, tilemap, time, ui                                                                  |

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

公開入口と明示したサブパスだけを使用します。各パッケージは依存先ごとにその版を厳密に指定します。`npm run check` は [依存の定義](../../../scripts/sdk-packages.mjs)、manifest、lockfile とソースの一致、循環、内部ファイルへの参照を検査します。Web を除くすべてのパッケージを ES2022 の型だけで検査します。[Host の契約](../host-boundary.md)も参照してください。
