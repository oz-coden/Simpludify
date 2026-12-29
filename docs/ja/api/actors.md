# Actor と Component のライフサイクル

[API 一覧](../api.md) · 追加・削除、標準 Component、独自の動作

## ActorとComponent

<!-- playground: 2 -->
```ts
import { Actor, Transform, Renderable, Motion } from "@simpludify/runtime";
const actor = new Actor({ id: "projectile" });
actor.add(new Transform({ x: 100, y: 200 }));
actor.add(new Renderable({ width: 12, height: 12, color: 0xffc87a }));
actor.add(new Motion({ speed: 300, x: 1, y: 0 }));
game.add(actor);
```

Actorオプションは任意のidとenabled（既定true）です。IDを省略した場合は所属Sceneによって自動割り当てされます。IDはScene内で一意であり、Actorは単一のSceneにのみ所属します。所属前または破棄後の`actor.scene`はundefinedです。`actor.state`はActorState.Detached / Attached / Disposedです。`scene.find(id)`でメンバーを検索できます。`scene.actors`は追加順の読み取り専用ロスターです。`scene.remove(actorOrId)`と`actor.dispose()`はActorを破棄します。removeは一時的な取り外しや転送APIではありません。

`actor.add(component)`は追加されたComponentを返します。`actor.get(ComponentType)`は型付けされたインスタンスまたはundefinedを返します。`actor.require`は存在しない場合に`COMPONENT_MISSING`をスローします。`actor.remove(ComponentType)`はブール値を返し、除去されたインスタンスを破棄します。依存先のComponentを先に追加し、依存している側を先に除去してください。1つのActorにつき各Component型は1つのみ、1つのComponentインスタンスにつき1つのActorのみが強制されます。Componentトークンは同一性（identity）に基づいており、デバッグ用の名前を持ちます。`actor.enabled`は更新と可視性をゲートします。`component.enabled`はそのComponentの更新をゲートし、`Renderable.enabled`はさらに描画の可視性をゲートします。依存関係は構造的な制約であり、自動更新スケジューラではありません。

新しく追加されたActorやComponentは次のstepから更新されます。更新中に作成されたActorはすでにSceneのメンバーであり、新しく追加されたColliderは、その新しいActorの最初のComponent更新の前であっても、そのstepの後半の衝突パスに参加できます。除去や無効化は後続の更新に対して即座に有効になります。検索APIは構造変更を直ちに反映します。Componentの実行計画とActorの所属はstep開始時に捕捉されます。step開始時に無効化されていたActorは、step途中で有効化されてもそのstep内では更新されません。返された読み取り専用ロスターを変更してはいけません。

### 標準Component

| Component      | 既定値と挙動                                                            | 必須Component |
| -------------- | ----------------------------------------------------------------------- | ------------- |
| Transform      | x/y=0, rotation=0ラジアン, scaleX/Y=1。有限の初期値                     | なし          |
| Renderable     | width/height=32, Box source, 図形色はmint / 画像色はwhite               | Transform     |
| Motion         | 変更可能なspeed=180単位/秒（0許容）, direction x/y=0                    | Transform     |
| ActionMovement | Axis2D reader, 変更可能なscale=1。Updateでvalue × scaleをMotionへコピー | Motion        |

`Motion.direction`は有限の無次元方向／倍率ベクトルであり、任意のベクトルは自動正規化されません。参照自体は読み取り専用ですが、x/yは変更可能です。`Motion.speed`は有限・非負の変更可能な数値です。Integrateは、コマンドを生成するUpdate Componentの後に`position += direction × speed × delta`を適用し、両方の座標を検証してから反映します。`ActionMovement.scale`は有限・非負（既定1）で、キャプチャされた入力をAction自体を書き換えたり再正規化したりせずに拡大縮小します。Axis2DはActionControllerで既定で正規化されます。[移動の合成・ダッシュ・移行](../specs/movement.md)を参照してください。Transformは生きた可変データであり、呼び出し側は有限値を保つ必要があります。Motionは代入時にspeedを検証し、構築時およびIntegrate時にdirectionを検証し、いずれかの軸をコミットする前に導出座標を検証します。

`Renderable`は検証済みの変更可能なwidth/height、color、source、visible、opacity、zIndexを公開します。コピーおよび凍結されたsourceは`{ kind: "shape", shape: Shape }`または`{ kind: "image", url: string, fit?: SpriteFit }`で、既定はBoxです。画像fitの既定はContainで、Stretchは正の境界全体を満たします。初期色は図形ではmint、画像ではwhiteです。その後のsource変更でも色は保持されます。色は図形を塗りつぶし、画像のRGBに乗算されます。検証された変更はScene構造に触れることなく`Renderable.revision`を進めます。等しい値の代入はno-opです。sourceの変更は依存関係と以前の表示を保持し、新しい画像の読み込みが成功するまで旧表示を維持します。Circleは小さい方の寸法の半分を半径として使用し、Triangleはバウンディングボックスの中心の周りに上向きに配置され、Hexagonはwidth/height境界内で中央に尖った六角形として配置されます。ShapeがColliderの形状を変更することはありません。大きいzIndexは小さいものの上に描画され、等しい深度ではActorの追加順になります。可視性の変更は接触判定を無効化しません。[描画契約と移行](../specs/rendering.md)を参照してください。

`Character(options)`はTransform、Character sourceを持つRenderable、Motion、そして`movement`が指定された場合はActionMovementを備えたCharacterActorプリセットを返します。オプションはid、x/y（400/225）、speed（180）、size（32）、color（図形mint/画像white）、`source?: VisualSource`、`movement?: DirectionSource`です。同じ Scene の `ActionReader<"axis2d">` は `DirectionSource` として使えます。入力を省略すると自動では動きません。`controls.reader(Actions.Move)`を渡してください。Action名はゲーム側で定義されます。CharacterActor.x/yはTransformへの便利なアクセサーです。そのspeedオプションは`Motion.speed`を初期化するだけであり、これが唯一の基本速度状態です。ActionMovementなしでカスタム移動Componentを追加したい場合はmovementを省略してください。個別の入力／保存パスは存在しません。座標が別の解像度に合わせて自動的にクランプされたり中央揃えされたりすることはありません。

サブパスセーフな画像にはViteのimportまたは`import.meta.env.BASE_URL + 'player.svg'`を使用してください。実行時の画像には同一オリジンまたはCORS対応のソースが必要です。

### 独自Componentの定義

<!-- playground: 3 -->
```ts
import {
  Component,
  type ComponentType,
  defineComponent,
  Transform,
  type UpdateContext,
} from "@simpludify/runtime";
class Drift extends Component {
  static readonly type: ComponentType<Drift> = defineComponent<Drift>("Drift", [
    Transform.type,
  ]);
  readonly type = Drift.type;
  update({ delta }: UpdateContext): void {
    this.actor.require(Transform.type).x += 20 * delta;
  }
}
```

TypeScriptの再帰的な型推論を避けるため、明示的なトークン型注釈を宣言してください。静的な`type`はget/require/removeで使用される識別子です。インスタンスのtypeはその機能自身を識別します。所有権フックにはprotectedの`onAttach`/`onDisable`/`onDestroy`をオーバーライドします。`onAttach`はActorにアタッチされたときに実行されますが、そのActorはまだSceneに所属していない場合があります。依存関係を読み取り、所有リソースを登録することはできますが、ActorのComponent構造を再帰的に変更することはできません。`onDispose(callback)`は取り外し可能なLIFOクリーンアップを登録します。`Component.dispose`はActorを通じて自身を除去するため、依存制約を尊重します。`onDestroy`および所有クリーンアップの間、依存関係は逆順の破棄が行われるまで読み取り可能なままです。Actorがすでに破棄されている場合、新しいリソースの取得や構造変更は拒否されます。Actor全体の破棄中は`actor.scene`はundefinedになります。

既定のフェーズはコマンド計算用の`ComponentPhase.Update`です。グローバルな実行順序は**Input → Update → Integrate → LateUpdate**であり、その後にポスト更新フック（衝突判定を含む）、シミュレーションTween、タイマー、Sceneコールバックが続きます。MotionはIntegrateを使用し、ActionMovementはUpdateを使用します。入力ポリシーは同じstepに対して`adapter.scale`を設定できます。LateUpdateは移動後のクランプや接触前の発射処理用です。フェーズ内ではActor追加順およびComponent追加順が使用されます。依存要件はフェーズを跨いだスケジューリングを意味しません。フレームコンテキストはdelta（秒）とsceneを公開します。これは再利用されるため、将来のフレームのために保持してはいけません。
