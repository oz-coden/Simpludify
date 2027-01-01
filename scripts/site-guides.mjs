// One task list drives both languages. Page destinations use the Japanese
// route and its language pair. API entries use the two published heading IDs.
export const groups = [
  {
    view: 0,
    labels: ["導入と配布", "Setup and distribution"],
    links: [
      [
        "getting-started.html",
        "最初のキャラクターを動かす",
        "Move your first character",
        "導入と最初のゲーム 入門 使い方 ゲーム 作成 WASD",
      ],
      [
        "guides/npm.html",
        "npm でゲームを始める",
        "Start a game with npm",
        "npm SDK導入 インストール Vite 環境構築",
      ],
      [
        "guides/packages.html",
        "Core・Runtime・Web を選ぶ",
        "Choose Core, Runtime or Web",
        "SDK パッケージ パッケージ構成 依存関係",
      ],
      [
        "concepts.html",
        "Actor・Component・Scene を知る",
        "Understand Actors, Components and Scenes",
        "仕組み 構造 初心者 concepts",
      ],
      [
        "guides/compatibility.html",
        "npm の公開版と互換性を確認する",
        "Check npm versions and compatibility",
        "パッケージ互換性 インストール バージョン",
      ],
      [
        ["最小のゲームと既定値", "minimal-game-and-defaults"],
        "Game の起動と既定値",
        "Game startup and defaults",
        "Game.run GameOptions game.whenReady game.dispose",
      ],
      [
        "guides/sdk-patterns.html",
        "ゲームでよく使う実装パターン",
        "Find common SDK patterns",
        "SDK利用パターン SDK 作例",
      ],
      [
        "hosting.html",
        "サイトの公開と通信の仕組みを知る",
        "Build and host a game",
        "ビルド・公開・通信 配布 デプロイ ホスティング",
      ],
      [
        "licensing.html",
        "ライセンスと同梱物を確認する",
        "Review licenses and bundled files",
        "ライセンス 配布",
      ],
      [
        "api.html",
        "API 一覧を開く",
        "Browse the API",
        "APIリファレンス リファレンス",
      ],
    ],
  },
  {
    view: 0,
    labels: ["動きとルール", "Movement and rules"],
    links: [
      [
        "guides/movement.html",
        "キャラクターを移動させる",
        "Move a character",
        "移動とComponent 速度 加速度 Character Motion",
      ],
      [
        "guides/collision.html",
        "壁や敵との当たり判定を作る",
        "Detect collisions with walls or enemies",
        "当たり判定 衝突判定 物理 CollisionWorld Collider Trigger Solid hitbox",
      ],
      [
        "guides/scenes-ui.html",
        "画面を切り替えて状態を引き継ぐ",
        "Switch scenes and retain state",
        "Scene・状態・UI シーン遷移 Scene UI",
      ],
      [
        ["actorとcomponent", "actors-and-components"],
        "Actor と Component の追加・削除",
        "Attach and remove Components",
        "Actor.add Actor.remove Renderable Transform ActionMovement",
      ],
      [
        ["sceneイベントタイマー", "scenes-events-and-timers"],
        "イベントとタイマーの寿命",
        "Event and timer lifetimes",
        "Scene EventBus scene.after scene.every",
      ],
      [
        ["triggerとsolidの接触", "trigger-and-solid-contacts"],
        "接触通知と押し戻し",
        "Contact events and position correction",
        "当たり判定 衝突判定 Trigger Solid Collider CollisionWorld ContactEnter ContactExit responseDiagnostics",
      ],
      [
        ["レイキャスト", "raycasts"],
        "レイキャストで障害物を探す",
        "Find obstacles with raycasts",
        "当たり判定 衝突判定 CollisionWorld.raycast raycastAll",
      ],
      [
        ["視界の輪郭", "visibility-outlines"],
        "障害物に沿って視界の輪郭を描く",
        "Trace a visibility outline",
        "visibilityPolygon VisibilityCache raycast 視野",
      ],
      [
        ["sceneの保持と再開", "retained-scenes"],
        "Scene を保持・再開する",
        "Retain and resume a Scene",
        "sceneRetention pause",
      ],
      [
        "guides/replay.html",
        "乱数を固定してリプレイする",
        "Replay a game with a fixed seed",
        "乱数・Replay・固定ステップ Replay 決定論 シード",
      ],
    ],
  },
  {
    view: 0,
    labels: ["入力と UI", "Input and UI"],
    links: [
      [
        "guides/input.html",
        "入力とゲームループをつなぐ",
        "Connect input to the game loop",
        "入力とゲームループ 操作 キーボード WASD Action",
      ],
      [
        ["ポインターの通過位置と時刻", "pointer-crossings"],
        "ドラッグで横切った場所と時刻を求める",
        "Find when and where a pointer crossed a line",
        "入力 タッチ スワイプ ポインター pointerCrossings axisCrossings pointerId",
      ],
      [
        "guides/canvas-ui.html",
        "Canvas にボタンや UI を置く",
        "Add buttons and UI to the canvas",
        "Flex レイアウト Pointer ボタン",
      ],
      [
        "guides/input-bindings.html",
        "キー割り当てを変更・保存する",
        "Rebind and save controls",
        "入力Binding・キャプチャ リバインド キーボード",
      ],
      [
        "guides/virtual-input.html",
        "タッチ用のスティックとボタンを置く",
        "Add touch sticks and buttons",
        "仮想スティック・ポインター スマホ マルチタッチ VirtualStick",
      ],
      [
        "guides/gamepads.html",
        "ゲームパッドを接続する",
        "Connect a gamepad",
        "ゲームパッド・入力元 コントローラー",
      ],
      [
        "guides/canvas-controls.html",
        "スライダー・チェックボックスを使う",
        "Use sliders and checkboxes",
        "Canvas値コントロール Slider Checkbox",
      ],
      [
        "guides/editing.html",
        "テキストを入力する",
        "Edit text with native controls",
        "ネイティブ文字編集 文字 フォーム IME",
      ],
      [
        "guides/scrolling.html",
        "スクロールできる一覧を作る",
        "Build a scrolling list",
        "Canvasスクロール",
      ],
      [
        ["canvas-uiとpointer", "canvas-ui-and-pointer"],
        "Canvas のフォーカスとポインター",
        "Canvas focus and pointer events",
        "CanvasButton CanvasHoldButton CanvasVirtualList",
      ],
      [
        ["dom-uiとスタイリング", "dom-ui-and-styling"],
        "DOM UI の見た目を変える",
        "Style DOM controls",
        "CSS theme Button HoldButton Label Panel",
      ],
      [
        ["標準canvas値コントロール", "standard-canvas-value-controls"],
        "Canvas の値を読み書きする",
        "Read and write control values",
        "スライダー CanvasCheckbox CanvasNumberInput CanvasSelect CanvasSlider CanvasTextInput",
      ],
      [
        ["仮想ポインターコントロール", "virtual-pointer-controls"],
        "仮想入力の操作",
        "Control virtual inputs",
        "スティック タッチ VirtualInput",
      ],
    ],
  },
  {
    view: 0,
    labels: ["描画とカメラ", "Rendering and cameras"],
    links: [
      [
        "guides/rendering.html",
        "描画とカメラを設定する",
        "Set up rendering and the camera",
        "描画・座標・カメラ 座標 拡大 縮小 Camera",
      ],
      [
        "guides/sprites.html",
        "スプライトをアニメーションさせる",
        "Animate a sprite",
        "SpriteSheetとアニメーション Sprite 画像",
      ],
      [
        "guides/tween.html",
        "Tween で動きやフェードをつける",
        "Animate motion and fades with Tween",
        "Tween・アニメーション 補間",
      ],
      [
        "guides/layout.html",
        "画面サイズと表示範囲を調整する",
        "Adapt the viewport to screen size",
        "レイアウト・Viewport 解像度 レスポンシブ カメラ",
      ],
      [
        ["カメラと座標空間", "camera-and-coordinate-spaces"],
        "座標変換とカメラ追従",
        "Project coordinates and track a target",
        "CameraFollow WorldPoint ScreenPoint worldToScreen pointerToWorld",
      ],
      [
        ["描画前後のコールバック", "render-callbacks"],
        "描画に合わせて表示を更新する",
        "Synchronize overlays with rendering",
        "onBeforeRender onAfterRender on-demand",
      ],
      [
        ["spritesheetとspriteanimation", "spritesheet-and-spriteanimation"],
        "SpriteSheet と SpriteAnimation",
        "SpriteSheet and SpriteAnimation",
        "画像 sprite",
      ],
      [
        ["tweenと表示アニメーション", "tween-and-display-animation"],
        "Tween と表示時間",
        "Animate on the presentation clock",
        "アニメーション Scene.advancePresentation",
      ],
      [
        [
          "ワールド空間マスクと入力元の取得",
          "world-space-rendering-masks-and-input-activity",
        ],
        "描画マスクと入力元の取得",
        "Set a mask and detect the input device",
        "lastInputDevice game.setWorldMask",
      ],
    ],
  },
  {
    view: 0,
    labels: ["盤面と地形", "Boards and terrain"],
    links: [
      [
        "guides/grid.html",
        "Grid に盤面のデータを持たせる",
        "Store a board in a Grid",
        "2次元Grid 盤面 経路 2次元 グリッド",
      ],
      [
        ["図形グリッド必要時の描画", "shapes-grids-and-on-demand-rendering"],
        "GridView で変更したマスだけ更新する",
        "Refresh changed GridView cells",
        "部分更新 グリッド GridView.refreshAt GridView.refreshCells Box Circle",
      ],
      [
        ["等コストのグリッド経路探索", "unit-cost-routes"],
        "グリッドで最短経路を探す",
        "Find shortest paths on a grid",
        "GridRouter findGridRoute A* BFS 経路探索",
      ],
      [
        ["イベント駆動の盤面", "event-driven-boards"],
        "盤面の操作を待つ間は更新を止める",
        "Sleep between board interactions",
        "イベント駆動 待機 描画 RenderMode.EventDriven game.requestRender requestContinuousFrames Tween idle",
      ],
      [
        "guides/tile-geometry.html",
        "ひし形・三角形・六角形のタイルを使う",
        "Use diamond, triangle and hex tiles",
        "ひし形 菱形 ダイヤモンド アイソメトリック DiamondProjection isometric Hex",
      ],
      [
        "guides/tilemap.html",
        "Tilemap で地形を描く",
        "Paint terrain with Tilemap",
        "Tilemapで地形配置 マップ タイル",
      ],
      [
        "guides/tilemap-collision.html",
        "地形に当たり判定をつける",
        "Add terrain collisions",
        "当たり判定 衝突判定 Tilemap 物理 壁 collision",
      ],
      [
        ["2次元固定サイズデータgrid", "fixed-size-two-dimensional-data"],
        "Grid の読み書きと範囲指定",
        "Read and edit a Grid region",
        "grid get set forEachRect Grid.generate",
      ],
      [
        ["tilemap配置", "tilemap-placements"],
        "Tilemap とレイヤーの配置",
        "Place tiles and layers",
        "マップ タイル",
      ],
      [
        ["多角形タイル幾何tilegeometry", "polygon-tile-geometry"],
        "TileGeometry と座標の変換",
        "Convert tile coordinates",
        "ひし形 DiamondProjection TileGeometry.diamond isometric",
      ],
    ],
  },
  {
    view: 0,
    labels: ["音声と時間", "Audio and timing"],
    links: [
      [
        ["audioとフォント", "audio-and-fonts"],
        "音声の再生・音量とフォント",
        "Play audio, adjust volume and load fonts",
        "BGM SE 効果音 AudioPlayback game.audio.play game.audio.unlock maxVoices volume",
      ],
      [
        ["波形の抽出と再生位置の操作", "waveforms-and-playback-controls"],
        "波形の取得と再生位置の変更",
        "Read waveforms and seek audio",
        "音声 BGM サウンド シーク waveformPeaks voice.seek voice.position endAt",
      ],
      [
        ["時計の変換と時刻付き入力", "clock-mapping-and-timed-input"],
        "入力時刻を音声の時間に変換する",
        "Map input timestamps to audio time",
        "音声 同期 音ゲー BGM TimeMapping playbackRate voice.timeline",
      ],
      [
        [
          "記号ボタンから生成音を鳴らす",
          "play-a-generated-sound-from-an-icon-button",
        ],
        "ボタンから効果音を鳴らす",
        "Play a generated sound from a button",
        "音声 サウンド PCM createPcm",
      ],
      [
        ["asset管理", "assets"],
        "素材を読み込んで解放する",
        "Load and release assets",
        "画像 音声 BGM game.assets.load assets.scope handle.release",
      ],
    ],
  },
  {
    view: 1,
    labels: ["サンプルを開く", "Run a sample"],
    links: [
      [
        "playground.html",
        "Playground でコードを試す",
        "Try code in the Playground",
        "編集 実行 ブラウザ サンプル ZIP",
      ],
      ["examples.html", "サンプルギャラリー", "Browse all examples", ""],
      [
        "guides/unified-input.html",
        "2人で別々の入力を使う",
        "Assign inputs to two players",
        "2人用統一入力ラボ マルチプレイ キーボード タッチ",
      ],
      [
        "guides/sdk-integration.html",
        "ゲーム画面と UI の領域を分ける",
        "Split the viewport and UI",
        "SDK integration lab Viewport Flex SDK",
      ],
    ],
  },
  {
    view: 1,
    labels: ["ひとつの機能を試す", "Try one feature"],
    links: [
      [
        "canvas-ui-example.html",
        "Canvas trail で UI を試す",
        "Test controls in Canvas trail",
        "Canvas trail sample",
      ],
      [
        "guides/tile-trail.html",
        "Tile trail でマップを編集する",
        "Edit a map in Tile trail",
        "Tile trail Tilemap タイル",
      ],
      [
        "guides/sprite-garden.html",
        "Sprite garden で画像を動かす",
        "Animate images in Sprite garden",
        "Sprite garden アニメーション",
      ],
    ],
  },
  {
    view: 1,
    labels: ["ゲームの実装を読む", "Explore a game"],
    links: [
      [
        "guides/prism-raid.html",
        "Prism Raidの遊び方と実装",
        "Play Prism Raid",
        "",
      ],
      [
        "guides/blockfall.html",
        "Blockfallのルールと実装",
        "Play Blockfall",
        "",
      ],
    ],
  },
  {
    view: 2,
    labels: ["設計と実行環境", "Design and runtime"],
    links: [
      [
        "architecture.html",
        "エンジンの設計と責務",
        "Explore the engine architecture",
        "設計思想と責務 アーキテクチャ",
      ],
      [
        "guides/host-boundary.html",
        "Core と実行環境の境界を確認する",
        "Separate the engine from its host",
        "CoreとHostの責務境界",
      ],
      [
        ["ヘッドレス実行", "headless-execution"],
        "描画せずにゲームを動かす",
        "Run without a renderer",
        "ヘッドレス Node Core Engine.step",
      ],
      [
        ["rendererポート診断移行", "renderer-ports-diagnostics-and-migration"],
        "Renderer の差し替えと診断",
        "Replace and diagnose the renderer",
        "WebRendererPort EngineError",
      ],
      [
        ["loggerと診断", "logger-and-diagnostics"],
        "ログとエラーを調べる",
        "Inspect logs and errors",
        "Logger GameOptions.onError game.logger.subscribe",
      ],
    ],
  },
  {
    view: 2,
    labels: ["対応状況と配布管理", "Support and releases"],
    links: [
      [
        "limitations.html",
        "対応環境と機能の制約を調べる",
        "Check supported features and limits",
        "ブラウザ 対応環境 制約 サポート Chromium Safari",
      ],
      [
        "roadmap.html",
        "今後の開発計画を読む",
        "Read the development roadmap",
        "開発計画 今後 予定 roadmap",
      ],
      [
        "npm-publishing.html",
        "SDK を npm に公開する",
        "Publish the SDK to npm",
        "npm SDKの公開と運用 メンテナー",
      ],
      [
        "guides/migrate-0.2.0.html",
        "旧版からの移行ガイド（v0.2.0）",
        "Migrate to v0.2.0",
        "v0.2.0への移行",
      ],
    ],
  },
  {
    view: 2,
    labels: ["性能を測る", "Measure performance"],
    links: [
      [
        "en/performance.html",
        "全体の性能測定",
        "Engine benchmarks",
        "Performance measurements ベンチマーク",
      ],
      [
        "en/scroll-performance.html",
        "スクロールの性能測定",
        "Scrolling performance",
        "Scroll projection measurements ベンチマーク",
      ],
      [
        "en/canvas-ui-performance.html",
        "Canvas UI の性能測定",
        "Canvas UI performance",
        "Canvas UI measurements ベンチマーク",
      ],
      [
        "en/collision-performance.html",
        "衝突判定の性能測定",
        "Collision solver benchmarks",
        "Collision Solver measurements ベンチマーク",
      ],
      [
        "en/tilemap-performance.html",
        "Tilemap の性能測定",
        "Tilemap performance",
        "Tilemap measurements ベンチマーク",
      ],
      [
        "en/grid-performance.html",
        "Grid の性能測定",
        "Grid benchmarks",
        "Grid measurements ベンチマーク",
      ],
    ],
  },
  {
    view: 2,
    labels: ["実装の経緯を追う", "Implementation records"],
    links: [
      [
        "en/canvas-ui-implementation.html",
        "Canvas UI の実装記録",
        "Canvas UI validation",
        "Canvas UI validation アーカイブ",
      ],
      [
        "en/collision-implementation.html",
        "衝突判定の実装記録",
        "Collision implementation",
        "Collision implementation validation アーカイブ",
      ],
      [
        "en/tilemap-design.html",
        "Tilemap の初期設計",
        "Early Tilemap design",
        "Tilemap design アーカイブ",
      ],
      [
        "en/input-unification.html",
        "入力の統合記録",
        "Input unification",
        "Input unification validation アーカイブ",
      ],
      [
        "en/shooter-validation.html",
        "シューティングの動作検証",
        "Shooter validation",
        "Triangle / shooter validation アーカイブ",
      ],
    ],
  },
];

const icons = [
  "M4 6h16v13H4z M4 10h16 M8 14l2 1-2 1 M13 16h3",
  "M4 17h5l3-10 3 10h5 M17 14l3 3-3 3",
  "M4 4l6 16 2-6 6 6 2-2-6-6 6-2z",
  "M4 6h10v12H4z M14 10l6-3v10l-6-3",
  "M4 4h16v16H4z M4 12h16 M12 4v16 M7 7h2v2H7z",
  "M3 10v4 M7 6v12 M11 3v18 M15 7v10 M19 9v6",
  "M7 4v16l13-8z",
  "M3 8l9-5 9 5-9 5z M3 12l9 5 9-5 M3 16l9 5 9-5",
];

export function renderGuides({ english, pairs, api, url, escapeHtml }) {
  const lang = Number(english);
  const tabs = english
    ? ["Build a game", "Examples", "Engineering"]
    : ["ゲーム制作", "サンプル", "設計・運用"];
  const chips = english
    ? ["Collision", "Audio", "GridView", "Diamond"]
    : ["当たり判定", "音声", "GridView", "ひし形"];
  const prompt = english ? "Search features and APIs" : "機能名や API 名を検索";
  const cards = groups
    .map(({ view, labels, links }, index) => {
      const rows = links
        .map(([key, ja, en, terms]) => {
          let path = key,
            badge = "";
          if (Array.isArray(key)) {
            const target = api.get(key[lang]);
            if (target?.level !== "h2")
              throw Error(`Missing API topic: ${key[lang]}`);
            path = target.path;
            terms = [terms, target.title, ...target.terms].join(" ");
            badge = "API";
          } else if (key === "playground.html") {
            if (english) path = "en/playground.html";
          } else if (key.startsWith("en/")) {
            if (!english) badge = "EN";
          } else if (english) {
            path = pairs.get(key) ?? key;
            if (!pairs.has(key)) badge = "JA";
          }
          const search = [...labels, ja, en, terms, key].join(" ");
          return `<a data-terms="${escapeHtml(search)}" href="${url(path)}">${escapeHtml(english ? en : ja)}${badge ? `<span class="guide-badge">${badge}</span>` : ""}</a>`;
        })
        .join("");
      return `<section class="guide-card" data-view="${view}">
      <h2><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[view === 0 ? index : 5 + view]}"/></svg>${escapeHtml(labels[lang])}</h2>
      <div id="tasks-${index}">${rows}</div>
      <button type="button" hidden aria-controls="tasks-${index}"></button>
    </section>`;
    })
    .join("");
  return `<div class="guide-search" role="search" hidden>
      <label><svg viewBox="0 0 24 24" stroke-width="2" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M15 15l6 6"/></svg>
      <input type="search" aria-label="${prompt}" placeholder="${prompt}" autocomplete="off"></label>
      <div>${english ? "Try" : "例"} ${chips.map((chip) => `<button type="button">${chip}</button>`).join("")}</div>
    </div>
    <nav class="guide-tabs" aria-label="${english ? "Topics" : "分類"}" hidden>${tabs.map((tab) => `<button type="button">${tab}</button>`).join("")}</nav>
    <div class="guide-status" hidden><span role="status"></span><button type="button"></button></div>
    <div class="guide-cards">${cards}</div>`;
}
