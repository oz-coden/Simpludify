# ビルド・公開・通信

ゲーム単体のCLIと、公式サイト全体のビルドは別です。ホスティング先を変えてもゲームロジックを変更する必要はありません。

## 統合サイトをビルドする

```sh
npm ci
npm run site:build -- --base /Simpludify/
npm run site:check
npm run site:serve
```

`site-dist/`に日本語・英語文書、共有CSS/JS、`play/character/`・`play/ui-scenes/`・`play/composition/`・`play/signal-run/`、ライセンス・依存一覧を出力します。表示されたローカルURLの`/Simpludify/`を開きます。

`SITE_BASE`環境変数、または`--base`で配信パスを指定します。既定は`/Simpludify/`、独自ドメインのルートなら`/`です。安全に予測できる絶対パスに限定し、末尾`/`を必須にしています。

```sh
npm run site:build -- --base /
```

出力全体を任意の静的ホストへ置けます。`.site-build/`と`site-dist/`だけを生成し直し、既存CLIの`dist/`は変更しません。`file://`で直接開かずHTTP(S)で配信してください。

## Playground

`playground.html` と `en/playground.html` は掲載中の TypeScript を編集・実行するページです。エディタは本体と同じリポジトリの `apps/playground` で管理し、npm には公開しません。サイトのビルド時に `scripts/playground` が SDK、型宣言、コード例をエディタに渡します。通常の文書にはリンクだけを出力します。エディタを開いたときだけ CodeMirror とブラウザ用 TypeScript 6 の Worker を読み込みます。型宣言はサイトのビルド時にリポジトリの TypeScript 7 で生成し、SDK とともに配信します。ブラウザ側とリポジトリ側で診断が異なる場合があります。

標準で実行するのは組み込みの例です。保存した編集内容と URL フラグメントから復元したソースは、実行ボタンを押すまで動きません。プレビューには実行のたびに新しい `sandbox="allow-scripts"` の iframe を作り、専用の MessageChannel でログと状態を受け取ります。外部ファイルの読み込みは制限しますが、無限ループやリソース消費を完全には防げません。信頼できるコードのみを実行してください。

`ts verify` のフェンスには単体で型検査できるコードを置きます。前後に処理が必要な断片は `ts` として、`scripts/playground/examples.mjs` に実行用の補足を登録します。新しい TypeScript フェンスの直前に `<!-- playground: move-player -->` のようなページ内で一意の固定キーを付けます。英小文字と数字を使い、単語の区切りにはハイフンを1つ使えます。リンク・下書き・補足の紐付けに使うため、並べ替え時はキーも一緒に移動し、振り直しや再利用はしないでください。固定キー導入前の170件は `scripts/playground/published-keys.json` の固定表で識別します。これらのコードを編集する際は、既存の Playground リンクの末尾の番号をキーにしてコメントを付けてください。固定表は再生成しません。補足はファイル名と固定キーの組み合わせに登録し、必要なら言語を指定します。例を追加または並べ替えたら `npm run site:check` でリンクと型を、`npm run test:playground` でブラウザ上の実行を検証してください。

## 技術選定

既存のViteで複数HTMLと登録済みサンプルをビルドし、Markdownはmarkdown-itで静的HTMLへ変換します。文書表示にVueやReact、実行時Markdown変換は不要です。VitePressも比較しましたが、確認時の安定版1.6.4は別のVite 5とVue等を追加するため、今回は小規模な構成を選びました。

ページ一覧・言語・サンプル定義は `scripts/site-config.mjs`、日本語本文は `docs/ja/`です。既存英語文書を直接取り込み、複製によるずれを防ぎます。本文内の相対Markdownリンクはビルド時にサイトのルートへ変換します。見つからないリポジトリ内資料はGitHubへリンクし、全ローカルリンクとanchorを検査します。

## GitHub Pages

`.github/workflows/ci.yml`はmain・作業ブランチ・PRで型検査、単体テスト、統合本番ビルド、リンク・アセット検査、既存エンジンとPC/狭幅サイトのブラウザテストを実行し、成果物を保存します。mainへのpushで全検証成功後にデプロイし、公開URL上の動作確認も行います。既存CIも継続して実行します。

PagesのSourceは**GitHub Actions**を選びます。構成アクションでPagesを自動作成せず、未有効なら設定不足として失敗します。デプロイjobだけが`pages: write`と`id-token: write`を持ち、通常の検証jobは`contents: read`のみです。公開対象は`site-dist/`全体です。

既定の公開先は`https://github.oz-coden.com/Simpludify/`です。公開の可否と検証結果は[サイト運用記録](https://github.com/oz-coden/Simpludify/blob/main/docs/site-validation.md)で確認できます。ソースが公開であることと、Pagesで公開が有効であることは別です。

## 独自ドメインへの移行

GitHub Pages以外でも出力を配信できます。独自ドメインを利用するならActionsの`SITE_BASE`を`/`など実際のパスへ合わせて再ビルドします。Pages側のドメイン・DNS・証明書は管理者が別途設定してください。このリポジトリのビルドはDNS変更やCNAMEを自動追加しません。

## サーバーなしとネットワークの違い

| 概念                       | 現在の意味                                                                  |
| -------------------------- | --------------------------------------------------------------------------- |
| 静的配信                   | HTML/JS/CSS/アセットを配る。配信元のHTTPサーバーは必要                      |
| 外部サービスなしの単体動作 | 読み込み後、サンプルのゲーム進行にAPI・AI・認証・ゲームサーバーは不要       |
| オンライン通信             | 静的なクライアントでも外部API等に接続可能。ただしエンジンの通信機能は未実装 |
| 専用ゲームサーバー         | 全ゲームで必須ではない。将来の方式の選択肢                                  |

Service Workerやオフラインインストールは実装していません。「外部サービス不要」は初回ダウンロードや配信元まで不要という意味ではありません。将来のP2P・プレイヤーホスト・専用サーバーでは、通信方式・実行場所・状態の権威を分けて設計します。
