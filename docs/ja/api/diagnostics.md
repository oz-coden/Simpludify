# 診断と拡張

[API 一覧](../api.md) · ログの購読、Renderer の差し替え、エラー処理

起動前に `game.logger.subscribe()` で診断を購読します。[旧版からの移行](../migrate-0.2.0.md)では削除されたエラー通知 API と移行例を確認できます。

## Loggerと診断

`game.logger` で `debug`、`info`、`warn`、`error` を使えます。`new Game({ logging: { console: false } })` でConsole出力を停止します。`minimumLevel` はConsoleの最低レベル、`deduplicate: false` は連続する同一ログの出力抑制を無効にする設定です。

`game.logger.subscribe(handler, owner?)` は出力設定にかかわらず、重複を含む診断を受け取ります。戻り値で購読解除でき、`LifetimeOwner` を指定すると所有者の破棄にも連動します。コールバックの例外と同期的な再帰ログは診断の配信境界で処理します。Loggerは履歴を保存しません。

診断は `code`、`source`、`fatal`、`details`、元の `cause` を保持できます。`fatal` は処理側の停止判断を表し、`logger.error()` 自体はゲームを停止しません。エンジンのConsoleと画面には安全な要約を表示します。`run()`、`changeScene()`、`whenReady()` のPromiseの拒否は各呼び出し元で処理します。次の例では準備中のエラーも受け取るので、別途処理する場合は `source` で絞り込んでください。

```ts verify
import { Game } from "@simpludify/web";

const game = new Game({ logging: { console: false } });
game.logger.subscribe((entry) => {
  if (entry.level === "error")
    console.error(entry.source, entry.cause ?? entry.message);
});
await game.run();
```

## Rendererポート・診断・移行

`RendererPort`はinit()、prepare(scene)、resize(cssWidth, cssHeight, dpr)、dispose()を公開します。`PreparedScene`はrender(view)、任意のready()、dispose()を公開します。描画は生きた状態を読み取ります。カスタムアダプターはキャンセル、構造変更、および冪等なクリーンアップを処理しなければなりません。PixiRendererはRenderer内で解決されたURLによって画像を共有します。Visualは独立した外観と保留中／コミット済みのリースを保持します。最後の解放によってロードの中断または共有Texture/TextureSourceの破棄が行われます。診断機能は要求に応じてpresentations、visuals、textures、imageReferences、imageEntries、pendingImagesを返します。pendingImagesは待機中のVisualではなく、一意の基底ロード数をカウントします。[画像共有・URL同一性・準備完了](../specs/rendering.md)を参照してください。

`WebRendererPort` はRuntimeの描画契約に任意の表示機能と、終了処理の完了を待つ `whenReleased()` を追加します。Canvas UIには `prepareCanvasUI(ui, routing)`、仮想入力の表示には `prepareVirtualInput(input)` を実装します。戻り値の表示オブジェクトは取り外し時に破棄します。Canvasのレイアウト単位はホスト内のCSSピクセルです。`setWorldMask(scene, regions?)` は検証済みの領域のコピーを受け取り、保持中のSceneの設定を再表示時にも使います。要求した機能を描画側が実装していない場合は `RENDERER_CAPABILITY` が発生します。

`EngineError`はcode/message/detailsおよびtoJSONを保持します。所有権／状態の診断には、ACTOR_OWNERSHIP、DUPLICATE_ACTOR、COMPONENT_OWNERSHIP、COMPONENT_MISSING、COMPONENT_DUPLICATE、COMPONENT_CYCLE、COMPONENT_REQUIRED、COMPONENT_PHASE、SCENE_STATE、SCENE_OWNERSHIP、TRANSITION_REENTRANT、STEP_REENTRANT、EVENT_REENTRANTが含まれます。破棄されたスコープは新しいリソースの取得を拒否します。ユーザーエラーは通常のError/AggregateErrorのままです。

初期の Actor・入力・描画 API の置き換え先は[旧 API 対応表](../migrate-0.2.0.md#初期の-api-からの移行)にまとめています。
