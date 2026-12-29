# 基本概念

便利なプリセットと、組み合わせ可能な小さな部品を両立します。ゲーム固有のルールは通常のTypeScriptで表現できます。

## 責務と所有権

Simpludify では **Actor** に **Component** を組み合わせてゲーム内の対象を作ります。たとえば `Transform` で位置を決め、`Renderable` で外見を設定し、`Motion` に速度と方向を渡すと、画面内を移動するキャラクターになります。入力に追従させるには `ActionMovement` を追加します。

以下の例は `@simpludify/runtime` の `Engine` を使います。ブラウザを使わずにゲームのルールを検証できます。[最小構成の Core](specs/packages.md) には標準の入力処理や乱数ストリームは含まれません。ブラウザでは Web の `Game` が Runtime と描画・入力デバイスを接続します。

| 概念      | 担当                                               | 寿命                                                             |
| --------- | -------------------------------------------------- | ---------------------------------------------------------------- |
| Engine    | 現在のScene、入力の固定、明示的な時間更新、乱数    | アプリケーションが所有                                           |
| Scene     | Actor 集合、タイマー、ローカルイベント             | 遷移時に破棄するのが既定。`retention: "retain"` で再入場まで保持 |
| Actor     | ゲーム内の識別可能な対象（プレイヤー・敵・壁など） | 1つのSceneに所属。削除は破棄                                     |
| Component | データまたは再利用可能な機能（Transform、Motion）  | 1つのActorに所属                                                 |
| EventBus  | 任意の型付き同期通知                               | 明示した所有者が管理                                             |
| Web Game  | 画面描画、ブラウザ入力、非同期Scene準備、UI表示    | `dispose()`で解放                                                |

SceneやComponentを破棄後に再利用するAPIではありません。`remove`は一時的な取り外しではなく終端の破棄です。

## Actorを組み合わせる

<!-- playground: 1 -->
```ts
import { Actor, Motion, Renderable, Transform } from "@simpludify/runtime";

const actor = new Actor({ id: "courier" });
actor.add(new Transform({ x: 120, y: 200 }));
actor.add(new Renderable({ width: 24, height: 24, color: 0x73e3c0 }));
actor.add(new Motion({ speed: 80, x: 1, y: 0 }));
scene.add(actor);
```

依存Componentは先に追加します。RenderableとMotionはTransformを必要とします。同型Componentの重複、インスタンスの共有、依存先の先行削除は診断エラーになります。非表示のActorやTransformを持たないロジック専用Actorも作れます。

## 独自Component

<!-- playground: 2 -->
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

`type`は名前文字列ではなく識別トークンです。`actor.get(Drift.type)`は型の付いた値かundefined、`require`は存在しなければエラーを返します。依存宣言は構造上の制約であり、自動スケジューラではありません。

## イベントは任意

状態を通常の変数として読み書きしても、Componentから問い合わせても構いません。複数の利用先へ通知する場面では型付きイベントを使えます。

<!-- playground: 3 -->
```ts
import { defineEvent } from "@simpludify/runtime";
const ScoreChanged = defineEvent<{ score: number }>("ScoreChanged");
scene.events.on(
  ScoreChanged,
  ({ score }) => label.setText(String(score)),
  scene,
);
scene.events.emit(ScoreChanged, { score: 1 });
```

最後の所有者引数でScene・Actor・Componentの寿命に購読を結び付けます。別のバスへ購読する場合にも有効です。同期通知は登録順です。同一トークンの同一バスへの再帰配送とPromiseを返すハンドラは診断対象です。非同期処理は別に所有して開始してください。

## 更新順序と変更

各`Engine.step`は決定論的な順序で実行されます。

1. delta を検証し、初回は Scene を有効化する。このステップで更新する Actor、Component、タイマー、シミュレーション Tween を確定し、入力を読み取る。
2. 一時停止中も `onPressed` を配信する。この時点で停止中なら 3〜7 を飛ばす。ここで再開した場合は同じステップで更新に進む。
3. 全ActorのInputフェーズComponentを実行する。
4. UpdateフェーズComponent（ActionMovementやカスタム移動ポリシーによるコマンド計算）を実行する。
5. IntegrateフェーズComponent（MotionがTransformへ速度を適用）を実行し、続いてLateUpdateフェーズComponent（位置のクランプや移動後処理）を実行する。
6. ポスト更新フックを実行（CollisionWorldの位置補正、接触検出、イベント配信）。
7. シミュレーションTween、シミュレーションタイマー、`Scene.onUpdate` を進める。
8. ホストへ戻る。Web は 1 フレームに複数の固定ステップを処理でき、オンデマンド描画では状態に変化がないフレームの描画を省ける。

同一フェーズ内ではActor・Componentの追加順で実行されます。追加したActorやComponentの更新は**次のステップから**開始され、削除や無効化は後続フェーズの実行を即時抑止します。`onUpdate`で直接動かした座標への接触判定は次のステップになります。通常の移動はComponentに配置してください。[標準移動と独自Component](specs/movement.md)も参照してください。

## ゲーム固有のモデル

落ち物パズルなら盤面配列・回転・行消去を通常のゲームロジックにし、Actor/Renderableは表示、入力は操作、UIは得点を担当できます。グリッド判定にColliderを使う必要はありません。[Blockfall](../../examples/blockfall/README.md)はこの構成を実装したサンプルです。7-bag・回転・ホールド・ゴースト・得点はゲーム側に置き、公開APIによる入力・Scene・描画から分離しています。
