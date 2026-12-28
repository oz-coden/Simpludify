# 導入と最初のゲーム

このガイドは **Simpludify 0.11.0** を対象にしています。npm の公開状況は[互換性一覧](compatibility.md)で確認できます。[パッケージ一覧](specs/packages.md)と[独立したゲームの作成方法](npm.md)も参照してください。 [パッケージ互換性](compatibility.md)で版の組み合わせを確認できます。

公式サイトでは、TypeScript のコード欄から Playground を開いて編集・実行できます。まずは下の例の `Character` に `speed: 360` を足して実行し、ゲーム画面をクリックしてから WASD で動かしてみましょう。既定値の 180 と比べて、同じ時間で進む距離が 2 倍になります。インスペクタでは座標と速度を確認できます。

一部の例には初期化、結果の出力、デモ用の素材を補っています。ブラウザ内で試すだけなら Node.js は不要です。ZIP で取り出したプロジェクトをローカルで動かす場合は、展開先で `npm install` と `npm run dev` を順に実行します。

## 必要な環境

- Node.js 22.12以上とnpm。CIはNode 24を使用します。
- WebGL、ResizeObserver、ES2022に対応するブラウザを中心に検証します。
- 自動検証対象はChromiumです。Safari・Firefox・実機スマートフォン全般の動作保証はありません。

[ソース](https://github.com/oz-coden/Simpludify)でこのガイドと同じ版を選び、リポジトリのルートから実行します。最初のコマンドで 冒頭に示した版と一致することを確認してください。

```sh
npm pkg get version
npm ci
npm run dev -- --example character
```

表示された `http://127.0.0.1:4173` を開き、ゲーム領域をクリックするかTabで選択し、WASDで移動します。

## 最初のコード

`examples/character/main.ts`の本体です。サンプル共通の起動補助を除いたSDKの使い方は次のとおりです。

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

`examples/character/index.html`がページの高さとエントリーポイントを用意しています。既存例のHTMLをそのまま使えます。

```html
<!doctype html>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  html, body, #app { margin: 0; width: 100%; height: 100dvh; }
</style>
<main id="app"></main>
<script type="module" src="./main.ts"></script>
```

### コードの解説

1. **`new Game({ parent })`**: ブラウザ上で動作するゲーム全体を初期化します。描画キャンバス（PixiJS）の生成やキーボード・マウスの監視を自動的にセットアップします。
2. **`defineActions` と `game.actions`**: キーの物理位置（W/A/S/Dキー）とゲーム上の意味（移動する: `Move`）を分離して定義します。これにより、キーボードだけでなくゲームパッドやスマホのタッチ操作でも同じコードでキャラクターを動かせます。
3. **`Character({ movement: ... })`**: 位置（Transform）・見た目（Renderable）・移動（Motion）がセットになった、すぐに使える標準キャラクターのプリセットです。画像を指定しない場合でも、ミント色の四角形プレースホルダーが表示されます。
4. **`game.add(...)` と `await game.run()`**: 画面にキャラクターを配置し、ゲームループ（メインループ）を開始します。

### 画面表示と座標の基本

- **論理解像度（800 × 450）**: ゲームの基準となる仮想画面サイズです。ブラウザのウィンドウがどんな大きさでも、アスペクト比を維持したまま自動的に画面内に収まるように拡縮（Fit）されます。
- **世界座標**: キャラクターの初期位置は `(400, 225)` で、800×450の画面中央に配置されます。速度の既定値は `180` 単位/秒、サイズは `32` です。
- **HTMLと高さ**: ゲームを描画する `#app` 要素には、CSSで高さ（`height: 100dvh` や `height: 100%`）を指定する必要があります。高さが0だと画面が表示されないため注意してください。
- 詳しい速度変更や独自Componentへの拡張は[移動とComponent](./specs/movement.md)を参照してください。

## 別のゲーム用ディレクトリをつくる

```sh
npm run create -- ../my-game
cd ../my-game
npm install
npm run dev
```

新しいフォルダーに Vite プロジェクトと SDK の配布ファイルを作成します。`main.ts` を編集してください。`.sdk/` と生成した `package-lock.json` を保存すると、次回から `npm ci` を使えます。既存のフォルダーとリポジトリ内の出力先は指定できません。ゲームの検証は `npm run check`、配信用のビルドは `npm run build -- --base /my-game/` です。

## 検証と配信

以下はエンジンのリポジトリで実行します。

```sh
npm run check
npm test
npm run build -- --target web --example character --base /my-game/
```

ゲーム単体の出力は`dist/`です。`LICENSE.txt`、`THIRD-PARTY-NOTICES.txt`、`sbom.json`を含む全ファイルを静的ホストへ置きます。ルート配信では`--base /`、相対配置には既存CLIの既定`./`を使えます。

公式サイトと全サンプルの統合出力は別コマンドです。

```sh
npm run site:build -- --base /Simpludify/
npm run site:serve
```

サーバーの表示URLに`/Simpludify/`を付けて開きます。詳細は[ビルドと公開](hosting.md)を参照してください。

## 困ったとき

- 真っ暗・起動エラー：WebGLとブラウザのハードウェアアクセラレーション設定を確認します。起動に失敗したサンプルは案内を表示します。
- キーが効かない：ゲーム領域へフォーカスします。標準Button上ではEnter／SpaceはUI操作、WASD等の未消費キーはゲーム操作です。文字・数値・Selectの編集中はゲームキーを解放します。Tabで編集欄から移動し、新たにキーを押してください。
- 画像がない：選択したサンプルの`public/`へ置くかViteでimportし、サブパスを考慮します。
- もっと詳しい診断：`npm run doctor -- --json`。未実装のWindowsターゲットは成功扱いになりません。
