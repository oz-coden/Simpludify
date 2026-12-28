export function playgroundPage({ base, lang, version, dir, theme }) {
  const en = lang === "en",
    prefix = en ? "../" : "",
    home = en ? "en/" : "",
    t = (ja, english) => (en ? english : ja);
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer">
<title>Playground | Simpludify</title>
<script>${theme}</script>
<link rel="stylesheet" href="${prefix}assets/site.css">
<link rel="stylesheet" href="${prefix}lab/editor.css">
<script type="module" src="${prefix}assets/site.js"></script>
<script type="module" src="${prefix}lab/editor.js"></script>
</head>
<body data-base="${base}" data-lab="${base}${dir}/">
<header class="lab-bar">
<a class="brand" href="${base}${home}index.html"><span class="brand-mark" aria-hidden="true">S</span>Simpludify</a>
<h1>Playground</h1><span class="badge">v${version}</span>
<a id="language" data-language-link href="${base}${en ? "" : "en/"}playground.html">${t("English", "日本語")}</a>
<button type="button" data-theme-toggle aria-label="${t("テーマを切り替える", "Toggle theme")}">◐</button>
</header>
<main id="lab">
<div class="tools">
<select id="samples" aria-label="${t("コード例", "Code sample")}"></select>
<a id="original" href="${base}${home}getting-started.html">${t("掲載箇所", "Source guide")} ↗</a>
<div class="buttons">
<button id="reset">${t("元に戻す", "Reset")}</button>
<button id="share">${t("共有リンク", "Share link")}</button>
<button id="zip">ZIP ↓</button>
</div>
</div>
<div id="notice" role="status"></div>
<div class="panes">
<section aria-labelledby="filename">
<div class="strip"><h2 id="filename"><span class="ts">TS</span> main.ts</h2><span id="changes"></span>
<button id="run" disabled>▶ ${t("実行", "Run")}</button><button id="stop" disabled>■ ${t("停止", "Stop")}</button></div>
<div id="editor"></div>
<div class="strip bottom"><span id="check" role="status">TypeScript…</span><span>Ctrl / ⌘ + Enter</span></div>
</section>
<section aria-labelledby="preview">
<div class="strip"><h2 id="preview">${t("プレビュー", "Preview")}</h2>
<span id="state" role="status">${t("準備中", "Loading")}</span>
<button id="pause" disabled>${t("一時停止", "Pause")}</button>
<button id="step" disabled>${t("1コマ", "Step")}</button></div>
<div id="screen"><p id="placeholder">${t("コードを確認して「実行」を押してください。", "Review the code and press Run.")}</p></div>
<div class="strip bottom"><span id="hint">${t("ゲーム画面をクリックするとキー入力が有効になります。", "Click the game to use keyboard controls.")}</span></div>
<div class="strip tabs">
<button id="console" aria-pressed="true">${t("コンソール", "Console")}</button>
<button id="inspect" aria-pressed="false">${t("インスペクタ", "Inspector")}</button>
<button id="clear">${t("クリア", "Clear")}</button>
</div>
<div id="logs" role="log" aria-label="${t("実行ログ", "Run log")}"></div>
<div id="actors" hidden></div>
</section>
</div>
<details><summary>${t("操作方法と制限", "Controls and limits")}</summary>
<p>${t("実行ごとにプレビューを作り直します。Ctrl + Space で補完。通常の下書きは例ごとにブラウザに保存します。共有リンクの編集内容はこのタブでのみ保存し、コード例の一覧から開き直せます。コンソールは200件で記録を止めます。「クリア」で再開できます。共有リンクにはソース全文が入ります。秘密情報は含めず、信頼できるコードだけを実行してください。無限ループでタブが応答しなくなる場合があります。", "Run replaces the preview. Ctrl + Space opens completions. Drafts are saved per example in this browser. Edits to shared links are saved in this tab only. Reopen them from the sample list. Logging stops at 200 messages. Select Clear to resume. Share links contain the entire source. Keep secrets out and only run code you trust. Infinite loops can hang the tab.")}</p>
<p>${t("Simpludify の公開モジュール、付属のサンプル素材、main.ts 1ファイルに対応。外部ファイルの取得や任意の npm パッケージの追加には対応していません。画像・フォント・無音の音声はデモ用です。実機のゲームパッドや音声はブラウザの権限に依存します。コマ送りは標準の Game の描画時計を 1/60 秒進めます。", "One main.ts file, Simpludify modules and bundled demo assets are supported. External downloads and arbitrary npm dependencies are unavailable. Images, font and silent audio are fixtures. Gamepads and audio depend on browser permissions. Step advances the default Game frame driver by 1/60 second.")}</p>
<p>${t("旧 Core の入力や描画機能を使う保存済みコードは、import 先を @simpludify/runtime に変更してください。ZIP はサイトと同じ版を指定します。npm 公開後に npm install と npm run dev で起動できます。", "For saved code using input or graphics from the old Core, switch imports to @simpludify/runtime. ZIP projects pin this site’s package versions. Once published on npm, run npm install and npm run dev.")} <a href="${base}THIRD-PARTY-NOTICES.txt">Third-party notices</a></p>
</details>
</main></body></html>`;
}
