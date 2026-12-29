# SDK の利用パターン

[Run To Exit](https://github.com/oz-coden/Run-To-Exit) をソースの直接参照から npm パッケージへ移行したときの例をもとに、[分割版 SDK](packages.md) を独立したプロジェクトで使う方法を紹介します。

## インストールと配布

[導入ガイド](../npm.md)に従ってゲームを作成し、生成した `.sdk/` と lockfile をコミットします。CI では `npm ci` を実行します。Web はRuntime の標準 API を再公開します。各モジュールにはパッケージの公開入口からアクセスしてください。

バンドルしたゲームを再配布する際は、依存パッケージのライセンス本文とnoticeを含めてください。**実際にロックされた本番依存関係**を確認してください。推移的依存パッケージの中には、公開アーカイブからライセンスファイルが欠落しているものがあります。自動通知ジェネレータは、欠落を暗黙に無視するのではなく明示的に報告するべきです。

## Canvas HUDとゲームワールドViewportの連動

Canvas UIはCSSサイズのレイアウトを使用し、ワールド描画はGameのViewportによって制御されます。Flex で計算した領域を `bindViewport` に渡すと、HUD の高さが変わっても表示範囲が追従します。

```ts
const region = CanvasPanel([], { grow: 1, pointerEvents: "none" });
const ui = context.canvasUI(
  CanvasColumn([hud, region, hint], { height: "100%" }),
);
game.bindViewport(ui, region);
```

このバインディングはレイアウト変更、テキスト折り返し、UI scale、ホストのリサイズに自動追従します。解決されたUI単位をCSS Viewportピクセルに変換し、空領域をクリップし、UIまたは領域ノードが破棄された際に自動解除されます。ワールド入力を遮らないよう、操作のないスペーサー領域には`pointerEvents: "none"`を指定してください。[APIリファレンス](../api.md)および[SDK統合ラボ](../../../examples/sdk-integration/README.md)を参照してください。

ポインターのワールド座標変換には、ブラウザのクライアント座標をタイルサイズで割るのではなく、`tilemap.worldToTile`を使用してください。

## CanvasとDOMのフォーカス統合

Canvasコントロールは指示エディタやページ切り替え可能なイベントログも構成できます。有界なフォームにはScrollを使用し、シミュレーション更新中もノードの同一性を保持し、構造変更後に論理フォーカスを復元します。

- キーボード操作可能なマップ領域には、アクセス可能な名前、可視のフォーカス状態、選択中セルのテキスト説明を与えます。矢印キーは**その領域にフォーカスがあるときのみ**使用し、DOMのテキストや数値入力欄がキーを所有できるようにします。
- 行の挿入・削除・並べ替えの後にDOMコマンド列を再構築する際は、フォーカスを引き継ぐ生存コントロールを特定します。古いDOM要素ではなく論理行の同一性を優先してください。
- アクセシビリティ／ミラーサポートを通じてCanvasコントロールを期待通りのTab順序に保ち、CanvasとDOMの間のフォーカス遷移をテストします。
- 狭幅画面のスクロールやネイティブ編集の挙動を含め、実際のポインター／タッチ入力をキーボード入力とは個別にテストします。

## 決定論的ワールド状態と表示Tween

ターン制や整数ステップのゲームでは、**まず離散的なワールド状態をコミット**し、`scene.presentationTweens`を使って*独立した*数値表示進行度をアニメーションさせます。表示フレームが衝突、占有、ドアの開閉スケジュール、リプレイ状態に影響を与えることは絶対に避けてください。

以下のパターンはその分離を示しています。`renderBetween`はゲーム側に属し、2つの変更不可なワールドスナップショットを読み取ります。

```ts
import { Tween, Easing } from "@simpludify/web";

const display = { progress: 1 };
let oldWorld = world;
let newWorld = world;
let active: ReturnType<typeof scene.presentationTweens.play> | undefined;

function showCommittedWorld(committed: World) {
  active?.finish(); // 前回の有限アニメーションを完了
  oldWorld = newWorld;
  newWorld = committed;
  display.progress = 0;
  active = scene.presentationTweens.play(
    Tween.to(Tween.property(display, "progress"), 1, {
      duration: 0.24,
      easing: Easing.InOutCubic,
    }),
    { owner: scene },
  );
}

context.onUpdate(() => renderBetween(oldWorld, newWorld, display.progress));
```

これは**パターンスケッチ**であり、そのままコピー＆ペーストして動作するスタンドアロン例ではありません（`world`、`World`、`renderBetween`はアプリケーション側のシンボルです）。ステップの急速な進行や初期状態へのリスタート時には、古いアニメーションを完了させるかキャンセルするかを決定し、端点を適切にリセットしてください。Scene所有権により、Scene破棄時のクリーンアップが保証されます。

[Tweenとアニメーション](tween.md)および[Tween lab](../../../examples/tween/README.md)を参照してください。

## 実行可能な統合例と独立スターター

[SDK統合ラボ](../../../examples/sdk-integration/README.md)は、Flexが所有するワールド領域、DOM/CanvasのTab移動、表示専用の離散Tween、Sceneの差し替えを実証しています。

[独立 npm/Vite スターター](../../../templates/npm-vite/README.md) では、レイアウトに追従する Viewport とゲームパッドの Binding を設定できます。CI は Windows と Linux で現行 SDK を使い、CSS、Scene の開始と破棄、Pages 用の `--base`、ライセンス欠落の検出、導入ガイドのコードを検証します。
