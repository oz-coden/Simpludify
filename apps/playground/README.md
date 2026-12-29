# Simpludify Playground

[日本語](#日本語) · [English](#english) · [Simpludify](https://github.com/oz-coden/Simpludify)

## 日本語

Simpludify のドキュメントに掲載された TypeScript をブラウザで編集・実行するためのパッケージです。公開サイトでは各コード例から「Playground で開く」を選択します。Ctrl + Space で補完、Ctrl + Enter（macOS では Command + Enter）で再実行できます。

- エディタは CodeMirror、補完と型検査はブラウザ用 TypeScript 6 の Worker を使用します。
- プレビューは実行ごとに独立した iframe で起動します。標準の Game は描画の一時停止と 1 コマ送りに対応します。インスペクタでは先頭の 50 Actor までを確認できます。
- 通常の下書きは例ごとにブラウザに保存します。共有リンクの編集内容はタブ内で個別に保存し、コード例の一覧から開き直せます。「元に戻す」は共有時の内容に戻します。共有リンクにはコード全文が含まれます。リンク経由のコードと編集済みの下書きは自動実行しません。
- 編集できるのは main.ts 1 ファイルです。対象は本体が用意した SDK とサンプル素材です。ZIP は import した SDK の版を固定し、使用するサンプル素材を同梱します。サイトと同じ版が npm に公開された後、ローカルの Vite プロジェクトとして起動できます。

## English

This package provides the editor, browser TypeScript worker, isolated game preview, read-only inspector and ZIP export for the Simpludify documentation. The [site adapter](../../scripts/playground) and [documentation builder](../../scripts/site-build.mjs) own the Markdown examples, any required setup code, SDK sources, fixtures, bilingual guide routes and final site deployment. Both language routes and the SDK are built together. This private npm workspace is built and deployed with the documentation. Only the SDK packages in `packages/` participate in SDK releases. ZIP projects pin the SDK packages imported by the draft and include the demo assets it imports. Local installation from npm requires those versions to be published.

### Development

Use Node.js 22.12 or later. From the repository root run `npm ci` and `npm test --workspace=simpludify-playground`. The tests exercise staging, path validation and the worker with a minimal SDK declaration. For end-to-end checks, run `npm run site:build -- --base /Simpludify/`, then `npm run site:check` and `npm run test:playground` with Playwright Chromium installed.

### Host contract

Import `preparePlayground` from `simpludify-playground` in the documentation generator. Provide fresh staging and output directories, a slash-delimited site base, SDK version, trusted theme initializer, examples, asset data URLs, package versions, Vite and TypeScript versions for exported projects and a declaration map keyed by `/sdk/<package>/src/*.d.ts`. The staged `runtime` directory must contain `sdk.css` and a self-contained `sdk.js` ES module whose named export `modules` maps public import specifiers to their namespaces. The host supplies `assets/site.css` and `assets/site.js` for the site shell and theme.

Each example has a unique `id`, `lang`, `route`, `anchor`, `number`, `title`, `heading`, `code` and `adapted` flag. Include a getting-started entry in each language. The return value contains `routes` for the Vite HTML inputs and `dir` for the content-versioned runtime. Serve the resulting site over HTTP or HTTPS.

### Execution limits

Ordinary edits use a stable per-example local storage key. Edits to shared links use separate session storage entries in the current tab. Select a shared draft from the sample list to reopen it. Reset restores the source in that link. Only unedited built-in examples run automatically. If saving fails, export your changes before leaving. Clear restarts logging after the 200-message limit. When the browser reports a location in the entry module, the console maps runtime errors to the original TypeScript.

Run only trusted code. The sandbox omits same-origin privileges and restricts external resource loading. It does not enforce time or memory quotas. An infinite loop can block a browser tab. Do not include secrets in code or share URLs. Media and device support depend on browser policies. For a custom FrameDriver, the application controls timing.

## License

[MIT](../../LICENSE). The host distribution includes third-party notices.
