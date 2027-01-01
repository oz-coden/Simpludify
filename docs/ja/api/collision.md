# 衝突判定

[API 一覧](../api.md) · Trigger、Solid、位置補正、接触通知、レイキャスト

## TriggerとSolidの接触

<!-- playground: 5 -->
```ts
import {
  Actor,
  BodyType,
  Collider,
  CollisionBody,
  CollisionResponse,
  CollisionShape,
  CollisionWorld,
  ContactEnter,
  Transform,
} from "@simpludify/runtime";
const world = new CollisionWorld(scene);
const player = scene.add(new Actor());
player.add(new Transform({ x: 100, y: 200 }));
player.add(new CollisionBody({ motion: BodyType.Dynamic, mass: 1 }));
const playerCollider = player.add(
  new Collider({
    shape: CollisionShape.Circle,
    radius: 13,
    response: CollisionResponse.Solid,
  }),
);
const wall = scene.add(new Actor());
wall.add(new Transform({ x: 150, y: 200 }));
wall.add(
  new Collider({ width: 18, height: 150, response: CollisionResponse.Solid }),
);
playerCollider.events.on(
  ContactEnter,
  ({ otherActor, normalX, normalY }) => {
    console.log(otherActor.id, normalX, normalY);
  },
  player,
);
// イベント購読なしでもプル型で問い合わせ可能
const contacts = world.contactsFor(playerCollider);
```

### 形状・フィルタ・応答ポリシー

1つのActorにつき1つのColliderが許可され、Transformが必須です。Renderableは任意です。Boxは幅・高さ既定32、Circleは半径既定16です。寸法は有限の正数でなければなりません。offsetX/Yはローカル単位で既定0であり、Transformの拡縮・回転に追従します。Boxは独立した軸スケールとラジアン単位の回転をサポートします。Circleは両軸のスケール絶対値が等しい必要があります（さもないと`COLLIDER_SCALE_UNSUPPORTED`）。負のスケールはオフセットを反転し、いずれかの軸が0の場合はColliderが除外されます。Actor.enabledとCollider.enabledが参加をゲートします。Transform.enabledや可視性は影響しません。導出されたワールド幾何がオーバーフローする有限値は拒否されます。

`response`は既定で**CollisionResponse.Trigger**であり、既存のゲームとの互換性を保ちます。これは寸法、オフセット、フィルタと同様に変更不可（immutable）です。変更するにはColliderを一度除去して再追加してください。名前付きの応答値により設定が読みやすくなり、isTrigger/isSensorといった真偽値の反転に頼らず追加ポリシーを許容できます。

layerは既定1（非ゼロuint32）、maskは既定0xffffffff（uint32、0許容）です。**双方の**maskが相手のlayerのビットを含んでいる必要があります。同一のフィルタが検出、位置補正、通知に適用されます。ワールド接触許容値（tolerance）は既定1e-7ワールド単位であり、完全な接触やその許容値内の数値的隙間は接触として判定されます。

| 組み合わせ        | 接触検出・イベント             | 位置補正                                |
| ----------------- | ------------------------------ | --------------------------------------- |
| Trigger / Trigger | あり（最終補正位置で判定）     | なし                                    |
| Trigger / Solid   | あり（最終補正位置で判定）     | なし                                    |
| Solid / Solid     | あり（補正処理中の遭遇を含む） | 有効なCollisionBodyの参加に基づいて実行 |

### CollisionBodyと位置補正

CollisionBodyはTransformを必要とする受動的なComponentです。`motion`は既定で`BodyType.Dynamic`、`mass`は1（有限、正数、逆数も有限）です。Dynamicボディは質量に反比例して移動量を分担します。`BodyType.Static`、無効化されたボディ、または**CollisionBodyが存在しない**場合、補正の重みは0になります。したがって通常のSolidの壁にはボディは不要であり、プレイヤー側がボディを追加することで明示的に補正に参加します。Solid Colliderを持たないボディは衝突を引き起こしません。Motionは移動意図を統合し、衝突パスはその後にTransformの位置を補正します。ソルバーやCollisionBodyがMotion.directionを変更したり、速度を作成したり、ボディを回転させたり、力を積分することはありません。

静的なボディであってもアプリケーションコードから明示的に動かすことができます。Staticは応答の重みであり、Transformの固定ロックではありません。動く床の速度伝達やキネマティックな押し出しは実装されていません。静的ボディ同士の重なりは検出可能ですが分離されません。ボディの無効化や除去はColliderを無効化することなく次回パスの重みを変更します。Colliderの無効化や除去はそれを除外します。

`new CollisionWorld(scene, { iterations: 6, tolerance: 1e-7 })`によりSceneで検出・応答が有効化されます。iterationsは1から32の整数、toleranceは有限・非負でなければなりません。1つのSceneにつき1つのワールドのみ許可されます（`COLLISION_WORLD_DUPLICATE`）。既定の反復回数は有界であり、剛体の完全な安定性を保証するものではありません。

各Engine stepはComponent更新を実行し、次に登録されたポスト更新フックでワールドを実行し、続いてシミュレーションTween、タイマー、Scene.onUpdateを実行します。ワールドはまず適格な幾何形状を検証・捕捉し、次に各パスで選んだ軸のスイープ、もう一方の軸とフィルタによる除外、Solidペアの最小移動法線の計算を繰り返し行います。ペアは決定論的な発見順序で補正され、各補正の前に現在の幾何形状が再計算されます。補正によって生じた新しい重なりは後続の反復で考慮されます。移動が不要になるか反復予算が尽きると補正は終了します。最終パスで補正後位置におけるTrigger接触を検出し、現在のSolid接触を記録します。すべてのイベントコールバックは**位置補正の後**に実行されます。

壁に向かう移動は法線に沿って停止し、接線方向の移動量は維持されるため、滑り移動が可能です。狭い隙間、深く食い込んだボディ、多数の密集、小さすぎる反復予算では、めり込みや振動が残る場合があります。`responseDiagnostics.unresolved`を確認してください。衝撃量、反発係数、重力、摩擦、トルク、角運動応答、剛体拘束は存在しません。

これは**離散的（discrete）**な衝突検出です。高速で動く物体は薄い壁をすり抜ける可能性があります。適切に有界なEngine.step呼び出しを使用するか、移動間隔をより小さなEngine stepへ明示的に細分化してください。瞬間移動、スイープ接触、連続的衝突判定（CCD）の普遍的な保証はサポートされていません。WebのmaxDelta上限は時間を制限しますが、あらゆる速度や形状に対する安全性を保証するものではありません。

### 接触のライフサイクルと観測

接触は両ポリシー共通で`ContactEnter`/`ContactStay`/`ContactExit`を使用し、通知される参加者ごとにワールドパス1回あたり1回配信されます（ソルバーの反復ごとではありません）。新しく観測されたペアはEnter、後続パスでも継続するペアはStay、前パスで通知され次パスで存在しないか無効になったペアはExitになります。補正中に遭遇したSolidペアは、その後の補正で分離されたとしてもそのパスでは観測されたままとなり、次パスでExitが続くことがあります。Triggerは補正後の位置でのみサンプリングされます。

ペアは決定論的な発見順序で配信されます。ハンドラの追加や位置の変更は次回のパスに影響します。除去や無効化はその参加者への後続のEnter/Stayを即座に抑止します。Exitは以前に通知された生存Collider（無効化されたものを含む）に届きます。破棄されたColliderには何も届きません。Sceneやワールドの破棄は配信を停止し、合成Exitなしに静かにクリアします。

接触ペイロードには、self/other Collider、selfActor/otherActor、normalX/Y（自身から相手への単位ベクトル）、depth（そのパスで観測された最大の補正前めり込み深さ）、response（有効なペアポリシー）、resolved（このパスでボディを移動させたか）が含まれます。Exitは最後に観測されたペイロードを保持します。イベントペイロードはパス間で再利用されるため、履歴を保持する場合はスカラー値をコピーしてください。`world.contactsFor(collider)`は、現在追跡されている適格な接触の独立した読み取り専用スカラースナップショットを割り当てます。参照されるActorやColliderは生きたオブジェクトのままです。

`world.diagnostics`は整合されたCollider数、追跡中の接触数、走査軸上の候補数、ナローフェーズテスト数を報告します。`responseDiagnostics`はソルバーパス数、ペア補正回数、最終スキャンでの未解消の可動Solid重なり数を報告します。

## レイキャスト

Sceneの `CollisionWorld` から、`raycast(query, options?)` で最近傍のヒットを、`raycastAll(query, options?)` で距離順の全ヒットを取得できます。ワールド座標の線分は `{ from, to }`、方向と最大距離を指定するRayは `{ origin, direction, maxDistance }` です。方向は内部で正規化され、距離はワールド単位です。静的・動的な矩形および円Colliderと、矩形Tilemapの衝突セルに対応します。問い合わせは現在のTransformとタイル設定を読み取るため、次のシミュレーション更新を待たずに使えます。

最初の検索では対象の種類ごとにSceneのActorを調べます。以後のレイ判定と衝突判定は、ColliderとTilemapLayerそれぞれの候補一覧をScene登録順で共有します。該当する種類を追加・削除するとその一覧を破棄します。毎回の判定では現在の形状や有効状態を読み、候補数と通過する地形に応じた処理を行います。

<!-- playground: 11 -->
```ts verify
import {
  Actor,
  Collider,
  CollisionResponse,
  CollisionWorld,
  Scene,
  SpriteSheet,
  Tilemap,
  Transform,
} from "@simpludify/runtime";

const scene = new Scene("arena");
const collisions = new CollisionWorld(scene);
const crate = scene.add(new Actor());
crate.add(new Transform({ x: 48, y: 16 }));
crate.add(
  new Collider({ width: 16, height: 16, response: CollisionResponse.Solid }),
);
new Tilemap({
  sheet: SpriteSheet.grid("terrain.png", { frameWidth: 32, frameHeight: 32 }),
  tiles: [[0]],
  tileWidth: 32,
  tileHeight: 32,
  x: 96,
  collision: { tiles: [{ tile: 0, response: CollisionResponse.Solid }] },
}).place(scene);

const segment = { from: { x: 0, y: 16 }, to: { x: 160, y: 16 } };
const obstacle = collisions.raycast(segment, { layers: 1, exclude: [crate] });
if (obstacle?.kind === "tile") console.log(obstacle.tile, obstacle.point);
const hits = collisions.raycastAll(segment, { includeTriggers: true });
console.log(hits.map(({ distance, normal }) => ({ distance, normal })));
```

- 既定では全レイヤーのSolidが対象です。`includeTriggers: true` でTriggerを含め、`targets: "colliders"` または `"tiles"` で対象を絞れます。`layers` は対象のレイヤービットと照合し、接触用のmaskは参照しません。`exclude` にはActor・Collider・Tilemapを指定できます。配置用Actorを除外すると、その地形も対象から外れます。
- 結果は交点、距離、外向きの法線、レイヤー、反応種別を返します。`kind` に応じてActorとCollider、またはTilemap、タイル座標、タイルIDと衝突設定を取得できます。隣り合うタイルも個別のヒットです。
- 端点・辺・角の接触を含みます。内部から開始した場合は距離ゼロで法線が `null`、境界から開始した場合は外向きの法線を返します。矩形の角ではローカルX面を優先します。同距離ではColliderを持つActorのScene追加順、Tilemapの配置順とセルの行優先順で決まります。
- 長さゼロの線分や、有効な方向で距離ゼロのRayは点として判定します。非有限値、ゼロ方向、負の距離は `INVALID_VALUE` です。無効・破棄済みの対象とゼロスケールのColliderは対象外です。Tilemapの表示状態は衝突設定に影響しません。 TilemapLayerを無効化または取り外すと、レイと接触一覧の対象からすぐに外れます。どちらの探索方式でも、次の接触判定で有効な受信者にExitを通知し、取り外したレイヤーの索引を解放します。
- 地形だけを遮蔽物とする視線判定なら `!collisions.raycast(segment, { targets: "tiles" })` で確認できます。Rayには幅がありません。キャラクターの通行幅、移動中の衝突、視界のルールはゲーム側で扱います。

## 視界の輪郭

`visibilityPolygon(world, origin, radius, options)` はワールド座標で正の半径を指定し、角度順の点列を返します。末尾と先頭は描画側で結びます。`samples` は円周上の等間隔の本数（既定96、整数3〜65536）です。`corners` に渡した範囲内の頂点はその方向と前後にも光線を追加します。`cornerOffset` は0より大きくπ未満、既定は0.0001ラジアンです。`raycast` に通常のフィルタを指定できます。不正な形状にはエンジンエラーを送出します。細い障害物を見落とし得るため、発見判定には直接レイキャストを使います。

観測者ごとに `new VisibilityCache(world, options)` を保持し、`sample(origin, radius, revision)` を呼ぶと位置と半径が変わるまで点列を再利用できます。障害物・頂点・フィルタの変更時はリビジョンを更新するか `clear()` を呼びます。返された点列は変更しないでください。
