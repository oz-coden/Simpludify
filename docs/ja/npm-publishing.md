# npm SDKの公開と運用

このガイドは **Simpludify 0.11.0** の公開手順を扱います。[0.4.0](../work-reports/2026-12-26-v0.4.0-publication.md) からパッケージごとにバージョンを管理しています。公開対象は [SDK の全パッケージ](specs/packages.md) です。依存順と対象名の正本は [sdk-packages.mjs](../../scripts/sdk-packages.mjs) です。最新の公開版は[互換性一覧](compatibility.md)で確認できます。[0.3.0 の記録](../work-reports/2026-11-13-v0.3.0-world-queries.md#publication)も参照できます。

## リリース準備と検証手順

開発には Node.js 22.12 以上、CI には Node.js 24 を使います。リリース番号はタグとサイトを識別します。0.10.0 の構成は Core と Web が 0.10.0、Spatial、Time、Graphics、Grid が 0.2.0、Input、UI、Tilemap が 0.2.1、Collision World が 0.1.4、Pointer、Animation、Character が 0.1.3、4個が 0.1.2、3個が 0.1.1、7個が 0.1.0 です。公開処理はリリース単位で各 manifest の版を検証し、既に同じ内容で公開済みの版をスキップします。

変更案は `npm run version:patch -- grid --dry-run` で確認し、適用時に `--dry-run` を外します。0.x では互換修正や後方互換の機能追加に patch、破壊的変更に minor を使います。`^0.2.0` は 0.2 系の修正を許容するため、Grid 0.2.1 を公開しても既存の下限を保てます。既存のロックファイルは利用側で更新してください。

複数の対象は空白で区切ります。全対象は `--all`、依存する側も再帰的に更新する場合は `--dependents` を指定します。互換範囲を外れると未選択の依存元がある限り停止します。自動追加分は互換範囲内なら patch、キャレット範囲を外れる場合は 0.x では minor、1.0 以降では major とします。公開 API に影響しないことを確認できた場合は、依存元の版を明示的に指定できます。新 API を使う側は依存下限とロックファイルも更新します。タグ用の版は `npm run version:sdk -- release=0.11.1 grid=0.2.1` のように別に指定します。

```sh
npm ci
npm run check
npm test
npx playwright install --with-deps chromium --only-shell
npm run test:browser
npm run pack:packages
npm run test:packages -- --packed
npm run test:starter -- --packed
node scripts/publish-packages.mjs
```

最後のコマンドは配布ファイルとレジストリを確認するドライランです。通常の CI はアーカイブ一式を一度だけ作り、Linux と Windows で検証します。Core は DOM 型なしの NodeNext、Web はローカルレジストリから間接依存を解決する Vite プロジェクトで検査します。スターターのソースは変更せず、隔離コピーにローカルのファイル依存を設定します。外部ゲームは固定したソースを一時コピーし、同じ配布候補をインストールして検証します。

## Trusted Publishing（OIDC）の構成

GitHub Actionsとnpmの連携には長期トークン（APIキー）を使わず、**GitHub ActionsのOIDC（Trusted Publishing）** を利用します。ワークフローは `.github/workflows/npm-publish.yml` で管理され、手動トリガー（`workflow_dispatch`）でのみ実行されます。

npmのパッケージ設定（Settings → Trusted publishing）は全パッケージで以下と一致している必要があります：

| 項目              | 設定値                       |
| ----------------- | ---------------------------- |
| GitHub user       | `oz-coden`                   |
| Repository        | `Simpludify`                 |
| Workflow filename | `npm-publish.yml`            |
| Environment       | （空欄：環境指定なし）       |
| Allowed actions   | Direct `npm publish` enabled |


## 分割パッケージの初回登録

公開対象として承認した main のコミットを新しく取得し、Node 24 と npm 11.21.3 を使います。依存関係のインストールは不要です。スコープ内で公開パッケージを作成できる、2要素認証を有効にした npm アカウントを使います。新しい発行元を登録してから2日以内に OIDC で初回公開できる日程で実施します。

```sh
npx --yes npm@11.21.3 run bootstrap:npm
npx --yes npm@11.21.3 run bootstrap:npm -- --apply
```

対話できる端末で、出力のリダイレクトやパイプを使わずに実行します。PowerShell では `npx.cmd` を使います。発行元の確認に npm 11.21.3 の出力イベントを使用するため、適用時はこの版に固定します。ログイン後もブラウザ認証の案内が出たら Enter を押します。認証 URL、コード、ログは共有しないでください。

1行目は公開情報の確認だけを行います。2行目は必要に応じて npm login を起動します。認証は手元で完了してください。書き込み前に既存の発行元と承認待ちの版を確認し、公開済みカタログにあるパッケージはすべて検証のみ行います。未登録の名前には package.json だけの `0.0.0-bootstrap.0` を `bootstrap` タグでステージします。[npm により名前と仮の版](https://docs.npmjs.com/staged-publishing/) `0.0.0-stage` が公開されます。登録対象として明示された新規パッケージのうち未設定の発行元を登録し、読み直して検証します。SDK 本体の送信や承認は行いません。

**正式版の公開とレジストリ検証が完了するまで、仮登録用のステージは保留します。Approve（承認）は行いません。** [npm では別のバージョンを直接公開できます](https://docs.npmjs.com/cli/v11/commands/npm-stage/)。検証後に対象のパッケージ名、版、タグを照合し、残っている `0.0.0-bootstrap.0` かつタグが `bootstrap` のステージだけを Reject（却下）します。

中断時は同じコマンドで再開できます。却下後に仮登録が見えなくなった場合は、ログイン済みの端末で `npm trust list @simpludify/grid` のパッケージ名を対象に合わせて発行元を確認し、再適用前に登録予定を確認します。公開レジストリの 404 だけでは発行元の状態を判断できません。想定外の版や設定の競合は npm 側で確認し、失効した発行元は削除して再登録してください。認証情報は手元で管理します。

## 承認と手動公開ワークフロー

1. main の対象 SHA と成功した同一 SHA の push CI を確認します。全パッケージの名前、版、アーカイブの整合性、ライセンス、型、CSS、タグと公開範囲を確認し、最終承認を得ます。新規パッケージの公開権限と Trusted Publisher 設定も個別に確認します。
2. **Create approved SDK tag** で新規の `v<version>` を対象 SHA に作成します。確認欄は `create v<version> at <sha>` です。既存のタグは移動しません。
3. **Publish experimental npm SDK** を `main` から手動実行し、`tag` 欄に対象タグを指定します。確認欄は `publish all Simpludify SDK packages @<version>` です。検証済みのアーカイブとチェックサムをそのまま使い、依存先から順に公開して各 integrity を照合します。
4. 独立したレジストリ検証で同じ版のパッケージとスターターを確認します。途中で失敗した場合は記録とレジストリを確認し、未完了の版を公開済みとして案内しません。再検証は同じソースと版で **Verify published npm SDK** を使います。
5. 全件の検証後、公開案内と GitHub Release を同じタグにそろえます。個別の利用者リポジトリの更新は別作業です。

[導入](npm.md) · [構成](architecture.md) · [開発計画](roadmap.md)

全パッケージの事前照合後、同じジョブ内で依存条件を満たしたものを最大4件並列で公開します。npm で対象の版が参照でき、SHA-512 が一致するまで1枠を使います。依存先がすべて確認済みになると、そのパッケージは空いた枠で公開できます。

失敗時には新たな送信を止めます。開始済みの処理はその後も公開に成功する可能性があるため、完了を待って各パッケージの状態とエラーを `publication.json` に記録します。承認済みの公開を再実行する前に、記録と npm の両方を確認してください。同じ版で内容が一致すればスキップし、異なる場合は処理を停止します。

## 互換性データの更新

[互換性ページ](compatibility.md)は npm にある各パッケージの公開情報と、各ワークスペースの manifest を別々に読みます。公開後は次の手順で保存用データを更新し、公開記録と一緒にコミットします。

```sh
npm run compatibility:update -- --expect-published
npm run site:build -- --base /Simpludify/
npm run site:check
```

通常の開発では `scripts/sdk-releases.json` からオフラインでサイトを生成できます。開発中に npm の情報だけを取り直すときは `npm run compatibility:update` を実行します。main への push で Pages を生成する際も公開情報を取得します。公開前の新しい名前は 404 を許容し、以前の版が消えた場合や整合性、依存指定が検証できない場合は更新に失敗します。レジストリ検査は公開後の依存指定も照合します。npm の公開処理自体は Pages をデプロイしません。

`compatibility.json` には各版の直接依存を記録します。固定版とキャレット範囲に対応し、peer 依存は対象外です。
