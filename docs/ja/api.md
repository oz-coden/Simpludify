# APIリファレンス

**Simpludify 0.11.0** の API を機能から探せます。使い方は[最初のゲーム](getting-started.md)、インストールできる版は[互換性一覧](compatibility.md)を参照してください。

- [Game・Scene と実行環境](api/runtime.md) — 起動と既定値、イベント、タイマー、Scene の保持、ヘッドレス実行
- [Actor と Component](api/actors.md) — 追加・削除、標準 Component、独自の動作
- [衝突判定](api/collision.md) — Trigger、Solid、位置補正、接触通知、レイキャスト
- [入力と UI](api/input.md) — Canvas と DOM、仮想入力、ポインターの通過時刻
- [描画とカメラ](api/rendering.md) — 座標変換、スプライト、Tween、マスク
- [盤面と地形](api/grid.md) — Grid、GridView の部分更新、Tilemap、タイルの座標変換
- [素材・音声と時間](api/audio.md) — 読み込み、再生とシーク、波形、入力同期、生成音
- [診断と拡張](api/diagnostics.md) — ログの購読、Renderer の差し替え、エラー処理

[パッケージ別の仕様とコード例](specs/packages.md)では、経路探索、保存、セッション、Web の `Game.speed`、`observeLayout`、`fullscreenControl` などを扱います。キー割り当てや入力元については[Action 入力](specs/action-input.md)を参照してください。
