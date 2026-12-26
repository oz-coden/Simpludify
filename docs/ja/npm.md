# npm SDKからゲームを始める

**0.4.0 開発版**では、リポジトリのソースから [Vite スターター](../../templates/npm-vite/README.md) を作成します。分割後の API を使う場合はこの方法を選んでください。npm の公開済み 0.3.0 を使う手順は第 2 節にあります。 [パッケージ互換性](compatibility.md)で版の組み合わせを確認できます。

## 1. 必要な環境とパッケージ

- 開発用のNode.js 22.12以上とnpm。CIではNode 24を使用します。
- ES2022、ResizeObserverに対応したモダンブラウザ。自動動作検証の対象はChromium/WebGLです。他ブラウザの互換性は未確認です。
- Viteなど、ESMとCSS importを扱うブラウザ用バンドラー。

| パッケージ         | 内容                                                                                                                                                                 |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@simpludify/core` | Scene・Actor・Component、Grid・Geometry・Tilemap、Collision、Tween・Animation、Event・Timer、Camera、Canvas UIのモデル。DOM・PixiJSへの依存なし。Node.jsでも利用可能 |
| `@simpludify/web`  | Game、PixiJS描画、ブラウザ入力、Canvas UI・DOM UIの表示。Core APIを再export。CoreとPixiJSは依存として自動導入                                                        |

ブラウザゲームではWebだけをインストールすれば使えます。CommonJS、Node/SSR上でのWeb起動、Electron/Tauriの配布ツール、エディター、画像素材、リポジトリ専用CLIは含みません。

### 開発版をそのまま使う

このガイドと同じ版のリポジトリのルートから実行します。

```sh
npm ci
npm run create -- ../my-game
cd ../my-game
npm install
npm run dev
```

ゲームは `main.ts`、HTML と高さの設定は `index.html` にあります。`.sdk/` に全 SDK アーカイブが入り、`package.json` のファイル依存と overrides が間接依存も同じ版に固定します。最初のインストール後に生成される lockfile と一緒に保存してください。再インストールは `npm ci`、型検査は `npm run check`、配信用ビルドは `npm run build -- --base /my-game/` です。スターターと本体は独立しており、生成後にエンジンを変更しても自動更新されません。[個別のパッケージ](specs/packages.md)も利用できます。

ブラウザを使わずに一部の機能だけ使う場合は、[パッケージを指定して作成](specs/packages.md)できます。

## 2. 公開済み 0.3.0 で手動作成する場合

既存の公開版用の手順です。開発版で作成したプロジェクトではこの節をスキップしてください。

```sh
mkdir my-game
cd my-game
npm init -y
npm pkg set type=module
npm pkg set scripts.dev=vite scripts.build="tsc --noEmit && vite build" scripts.preview="vite preview"
npm install --save-exact @simpludify/web@0.3.0
npm install --save-dev vite typescript
```

> **バージョンの固定について**: 0.xの実験的フェーズにおいて特定のバージョンに固定して導入したい場合は、`npm install --save-exact @simpludify/web` を使用してください。

`index.html`を作成します。親要素の高さはアプリケーション側で指定します。

```html
<!doctype html>
<html lang="ja">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>My Simpludify game</title>
    <style>html, body, #app { margin: 0; width: 100%; height: 100%; }</style>
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="/main.ts"></script>
  </body>
</html>
```

`tsconfig.json`を作成します。

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "strict": true,
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "noEmit": true
  },
  "include": ["main.ts"]
}
```

`main.ts`を作成します。

```ts verify
import {
  Action,
  ActionController,
  CanvasButton,
  CanvasColumn,
  CanvasLabel,
  Character,
  defineActions,
  Game,
  KeyboardBindings,
} from "@simpludify/web";

const game = new Game({
  parent: document.querySelector<HTMLElement>("#app") ?? document.body,
});
const actions = defineActions({ Move: Action.axis2D() });
const controls = new ActionController(actions, {
  scene: game.engine.scene,
  input: game.engine.input,
  bindings: { Move: KeyboardBindings.WASD },
});
game.add(Character({ movement: controls.reader(actions.Move) }));
game.canvasUI(
  CanvasColumn(
    [
      CanvasLabel("My first game"),
      CanvasButton("Pause", () => game.pause()),
      CanvasButton("Resume", () => game.resume()),
    ],
    { padding: 16, gap: 12 },
  ),
);
await game.run();

// ページからゲームを取り除く際は game.dispose() を呼びます。
```

```sh
npm run dev
```

ターミナルに表示されたURLを開きます。ゲーム領域をクリック、またはTabで選択してからWASDで移動します。Canvas UIのボタンはポインター・キーボードで操作できます。

生成された`package-lock.json`をGitへコミットし、CIや別端末では`npm ci`を実行します。新たな依存追加や意図的な更新時にだけ`npm install`でlockfileを更新します。

## 3. CSS・画像・終了処理

Webのエントリーは、スコープ付き標準CSSを自動importします。明示的なimportも利用できます。

```ts
import "@simpludify/web/style.css";
```

利用側でCSSを副作用なしとして除去しないでください。標準CSSはページ全体のリセットや親要素の高さを設定しません。独自画像はViteのimport、または`new URL("./player.png", import.meta.url).href`などでアプリケーション側から提供します。SDK内部のソースやサンプル素材へのパスを参照しないでください。

Sceneは所有するActor・入力・イベント・UI・画像リソースを破棄します。画面遷移にはGameのScene APIを使い、ゲーム全体を取り除くときは`game.dispose()`を呼びます。Reactなどへの組み込みでもコンポーネントの終了処理で呼び出します。

## 4. 本番ビルドと静的公開

```sh
npm run build
npm run preview
```

サブディレクトリに配置する場合は`npm run build -- --base /my-game/`ではなく、`npx tsc --noEmit`の後に`npx vite build --base /my-game/`を実行します。`dist/`全体を静的ホストへ配置します。依存のライセンス表記は配布アプリケーション側でも維持してください。SDKにはMITライセンスが含まれ、PixiJSなどの依存はそれぞれのライセンスに従います。

テンプレートでは`npm run build -- --base /my-game/`を直接利用でき、配布する実行依存の本文を`THIRD-PARTY-NOTICES.txt`へ生成します。lockfile内の推移依存も対象で、不足本文はビルドを失敗させます。`@pixi/colord@2.9.6`の本文不足は出典付きの固定ファイルで補っています。

## 5. 開発版の配布テスト

本体のルートで配布物を一度作り、同じアーカイブを使って個別導入とスターターを検証します。

```sh
npm run pack:packages
npm run test:packages -- --packed
npm run test:starter -- --packed
```

ブラウザ検証には Chromium が必要です。詳しくは[公開手順](npm-publishing.md)を参照してください。

## 6. 互換性と制約

- ESMとTypeScript型定義を配布します。`dist`内部パスへの直接importやCJSの`require()`はサポートしません。
- JavaScript source mapには元ソースを埋め込んでいます。型定義mapは配布しません。
- Coreも直接使う場合はWebが指定するCoreの版を選んでください。WebがCoreを再exportするため、通常はWebからまとめてimportできます。
- Coreの公開型はDOM/Node ambient型なしでも検証します。WebはブラウザのDOM型と実行環境が必要です。
- 対応範囲の詳細は[制約](limitations.md)、[API](api.md)、[Core/Host境界](host-boundary.md)を参照してください。

[GitHubリポジトリ](https://github.com/oz-coden/Simpludify) · [ソースからの開発](getting-started.md)
