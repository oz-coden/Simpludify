# Simpludify documentation · 文書案内

[目的別ガイド](https://github.oz-coden.com/Simpludify/) · [Find a guide](https://github.oz-coden.com/Simpludify/en/index.html) · [Playground](https://github.oz-coden.com/Simpludify/playground.html)

ブラウザで動かすなら「最初のゲーム」、プロジェクトに組み込むなら「npm 導入」から始めてください。API 名やエラーは公式サイトの検索欄から探せます。

Start with the first game to try the engine, or follow npm setup for an independent project. Use the guide search for a feature or API name.

| 目的 · Task              | 日本語                                                                                                                                            | English                                                                                                                                                     |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 導入と配布 · Setup       | [最初のゲーム](ja/getting-started.md) · [npm 導入](ja/npm.md) · [構成](ja/specs/packages.md) · [配信](ja/hosting.md)                              | [First game](en/getting-started.md) · [npm](en/npm.md) · [Packages](en/specs/packages.md) · [Hosting](en/hosting.md)                                        |
| 動きとルール · Gameplay  | [基本概念](ja/concepts.md) · [移動](ja/specs/movement.md) · [接触](ja/collision.md) · [画面遷移](ja/scenes-ui.md) · [再現](ja/specs/replay.md)    | [Concepts](en/concepts.md) · [Movement](en/specs/movement.md) · [Contacts](en/collision.md) · [Scenes](en/scenes-ui.md) · [Replay](en/specs/replay.md)      |
| 入力と UI · Input        | [操作](ja/specs/action-input.md) · [割り当て](ja/specs/input-bindings.md) · [タッチ](ja/specs/virtual-input.md) · [Canvas](ja/specs/canvas-ui.md) | [Actions](en/specs/action-input.md) · [Bindings](en/specs/input-bindings.md) · [Touch](en/specs/virtual-input.md) · [Canvas](en/specs/canvas-ui.md)         |
| 描画とカメラ · Rendering | [座標](ja/specs/rendering.md) · [画像](ja/specs/sprites.md) · [演出](ja/specs/tween.md) · [配置](ja/layout.md)                                    | [Camera](en/specs/rendering.md) · [Sprites](en/specs/sprites.md) · [Tween](en/specs/tween.md) · [Layout](en/layout.md)                                      |
| 盤面と地形 · Terrain     | [Grid](ja/specs/grid.md) · [タイル](ja/specs/tile-geometry.md) · [地形](ja/specs/tilemap.md) · [地形衝突](ja/specs/tilemap-collision.md)          | [Grid](en/specs/grid.md) · [Tile geometry](en/specs/tile-geometry.md) · [Tilemap](en/specs/tilemap.md) · [Terrain collision](en/specs/tilemap-collision.md) |
| 音声と時間 · Audio       | [素材・音声と入力同期](ja/api/audio.md)                                                                                                           | [Assets, audio and timing](en/api/audio.md)                                                                                                                 |
| 調べる · Reference       | [API 一覧](ja/api.md) · [サンプル](ja/examples.md) · [制約](ja/limitations.md) · [設計](ja/architecture.md)                                       | [API index](en/api.md) · [Examples](en/examples.md) · [Limits](en/limitations.md) · [Architecture](en/architecture.md)                                      |

## 更新先の選び方 · Where to edit

同じ説明を複数の場所に書かず、詳細を管理する文書へリンクします。Keep each detail in one place and link to it from related pages.

| 内容 · Content                       | 更新先 · Source                                                                                                                                                                                                                     |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 操作手順、最小例 · Walkthroughs      | [ja](ja/) · [en](en/). Link to the relevant API chapter for defaults and errors.                                                                                                                                                    |
| 引数、例外、寿命 · Contracts         | [ja/api](ja/api/) · [en/api](en/api/). Keep each API index short. For dedicated feature specs, link to [ja/specs](ja/specs/) · [en/specs](en/specs/).                                                                               |
| 対応範囲と計画 · Scope and proposals | [制約](ja/limitations.md) · [Limits](en/limitations.md) for current behavior. [計画](ja/roadmap.md) · [Roadmap](en/roadmap.md) for future work.                                                                                     |
| 公開版と差分 · Releases              | [Compatibility data](../scripts/sdk-catalog.mjs) and [CHANGELOG](../CHANGELOG.md). Keep npm and source versions distinct.                                                                                                           |
| 検証と記録 · Evidence                | [Benchmarks](benchmarks/) for measured workloads, [work reports](work-reports/README.md) for dated implementation and CI records, [archive](archive/) for historical designs. Read historical claims against the recorded revision. |

## サイトの確認 · Site checks

日英のページ対応は [site-config.mjs](../scripts/site-config.mjs)、目的別のリンクと検索語は [site-guides.mjs](../scripts/site-guides.mjs) で管理します。公開済みの見出しやコード例を移す場合は、旧 URL と Playground の ID を維持します。

Register both routes and their language pair, then add a task or search term to the guide list. Keep published fragments and Playground IDs stable. Mark a new TypeScript example with a unique `<!-- playground: short-name -->` immediately before its fence. Use `ts verify` for complete programs. Partial snippets need a [Playground context](../scripts/playground/examples.mjs).

```sh
npm run site:build -- --base /Simpludify/
npm run site:check
npm run test:site
npm run test:playground
```

For routing changes, repeat the checks after building with `--base /`. See [contributor instructions](../AGENTS.md) for setup.
