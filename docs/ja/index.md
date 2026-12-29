<div id="ゲームのしくみを理解できるコードで"></div>

# 目的別ガイド

Simpludify は TypeScript で 2D ゲームを作るためのエンジンです。作りたい機能から、解説や API の該当箇所へ。

<!--guides-->

## 小さく始める

**Simpludify 0.11.0** の [Web パッケージ](npm.md)を使い、高さを設定した `<main id="app"></main>` にキャラクターを表示します。導入前に [npm の公開版と互換性](compatibility.md)を確認してください。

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

ゲーム領域へフォーカスしてWASDで移動します。ページには高さが必要です。実行可能なHTMLとセットアップは[導入](getting-started.md)を参照してください。

## 試してから、仕組みを読む

[ギャラリー](examples.md)で遊んだあと、気になる仕組みを選んでください。

- **Character** — [入力](specs/action-input.md)を[移動](specs/movement.md)につなぐ。
- **Signal Run** — [衝突判定](collision.md)でアイテムの取得と壁への接触を区別する。
- **Tile trail** — [地形の描画](specs/tilemap.md)と[当たり判定](specs/tilemap-collision.md)を連動させる。

## 設計と検証を公開する

[基本概念](concepts.md)と[設計思想](architecture.md)で更新順序や所有権を確認できます。[API 一覧](api.md)から詳細を、[対応範囲と制約](limitations.md)から検証済みの範囲を確認してください。
