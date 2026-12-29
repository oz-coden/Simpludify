# Game・Scene と実行環境

[API 一覧](../api.md) · 起動と既定値、イベント、タイマー、Scene の保持、ヘッドレス実行

`@simpludify/runtime` には DOM に依存しない入力処理があります。[型安全なAction入力](../specs/action-input.md)で論理ボタン／軸、キー割り当て、入力元の合成、更新境界を定義します。`@simpludify/web`はRuntimeを再exportし、Game、PixiRenderer、ブラウザ入力、DOM UI、スコープ付き標準CSSを追加します。すべてのモードオブジェクトに対応するUnion型をexportします。公開版は[互換性一覧](../compatibility.md)で確認できます。

`@simpludify/core` が Scene、Actor、Component、タイマー、固定時間更新を扱います。SDK 内の依存は Foundation、Scene、Time のみです。最小構成は `createHeadlessEngine()` または `new Engine()` で起動します。任意で渡す `input` はエンジンが所有し、終了時に破棄します。

Core 0.10 の標準機能をまとめて使う場合は、直接依存と import 先を `@simpludify/runtime` に変更します。`createDefaultEngine({ seed: 42 })` と `new Engine({ seed: 42 })` は入力、シード付き乱数、詳細なスナップショットを備え、リプレイにも対応します。ブラウザでは従来どおり `@simpludify/web` の `new Game()` を使えます。

プラグインは最初のステップの前に `engine.use(install)` で登録します。同期関数の install はエンジンを受け取り、後始末用の関数を返します。破棄時には登録の逆順で各関数を一度ずつ実行します。

インストール中はステップを実行できません。最初のステップが一時停止中でも、入力の処理前に Scene を有効化します。解除操作でそのステップから更新を再開でき、タイマーも通常どおり処理されます。非アクティブ化の通知中に追加した `onDeactivate` は次回から呼ばれます。

## 最小のゲームと既定値

```ts verify
import {
  Action,
  Character,
  defineActions,
  Game,
  KeyboardBindings,
} from "@simpludify/web";

const parent = document.querySelector<HTMLElement>("#app");
if (!parent) throw new Error("Missing #app");
const game = new Game({ parent });
const Actions = defineActions({ Move: Action.axis2D() });
const controls = game.actions(Actions, { Move: KeyboardBindings.WASD });
game.add(Character({ movement: controls.reader(Actions.Move) }));
await game.run();
```

移動キーを使うには、ゲームのホスト領域をクリックするかTabでフォーカスします。Gameはautofocusしません。parentを省略した場合、ホスト要素はdocument.bodyに追加されます。フルスクリーン表示にするには親要素／ページに高さを指定してください。既定のホストCSSは幅・高さ100%で最小の高さ20remです。エンジンが所有するボタンは決定／ナビゲーションキーを消費しますが、無関係なゲーム用キー割り当ては通過させます。ネイティブのテキスト／数値／Select編集は自身のキーを専有し、ブラウザの移動入力をクリアします。TabはUIおよびページの順序でフォーカスを移動します。[キーボード優先順位とフォーカス](../specs/canvas-ui.md#ホバーとキーボード入力の優先規則)を参照してください。ゲームを取り除く際は`game.dispose()`を呼び出します。

**未リリースのソース版**では、親要素に高さまたは縦横比を指定し、`--s-min-height: 0` を設定すると、小さな枠にも盤面を収められます。例えば `#board { width: 100%; aspect-ratio: 10 / 7; --s-min-height: 0; }` なら、文字を拡大しても幅 300px の盤面は高さ 210px に収まります。ホストは親要素のコンテンツ領域に合わせ、論理解像度、縦横比の補正、画素密度は個別に設定できます。高さを決めずに最小高を外すと表示領域がつぶれることがあります。

| Game option    | 既定値                        | 意味                                                                                 |
| -------------- | ----------------------------- | ------------------------------------------------------------------------------------ |
| parent         | document.body                 | 既存の親要素。Game自身が追加した子要素のみを除去                                     |
| resolution     | `{ width: 800, height: 450 }` | 正の論理表示範囲（論理解像度）                                                       |
| aspect         | Aspect.Fit                    | Fit / Fill / Adaptiveのワールド表示方式                                              |
| camera         | `new Camera()`                | 変更可能なx/yワールド原点と正のzoom                                                  |
| viewport       | full host                     | x/yオフセットを含む、ホストローカルの明示的なCSSピクセル矩形                         |
| pixelRatio     | min(devicePixelRatio, 2)      | 物理バッキングバッファ密度。ワールド単位からは独立                                   |
| theme          | Theme.Dark                    | DarkまたはLightセマンティックトークン                                                |
| tokens         | 上書きなし                    | background/surface/text/muted/accent/fontの部分的上書き                              |
| seed           | automatic                     | 指定時は検証済みのuint32初期乱数seed                                                 |
| maxDelta       | 0.05 秒                       | 可変ステップで speed を掛ける前の経過時間の上限                                      |
| speed          | 1                             | 通常のシミュレーションに掛ける正の倍率。表示と Replay の時計は独立                   |
| fixedStep      | 未指定（可変）                | `{}` を渡すと 1/60 秒刻み。1 フレームに最大 8 ステップ、取り込む時間の上限は 0.25 秒 |
| renderMode     | `RenderMode.Continuous`       | [描画モード](grid.md)は連続描画、必要時描画、イベント駆動（未リリース）から選択      |
| sceneRetention | `"dispose"`                   | Scene 登録ごとに `retention` で上書き可能                                            |
| assets         | `cacheEntries: 16`            | [未使用のリソースを保持する件数](audio.md)。0 で最後の参照を解放したときに破棄       |
| renderer       | PixiRenderer factory          | Game所有のHTMLElementを受け取り、WebRendererPortを返す                               |
| frames         | RAF driver                    | FrameDriverの要求／キャンセル。コールバックは非同期                                  |
| logging        | `{ console: true }`           | 診断の購読とは独立にConsole出力を設定する                                            |

`Game.gamepads`は所有されたGamepadInputアダプターです。`bind(controller, { index, bindings?, deadZone?, mapping? })`は、enabled/clear/dispose、assign、rebindを備えたcontroller所有のGamepadSourceを返します。デバイスのスナップショットとonChangeは、推定されたボタン表示名とは別にブラウザの実際の状態を公開します。[ゲームパッドAPI](../specs/gamepads.md)を参照してください。`ActionSource.enabled`、`KeyboardSource.enabled`、コントローラーごとの`keyboardEnabled`は、readerやActorを差し替えることなく既存の入力経路をゲートします。[入力元の契約](../specs/action-input.md#入力元の有効化とゲームパッド)を参照してください。

`Game.add(actor)`は渡されたActor自身を返し、runの前でも実行中でも動作します。`Game.remove(actorOrId)`は現在のSceneの構成員を破棄し、存在していたかどうかをブール値で返します。別のSceneの準備中であっても、これらのメソッドは常に現在のSceneを対象とします。準備中の候補Sceneには、ステージされたcontextのadd/sceneを使用してください。

`Game.scene(id, setup)`は一意のfactoryを登録します。`Game<'menu' | 'play'>`のように型引数を指定すると、コンパイル時にIDを制限できます。`setup` は `SceneContext` を受け取ります。Scene と素材には `scene`・`assets`・`signal`、生成と表示には `add`・`ui`・`canvasUI`、入力には `actions`・`pointer`・`virtualInput` を使います。アニメーションには `tweens` と `presentationTweens`、ライフサイクルには `onUpdate`・`onActivate`・`onDeactivate`・`onDispose` があります。非同期setupも許容されます。キャンセル可能な処理にはsignalを使用し、awaitの前に破棄クリーンアップを登録してください。`run(id?)`は共有の起動Promiseを返し、changeSceneの前にこれをawaitします。`changeScene(id)`は準備完了Promiseを返し、直近の保留中IDと同じ重複リクエストはまとめ、異なるIDはキューに入れ、完了後の再訪問では既定で新しいSceneインスタンスを作成します。保持はSceneの登録時に設定できます。コミット前のsetupやアセットの失敗では現在のSceneが維持されます。ライフサイクルコールバックのエラーは、コミット後に新しいSceneを維持したまま報告されます。`Game.dispose()`は同期的かつ冪等であり、処理待ちの遷移を速やかに中断します。

`Game.bindViewport(ui, node): () => void`は、マウントされたGame所有のCanvas UIの専用レイアウト領域をワールドViewportに連動させます。解決済みbounds × UI scaleをCSSピクセルで適用し、描画とポインター変換の前に反映します。これはDPRや論理解像度から独立しています。既存のaspect/camera投影はそのまま機能します。UIごとに1つの連動が許可され、再割り当ては安全で、返された解除関数は冪等です。UIまたは領域ノードの破棄により連動は解除されます。準備中のUIは現在のSceneに影響を与えません。`setViewport`による手動フォールバックも維持され、連動解除時に復元されます。非表示・無効・サイズ0の領域はワールドの描画と入力を完全にクリップし、その空領域での変換はワールド上の意味を持ちません。スクロールしない専用スロットを使用してください。これは任意の入れ子マスクではありません。[SDK統合ラボ](../../../examples/sdk-integration/README.md)を参照してください。

`game.dispose()` は画面を取り外し、入力とフレーム要求を停止して、所有するPixi資源を同期的に解放します。WebGL2ではコンテキストの解放要求だけが後から実行される場合があります。`await game.disposeAsync()` は同じ冪等な終了処理を開始し、描画アダプターが提供する任意の `whenReleased()` も待ちます。標準描画では遅れて完了した初期化と解放要求までが対象です。GPUメモリの物理的な回収完了を保証するものではありません。WebGL2は待ち時間0のフェンス確認をイベントループに制御を返しながら繰り返します。フェンスが使えない場合、確認失敗時、10秒の確認期限を過ぎた場合はその時点で解放を要求します。ブラウザのタイマー制限やドライバーによって完了が遅れることがあります。WebGL1とCanvas2DはPixi本来の終了処理を使います。

`Game.whenReady`は観測された現在のプレゼンテーションを同期し、最新の要求に追従して、準備完了した状態を描画してからresolveします。破棄または差し替えられた要求はブロックを停止します。現在の失敗は、無関係な未完了ロードがあっても速やかにrejectします。過去の表示は実行時エラーでも維持されます。プレゼンテーションの破棄は`GAME_DISPOSED`でrejectします。これは独立した画面遷移や将来の代入を待つものではありません。[動的描画と画像待機](../specs/rendering.md)を参照してください。 Sceneを保持する場合も、表示を取り外すと待機中の `whenReady()` は `GAME_DISPOSED` で終了します。セットアップや描画準備中に候補のSceneを破棄すると、その遷移は `SCENE_DISPOSED` で失敗し、次の要求を処理できます。

`fixedStep?: { step?, maxSteps?, maxFrameDelta? }`を指定すると、Webで有界の固定ステップ蓄積を選択できます。省略時は可変RAFが既定です。`Game.playReplay(data, { scene, controllers, expectedMetadata? })`は、最初のScene factory内において、新しいEngineの最初のstepの前に再生を設定します。`stopReplay()`でこれを解除します。[Replayの契約と例](../specs/replay.md)を参照してください。

## Scene・イベント・タイマー

<!-- playground: 4 -->
```ts
import { Actor, defineEvent, Scene } from "@simpludify/runtime";
const Damage = defineEvent<{ amount: number }>("Damage");
const scene = new Scene("arena");
const actor = scene.add(new Actor());
const off = scene.events.on(Damage, ({ amount }) => console.log(amount), actor);
scene.events.emit(Damage, { amount: 2 });
off(); // actorが破棄された際にも自動解除
scene.after(1, () => console.log("one simulation second"), actor);
```

Sceneの状態は**Preparing → Ready → Active → Inactive → Disposed**です。`markReady`は同期処理です。`Engine.activate`は利便性のためPreparing状態のヘッドレスSceneをReadyにしてアクティブ化できます。`Engine.step`は最初の更新の前に既定のSceneをアクティブ化します。EngineによるScene差し替えは既定で旧インスタンスを破棄します。`Engine.activate` に `{ previous: "retain" }` を渡すと、同じEngineで再活性化できます。破棄済みのSceneは終端状態です。アクティブ化の前に`onActivate`を登録してください。UIレイアウトはWebのrun/changeSceneをawaitした後に利用可能になります。`onActivate`/`onDeactivate`/`onPostUpdate`/`onUpdate`/`onDispose`はコールバックを登録し、登録解除関数を返します。登録解除関数自体はクリーンアップを実行しません。破棄済みの所有者や破棄予定の非アクティブSceneでは、新たなリソースの取得はエラーになります。保持中の非アクティブSceneは取得できます。初期の既定アクティブ化は合成入力を保持し、Sceneの差し替えは入力をクリアします。

`Scene.events`、`Actor.events`、`Component.events`は遅延初期化されるローカルイベントバスです。アプリケーション所有の明示的なスコープには`new EventBus()`および`new Lifetime()`が利用可能です。これらは自身でdisposeしてください。`bus.on(token, handler, owner?)`は冪等な登録解除関数を返します。バスまたは任意の所有者が破棄されると購読が解除されます。同名のイベントトークンであっても互いに区別されます。`emit`は同期的で登録順に配信されます。配信中の追加は次回のemitを待ち、除去は即座に有効になります。異なるトークンのemitは深さ優先でネストできますが、同一バス上での同一トークンの再帰的配信は拒否されます。エラーが発生しても対象の全ハンドラが実行され、失敗は`AggregateError`としてスローされます。Promiseを返すハンドラは`EVENT_ASYNC_HANDLER`を引き起こし、そのrejectionは消費されてエミッターに集約エラーが渡されます。非同期処理は同期配信の外側で明示的に管理してください。

`scene.after(delay, callback, owner?)`は有限・非負の秒を受け付けます。0秒は次のstepで発火します。`scene.every(interval, callback, owner?)`は正の秒数を要求します。どちらもキャンセル関数を返し、アクティブなScene stepでのみ動作し、Sceneまたは任意の所有者と共にキャンセルされます。タイマーの適格性は、ActionコールバックおよびすべてのScene更新フェーズの前の`Engine.step`境界で捕捉されます。更新フェーズ、接触配信、タイマーコールバック、またはScene.onUpdate中に登録されたタイマーは、次のstepで初めて進みます。繰り返しタイマーは1stepにつき最大1回発火し、予定間隔の端数を維持しながら、飛び越えた反復は破棄します。ActorやComponentの無効化（disable）は所有タイマーを一時停止しません。

## Sceneの保持と再開

Gameは既定で切り替え前のSceneを破棄します。`new Game({ sceneRetention: "retain" })` では登録済みSceneを既定で保持します。`game.scene(id, setup, { retention: "dispose" })` または `"retain"` で個別に上書きできます。

非アクティブの保持Sceneでは、Actor、タイマー、Tween、購読、Assetスコープの所有権を維持します。シミュレーション、描画、通常の入力を止め、進行中のAssetロードは継続できます。再入場では同じSceneモデルからブラウザ表示を作り直し、活性化フックを再実行します。現在の保持Sceneへの遷移は再初期化せず完了します。破棄方針のSceneはこれまでどおり、新しいインスタンスを作ります。Gameの破棄時は保持Sceneも解放します。

## ヘッドレス実行

<!-- playground: 7 -->
```ts verify
import {
  Action,
  ActionController,
  Character,
  defineActions,
  Engine,
} from "@simpludify/runtime";
const engine = new Engine({ seed: 42 });
const Actions = defineActions({ Move: Action.axis2D() });
const controls = new ActionController(Actions, {
  scene: engine.scene,
  input: engine.input,
});
engine.scene.add(Character({ movement: controls.reader(Actions.Move) }));
const automatic = controls.createSource();
automatic.set(Actions.Move, { x: 1, y: 0 });
engine.step(1 / 60);
console.log(engine.snapshot().actors);
engine.dispose();
```

`Engine.step`は上限なしで有限・非負の秒数を受け取ります。すべてのonPressedコールバックを配信する前に、アクティブなすべてのActionControllerを捕捉します。UpdateContextはdeltaとsceneを供給します。入力の依存関係はグローバルの生フレームから読み取るのではなく、明示的に注入されます。`ActionController.value`/button/eventsを読み取るか、型付けされたreaderをComponentに注入してください。[Action入力](../specs/action-input.md)でボタン、軸、合成、割り当て変更、所有権、境界の意味を定義しています。

`Engine.pause/resume`およびWebの`Game.pause/resume`は冪等です。一時停止されたstepはAction入力をキャプチャしonPressedコントロールをディスパッチしますが、その境界でresumeされない限りシミュレーションをスキップします。状態変更により保持された入力と保留エッジがクリアされます。Gameは描画とDOM UIを継続し、フレームのタイムスタンプをリセットします。Sceneの差し替えは入力をクリアし、disposeはコントローラーとソースを解放します。`Engine.random`は実際の初期seedと名前付き独立ストリームを持つ所有されたRandomManagerです。[乱数・Replay・固定ステップ](../specs/replay.md)を参照してください。`Engine.snapshot()`はSceneの状態、経過時間、PRNG状態、デバイスキー診断、一般的なActor/Transform状態をコピーします。

### デバイスアダプターと文字入力

Gameは単一のBrowserInputを自動的に所有し、フォーカスされた物理的な`KeyboardEvent.code`の値を**アクティブなAction割り当てのみ**にルーティングします。ネイティブコントロール、contenteditable、IME変換は除外されます。blur、非表示、フォーカス変更によりブラウザの入力寄与が解放されます。タッチやAI操作には`controls.createSource()`を使用し、合成キーボードイベントを発生させることはありません。

`InputSystem.createKeyboardSource(owner?)`は、キーボードアダプターの実装や物理割り当てのテスト用です。検証済みのKeyCode値のみを受け入れ、個別にdispose可能で、ゲーム状態を読み取ることはできません。`InputSystem.snapshot()`は物理キー診断を報告し、sourceCountはデバイスと論理ハンドルの数をカウントします。暗黙のスクリプトソースは存在しません。`InputSystem.clear()`は生きたハンドルを保持したまま、すべてのソースと保留エッジを静かにフラッシュします。Gameに2つ目のBrowserInputをアタッチしてはいけません。

テキストおよびIMEの確定には、KeyCodeではなくネイティブのinput/textareaのvalue、input、およびcompositionイベントを使用します。[タイピングレシピと現在の制約](../specs/action-input.md#文字入力タイピングゲーム)を参照してください。Canvasテキスト編集はRuntimeで論理ドラフト／選択／変換契約を保持し、ネイティブ編集／IMEをHostに委任します。[ネイティブ文字編集契約](../specs/text-input-design.md)を参照してください。
