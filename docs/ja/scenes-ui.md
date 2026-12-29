# Scene・状態・UI

[Canvas UI・Flex・Pointer](./specs/canvas-ui.md)も利用できます。このページは引き続きネイティブDOM UIを扱います。

ゲームのルールとDOM表示を分け、型付きScene IDで画面を移動します。メニューとプレイの状態はゲーム側で定義します。

## Sceneを登録する

```ts verify
import {
  Button,
  Character,
  Game,
  Label,
  Action,
  ActionController,
  defineActions,
  KeyboardBindings,
  Panel,
} from "@simpludify/web";

const game = new Game<"menu" | "play">();
const Actions = defineActions({ Move: Action.axis2D() });
game.scene("menu", ({ ui }) => {
  ui(Panel([Label("Ready?"), Button("Start", () => game.changeScene("play"))]));
});
game.scene("play", ({ scene, add, ui }) => {
  const controls = new ActionController(Actions, {
    scene,
    input: game.engine.input,
    bindings: { Move: KeyboardBindings.WASD },
  });
  add(Character({ movement: controls.reader(Actions.Move) }));
  ui(Panel([Button("Menu", () => game.changeScene("menu"))]));
});
await game.run("menu");
```

`run`をawaitしてから`changeScene`します。準備の間は旧Sceneが動き続け、準備失敗なら旧Sceneを保ちます。既定では切り替え前のSceneを破棄し、同じIDへ再入場すると新しいインスタンスを作ります。保持する場合は、Gameの`sceneRetention: "retain"`か登録時の`{ retention: "retain" }`を指定します。[Sceneの保持と再開](api/runtime.md#sceneの保持と再開)。

## 非同期準備とキャンセル

setupはPromiseを返せます。contextの`signal`をロードへ渡し、await前に`onDispose`へ片付けを登録します。Gameを破棄すると保留遷移をキャンセルし、Sceneを破棄すると対応するsetupのsignalが中断されます。contextの`assets`から取得した素材は、保持中も含めてSceneの破棄まで存続します。任意のPromiseを強制停止することはできません。

CoreのScene状態はPreparing → Ready → Active → Inactive → Disposedです。Webはアセット準備と表示の整合性を担当します。WebのScene factoryから`Engine.activate`や`markReady`を直接操作しないでください。

## 状態をUIへ反映する

`Label.setText`は値が変わったときだけ表示を更新します。ゲーム側モデルを通常のコードで読み取るか、変更イベントから反映します。

```ts
const score = Label("Score 0");
scene.events.on(
  ScoreChanged,
  (state) => {
    score.setText(`Score ${state.score}`);
  },
  scene,
);
ui(Panel([score]));
```

Signal Runの`Round`はHP・スコア・残り時間・勝敗を Runtime と Gameplay で扱い、WebのSceneがラベルと遷移へ結び付けます。全状態を自動シリアライズするストアはありません。

## レイアウトと操作

PanelはColumnが既定、`Layout.Row`は折り返し、Gridは自動配置します。`Placement.Top` / Center / Bottom、`Theme.Dark` / Light、部分的なtokensを選べます。DOM UIはCameraのzoomに影響されません。 tokensのbackground/surface/text/muted/accentはブラウザが受け付けるCSS色、fontは引用符・CSSエスケープを含むフォント名とフォールバック列です。背景画像関数は色として利用できません。不明なテーマ名は`INVALID_THEME`、不明なトークン名や空値、不正な色・危険なフォント構文は`INVALID_THEME_TOKEN`で拒否します。

Buttonはネイティブ要素でTab・Enter/Spaceに対応します。同期handlerではフォーカスを保ちます。非同期handler実行中はaria-disabled／aria-busyと重複実行ガードで再操作を抑止し、Tab対象から外します。現在のフォーカスを不必要に失わず、WASD等の未消費ゲームキーを継続できます。失敗は診断へ渡します。handlerへ渡るAbortSignalはUI破棄で中断されます。固定CSS配置は独自にクリッピングを検証してください。

## 所有権とエラー

購読・タイマー・ActionSourceはScene/Actor/Componentへ所有させます。独自DOMリスナーはsetupのsignal、または明示的なcleanupを使います。破棄は冪等で、あるcleanupが失敗しても他を実行します。

切り替えの準備前エラーは旧Sceneを維持しますが、コミット後のライフサイクル通知エラーは新Sceneを巻き戻しません。更新中の変更も自動ロールバックしません。詳細は[Architecture](architecture.md)に記載しています。
