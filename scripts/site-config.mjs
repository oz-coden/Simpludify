export const repository = "https://github.com/oz-coden/Simpludify";
export const examples = [
  {
    id: "input-bindings",
    en: {
      summary: "Capture, save and restore bindings",
      controls:
        "Move with WASD or the left stick. Jump with Space, mouse Back or the south pad button. Select Capture, release the control, then press a new one. Try Save, Restore and Reset.",
    },
    title: "Input bindings lab",
    summary: "キー・マウス・パッドの割り当て、入力取得、保存と復元",
    controls:
      "WASDか左スティックで移動。Space・マウス戻る・パッドSouthでJump。Capture後は押下を解放して1入力を取得し、Cancelで中止。Save/Restore/Resetで設定を確認できます。",
    guide: "guides/input-bindings.html",
  },
  {
    id: "virtual-input",
    en: {
      summary: "Use separate touch zones and multitouch controls",
      controls:
        "Use the left stick to move and the right stick to aim. Drag across the center to test pointer ownership. Hold blue or drag and release red. Try the different stick modes and resize.",
    },
    title: "Virtual input lab",
    summary: "左右スティック・中央の空白・マルチタッチ・方向付きボタン",
    controls:
      "左44%で移動、右44%で照準。指が交差しても担当は固定。青は方向なし長押し、赤はドラッグして確定。マウス、固定・浮動・追従、表示・入力の切り替え、Program、リサイズを試せます。",
    guide: "guides/virtual-input.html",
  },
  {
    id: "unified-input",
    en: {
      summary: "Switch input sources without replacing either player",
      controls:
        "Use WASD and F for P1. Choose Keyboard + pad and use the arrow keys and slash for P2. Try touch sticks, Mode, Pad and Labels.",
    },
    title: "Unified input lab",
    summary: "2人のCharacterへキーボード・パッド・タッチ・プログラム入力",
    controls:
      "P1はWASD/F、P2はKeyboard + pad選択後に矢印/Slash。各プレイヤーの方向・Fireボタンはタッチ対応。Modeで入力元、Padで接続先、Labelsで表示名を切り替えます。",
    guide: "guides/unified-input.html",
  },
  {
    id: "sdk-integration",
    en: {
      summary:
        "Combine a flexible viewport, a DOM form and presentation tweens",
      controls:
        "Press Step repeatedly, then Restart. Pause and watch the UI continue. Use Tab to switch focus and Scene or Return to test disposal.",
    },
    title: "SDK integration lab",
    summary: "Flex連動Viewport・DOMフォーム・整数ステップの表示Tween",
    controls:
      "Stepを連打、Restartで初期化。Pause中も表示Tweenが進みます。TabでDOMとCanvas入力を移動し、Scene/Returnで破棄と再生成を確認できます。",
    guide: "guides/sdk-integration.html",
  },
  {
    id: "tile-geometry",
    en: {
      summary: "Pick and edit square, diamond, triangle and hex tiles",
      controls:
        "Change Geometry and tap a tile to recolor it and highlight neighbors. Try Pan, Zoom, visibility and both hex orientations.",
    },
    title: "Tile geometry lab",
    summary: "正方形・ひし形・三角形・六角形の描画、選択、隣接と動的更新",
    controls:
      "Geometryを切り替え、タイルをクリック／タップして色変更と隣接セルを確認。Pan・Zoom、非表示切り替え、Scene再生成も操作できます。六角形はPointy/Flat対応。",
    guide: "guides/tile-geometry.html",
  },
  {
    id: "tween",
    en: {
      summary: "Compare easing and simulation and presentation clocks",
      controls:
        "Use Start or Restart, then move with WASD. Pause the game and try the fade, slide and HP controls. Drag a value and compare Sequence and Parallel.",
    },
    title: "Tween lab",
    summary: "汎用Tween・Easing・Actor/UI・Slider・2つの時計",
    controls:
      "Start/RestartでEasingを比較。WASDでSpriteのワールド位置とは独立した描画オフセットを確認。Pause game中もFade/Slide UIやHP表示を操作できます。Tween値のドラッグ、Sequence/Parallel、破棄・再生成も試せます。",
    guide: "guides/tween.html",
  },
  {
    id: "character",
    en: {
      summary: "Move a single character",
      controls:
        "Click the game or focus it with Tab and use WASD. A keyboard is required.",
    },
    title: "Character",
    summary: "最小のキャラクター移動",
    controls:
      "ゲーム領域をクリック／Tabで選択し、WASDで移動。スマートフォンでは外付けキーボードが必要です。",
    guide: "guides/input.html",
  },
  {
    id: "ui-scenes",
    en: {
      summary: "Switch scenes from a DOM interface",
      controls:
        "Move with WASD. Click or tap a button, or use Tab and Enter to change scenes.",
    },
    title: "UI / Scenes",
    summary: "DOM UIとSceneの切り替え",
    controls:
      "WASDで移動。ボタンをクリック／タップ、またはTab・EnterでSceneを切り替えます。タッチだけでもUI操作を試せます。",
    guide: "guides/scenes-ui.html",
  },
  {
    id: "composition",
    en: {
      summary: "Combine Components, events and timers",
      controls:
        "Collect amber beacons with WASD. Tap an empty area to add one. Try Add beacon, Zoom and Restart. Movement requires a keyboard.",
    },
    title: "Beacon Field",
    summary: "Component・イベント・タイマーを組み合わせる",
    controls:
      "WASDで琥珀色のビーコンを収集。空き領域のクリック／タップで追加。Add beacon・Zoom・Restartはタッチ対応。移動にはキーボードが必要です。",
    guide: "concepts.html",
  },
  {
    id: "signal-run",
    en: {
      summary: "Collect signals and avoid hazards",
      controls:
        "Start a run and collect six signals in 30 seconds. Avoid red and slide along blue walls. Use WASD, arrows, tap a destination or hold the on-screen buttons.",
    },
    title: "Signal Run",
    summary: "Trigger・Solid・勝敗・再プレイ",
    controls:
      "Start runから開始。WASD／矢印、空き領域のクリック／タップ、または下部の長押しボタンで移動。30秒以内に6個の信号を収集し、赤を避け、青い壁に沿って進みます。Pause・Restart・Menu・Zoomも利用できます。",
    guide: "guides/collision.html",
  },
  {
    id: "blockfall",
    en: {
      summary: "Use an integer board, a seeded bag, hold and a ghost piece",
      controls:
        "Move with the left and right arrows. Rotate with Up, X or Z. Down drops slowly and Space drops instantly. C or Shift holds a piece. Pause with P or Escape. On-screen buttons cover every action.",
    },
    title: "Blockfall",
    summary: "整数グリッドの落ち物パズル・seed付き7-bag・ホールド・ゴースト",
    controls:
      "← →移動、↑ / X・Z回転、↓ソフトドロップ、Spaceハードドロップ、C / Shiftホールド、P / Esc一時停止。スマートフォンは下部ボタンで全操作に対応。",
    guide: "guides/blockfall.html",
  },
  {
    id: "prism-raid",
    en: {
      summary: "Survive three waves in a triangular ship",
      controls:
        "Select Start mission. Move with WASD or arrows, hold Space to fire, and use Shift to dash. Touch controls support simultaneous movement and fire. Pause with P or Escape, or watch the autopilot.",
    },
    title: "Prism Raid",
    summary: "Triangle機体で3ウェーブを迎撃するシューティング",
    controls:
      "Start missionで開始。WASD／矢印で移動、Space長押しで連射、Shift／DASHで移動速度2倍。タッチは下部の方向ボタンとFIREを同時に長押し。P／EscまたはPauseで停止。Watch autopilotで入力APIによる自動プレイを観察できます。",
    guide: "guides/prism-raid.html",
  },
  {
    id: "sprites",
    en: {
      summary: "Share an image and control sprite playback",
      controls:
        "Focus the game and use WASD to move. Use the buttons to control companion animations and switch scenes.",
    },
    title: "Sprite garden",
    summary: "SpriteSheet・アニメーション・共有画像",
    controls:
      "ゲーム領域にフォーカスしてWASDで移動。ボタンで仲間の再生操作やScene往復ができます。移動にはキーボードが必要です。",
    guide: "guides/sprites.html",
  },
  {
    id: "tilemap",
    en: {
      summary: "Paint terrain and follow a character",
      controls:
        "Focus the game and move with WASD. Paint under the player, leave and return, or toggle a wall and test collisions. Water acts as a Trigger.",
    },
    title: "Tile trail",
    summary: "Grid・SpriteSheetで地形配置・編集・カメラ追従",
    controls:
      "ゲームをフォーカスしてWASDで移動。Paint under playerで足元を変更、Leave/ReturnでScene往復。石・木の壁、水Trigger、Toggle wall aheadで生成／破壊、Toggle collisionで衝突を切り替えます。",
    guide: "guides/tilemap.html",
  },
  {
    id: "canvas-ui",
    en: {
      summary: "Combine a Canvas HUD, flexible layout, input and terrain",
      controls:
        "Start, then use WASD or the on-screen buttons. Edit a wall, pause and resume, or return to the menu. Tab, Enter and Space also work.",
    },
    title: "Canvas trail",
    summary: "Canvas HUD・Flex・Pointer・Action・地形衝突を統合",
    controls:
      "Startで開始。WASDまたは下部の方向ボタンで移動し、石の壁と衝突。Wallで壁を編集、Pause/P/Escで停止・再開、空白を選択、Menu/StartでSceneを再生成。Tab・Enter・Spaceでも操作できます。",
    guide: "guides/canvas-ui.html",
  },
];

const chapters = [
  ["runtime", "Game・Scene と実行環境", "Game, Scenes and runtime"],
  ["actors", "Actor と Component", "Actors and Components"],
  ["collision", "衝突判定", "Collision detection"],
  ["input", "入力と UI", "Input and UI"],
  ["rendering", "描画とカメラ", "Rendering and cameras"],
  ["grid", "盤面と地形", "Grids and terrain"],
  ["audio", "素材・音声と時間", "Assets, audio and timing"],
  ["diagnostics", "診断と拡張", "Diagnostics and extensions"],
];

export const pages = [
  // --- Japanese Pages ---
  ["index.html", "docs/ja/index.md", "目的別ガイド", "はじめに"],
  [
    "getting-started.html",
    "docs/ja/getting-started.md",
    "導入と最初のゲーム",
    "はじめに",
  ],
  [
    "guides/compatibility.html",
    "docs/ja/compatibility.md",
    "パッケージ互換性",
    "はじめに",
  ],
  ["concepts.html", "docs/ja/concepts.md", "基本概念", "はじめに"],
  ["api.html", "docs/ja/api.md", "APIリファレンス", "リファレンス"],
  [
    "architecture.html",
    "docs/ja/architecture.md",
    "設計思想と責務",
    "プロジェクト",
  ],
  [
    "guides/input-bindings.html",
    "docs/ja/specs/input-bindings.md",
    "入力Binding・キャプチャ",
    "ガイド",
  ],
  [
    "guides/virtual-input.html",
    "docs/ja/specs/virtual-input.md",
    "仮想スティック・ポインター",
    "ガイド",
  ],
  ["guides/layout.html", "docs/ja/layout.md", "レイアウト・Viewport", "ガイド"],
  [
    "guides/canvas-controls.html",
    "docs/ja/specs/canvas-controls.md",
    "Canvas値コントロール",
    "ガイド",
  ],
  [
    "guides/editing.html",
    "docs/ja/specs/text-input-design.md",
    "ネイティブ文字編集",
    "ガイド",
  ],
  [
    "guides/scrolling.html",
    "docs/ja/specs/scrolling.md",
    "Canvasスクロール",
    "ガイド",
  ],
  [
    "guides/sdk-patterns.html",
    "docs/ja/specs/sdk-consumer-patterns.md",
    "SDK利用パターン",
    "ガイド",
  ],
  [
    "guides/gamepads.html",
    "docs/ja/specs/gamepads.md",
    "ゲームパッド・入力元",
    "ガイド",
  ],
  [
    "guides/packages.html",
    "docs/ja/specs/packages.md",
    "SDK パッケージ",
    "ガイド",
  ],
  ["guides/npm.html", "docs/ja/npm.md", "npm SDK導入", "ガイド"],
  [
    "guides/migrate-0.2.0.html",
    "docs/ja/migrate-0.2.0.md",
    "v0.2.0への移行",
    "ガイド",
  ],
  [
    "guides/tween.html",
    "docs/ja/specs/tween.md",
    "Tween・アニメーション",
    "ガイド",
  ],
  [
    "guides/canvas-ui.html",
    "docs/ja/specs/canvas-ui.md",
    "Canvas UI・Flex・Pointer",
    "ガイド",
  ],
  [
    "guides/tilemap.html",
    "docs/ja/specs/tilemap.md",
    "Tilemapで地形配置",
    "ガイド",
  ],
  [
    "guides/sprites.html",
    "docs/ja/specs/sprites.md",
    "SpriteSheetとアニメーション",
    "ガイド",
  ],
  ["guides/grid.html", "docs/ja/specs/grid.md", "2次元Grid", "ガイド"],
  [
    "guides/input.html",
    "docs/ja/specs/action-input.md",
    "入力とゲームループ",
    "ガイド",
  ],
  [
    "guides/movement.html",
    "docs/ja/specs/movement.md",
    "移動とComponent",
    "ガイド",
  ],
  [
    "guides/replay.html",
    "docs/ja/specs/replay.md",
    "乱数・Replay・固定ステップ",
    "ガイド",
  ],
  [
    "guides/rendering.html",
    "docs/ja/specs/rendering.md",
    "描画・座標・カメラ",
    "ガイド",
  ],
  [
    "guides/scenes-ui.html",
    "docs/ja/scenes-ui.md",
    "Scene・状態・UI",
    "ガイド",
  ],
  [
    "guides/collision.html",
    "docs/ja/collision.md",
    "衝突判定と位置補正",
    "ガイド",
  ],
  [
    "guides/tile-geometry.html",
    "docs/ja/specs/tile-geometry.md",
    "ひし形・三角形・六角形タイル",
    "ガイド",
  ],
  [
    "guides/host-boundary.html",
    "docs/ja/host-boundary.md",
    "CoreとHostの責務境界",
    "ガイド",
  ],
  [
    "guides/tilemap-collision.html",
    "docs/ja/specs/tilemap-collision.md",
    "Tilemapの地形衝突",
    "ガイド",
  ],
  ["examples.html", "docs/ja/examples.md", "サンプルギャラリー", "サンプル"],
  [
    "guides/unified-input.html",
    "docs/ja/specs/unified-input.md",
    "2人用統一入力ラボ",
    "サンプル",
  ],
  [
    "guides/sdk-integration.html",
    "examples/sdk-integration/README.md",
    "SDK integration lab",
    "サンプル",
  ],
  [
    "canvas-ui-example.html",
    "examples/canvas-ui/README.md",
    "Canvas trail sample",
    "サンプル",
  ],
  [
    "guides/tile-trail.html",
    "examples/tilemap/README.md",
    "Tile trail",
    "サンプル",
  ],
  [
    "guides/sprite-garden.html",
    "examples/sprites/README.md",
    "Sprite garden",
    "サンプル",
  ],
  [
    "guides/prism-raid.html",
    "examples/prism-raid/README.md",
    "Prism Raidの遊び方と実装",
    "サンプル",
  ],
  [
    "guides/blockfall.html",
    "examples/blockfall/README.md",
    "Blockfallのルールと実装",
    "サンプル",
  ],
  [
    "limitations.html",
    "docs/ja/limitations.md",
    "対応範囲と制約",
    "プロジェクト",
  ],
  ["hosting.html", "docs/ja/hosting.md", "ビルド・公開・通信", "プロジェクト"],
  ["licensing.html", "docs/ja/licensing.md", "ライセンス", "プロジェクト"],
  ["roadmap.html", "docs/ja/roadmap.md", "開発ロードマップ", "プロジェクト"],
  [
    "npm-publishing.html",
    "docs/ja/npm-publishing.md",
    "npm SDKの公開と運用",
    "プロジェクト",
  ],

  // --- English Pages ---
  ["en/index.html", "docs/en/index.md", "Find a guide", "Getting started"],
  [
    "en/getting-started.html",
    "docs/en/getting-started.md",
    "First game",
    "Getting started",
  ],
  [
    "en/compatibility.html",
    "docs/en/compatibility.md",
    "Package compatibility",
    "Getting started",
  ],
  [
    "en/concepts.html",
    "docs/en/concepts.md",
    "Core concepts",
    "Getting started",
  ],
  ["en/api.html", "docs/en/api.md", "API contracts", "Reference"],
  [
    "en/architecture.html",
    "docs/en/architecture.md",
    "Architecture and ownership",
    "Guides",
  ],
  [
    "en/input-bindings.html",
    "docs/en/specs/input-bindings.md",
    "Physical bindings and capture",
    "Guides",
  ],
  [
    "en/virtual-input.html",
    "docs/en/specs/virtual-input.md",
    "Virtual sticks and pointer controls",
    "Guides",
  ],
  [
    "en/actions.html",
    "docs/en/specs/action-input.md",
    "Typed Action input",
    "Guides",
  ],
  [
    "en/gamepads.html",
    "docs/en/specs/gamepads.md",
    "Gamepads and unified input",
    "Guides",
  ],
  ["en/layout.html", "docs/en/layout.md", "Layout and viewport", "Guides"],
  ["en/collision.html", "docs/en/collision.md", "Collision guide", "Guides"],
  ["en/scenes-ui.html", "docs/en/scenes-ui.md", "Scenes and UI", "Guides"],
  [
    "en/canvas-ui.html",
    "docs/en/specs/canvas-ui.md",
    "Canvas UI and input",
    "Guides",
  ],
  [
    "en/canvas-controls.html",
    "docs/en/specs/canvas-controls.md",
    "Canvas value controls",
    "Guides",
  ],
  [
    "en/text-input-design.html",
    "docs/en/specs/text-input-design.md",
    "Native Canvas editing",
    "Guides",
  ],
  [
    "en/scrolling.html",
    "docs/en/specs/scrolling.md",
    "Canvas scrolling and input",
    "Guides",
  ],
  ["en/grid.html", "docs/en/specs/grid.md", "Fixed-size Grid", "Guides"],
  [
    "en/movement.html",
    "docs/en/specs/movement.md",
    "Movement composition",
    "Guides",
  ],
  [
    "en/rendering.html",
    "docs/en/specs/rendering.md",
    "Live rendering",
    "Guides",
  ],
  [
    "en/sprites.html",
    "docs/en/specs/sprites.md",
    "Sprite sheets / animation",
    "Guides",
  ],
  ["en/tilemap.html", "docs/en/specs/tilemap.md", "Tilemap API", "Guides"],
  [
    "en/tilemap-collision.html",
    "docs/en/specs/tilemap-collision.md",
    "Tilemap terrain collision",
    "Guides",
  ],
  [
    "en/tile-geometry.html",
    "docs/en/specs/tile-geometry.md",
    "Tile geometry contracts",
    "Guides",
  ],
  ["en/tween.html", "docs/en/specs/tween.md", "Tween and animation", "Guides"],
  [
    "en/replay.html",
    "docs/en/specs/replay.md",
    "Random / Replay / fixed steps",
    "Guides",
  ],
  [
    "en/sdk-consumer-patterns.html",
    "docs/en/specs/sdk-consumer-patterns.md",
    "SDK consumer patterns",
    "Guides",
  ],
  [
    "en/host-boundary.html",
    "docs/en/host-boundary.md",
    "Core modules and Host contracts",
    "Guides",
  ],
  ["en/packages.html", "docs/en/specs/packages.md", "SDK packages", "Guides"],
  ["en/npm.html", "docs/en/npm.md", "npm SDK setup", "Guides"],
  [
    "en/migrate-0.2.0.html",
    "docs/en/migrate-0.2.0.md",
    "Migrate to v0.2.0",
    "Guides",
  ],
  [
    "en/examples.html",
    "docs/en/examples.md",
    "Interactive examples gallery",
    "Examples",
  ],
  [
    "en/unified-input.html",
    "examples/unified-input/README.md",
    "Two-player input lab",
    "Examples",
  ],
  [
    "en/limitations.html",
    "docs/en/limitations.md",
    "Platform limits",
    "Project",
  ],
  ["en/hosting.html", "docs/en/hosting.md", "Build and hosting", "Project"],
  ["en/licensing.html", "docs/en/licensing.md", "Licensing", "Project"],
  ["en/roadmap.html", "docs/en/roadmap.md", "Roadmap", "Project"],
  [
    "en/npm-publishing.html",
    "docs/en/npm-publishing.md",
    "Publishing experimental npm SDK",
    "Project",
  ],
  [
    "en/performance.html",
    "docs/benchmarks/performance.md",
    "Performance measurements",
    "Engineering records",
  ],
  [
    "en/scroll-performance.html",
    "docs/benchmarks/scroll-performance.md",
    "Scroll projection measurements",
    "Engineering records",
  ],
  [
    "en/canvas-ui-performance.html",
    "docs/benchmarks/canvas-ui-performance.md",
    "Canvas UI measurements",
    "Engineering records",
  ],
  [
    "en/collision-performance.html",
    "docs/benchmarks/collision-performance.md",
    "Collision Solver measurements",
    "Engineering records",
  ],
  [
    "en/tilemap-performance.html",
    "docs/benchmarks/tilemap-performance.md",
    "Tilemap measurements",
    "Engineering records",
  ],
  [
    "en/grid-performance.html",
    "docs/benchmarks/grid-performance.md",
    "Grid measurements",
    "Engineering records",
  ],
  [
    "en/canvas-ui-implementation.html",
    "docs/archive/canvas-ui-implementation.md",
    "Canvas UI validation",
    "Engineering records",
  ],
  [
    "en/collision-implementation.html",
    "docs/archive/collision-implementation.md",
    "Collision implementation validation",
    "Engineering records",
  ],
  [
    "en/tilemap-design.html",
    "docs/archive/tilemap-design.md",
    "Tilemap design",
    "Engineering records",
  ],
  [
    "en/input-unification.html",
    "docs/archive/input-unification.md",
    "Input unification validation",
    "Engineering records",
  ],
  [
    "en/shooter-validation.html",
    "docs/archive/shooter-validation.md",
    "Triangle / shooter validation",
    "Engineering records",
  ],
  ...chapters.flatMap(([key, ja, en]) => [
    [
      `api/${key}.html`,
      `docs/ja/api/${key}.md`,
      ja,
      "リファレンス",
      "api.html",
    ],
    [
      `en/api/${key}.html`,
      `docs/en/api/${key}.md`,
      en,
      "Reference",
      "en/api.html",
    ],
  ]),
].map(([route, source, title, section, apiIndex]) => ({
  apiIndex,
  route,
  source,
  title,
  section,
  lang: route.startsWith("en/") ? "en" : "ja",
}));

export const languagePairs = [
  ...chapters.map(([key]) => [`api/${key}.html`, `en/api/${key}.html`]),
  ["index.html", "en/index.html"],
  ["getting-started.html", "en/getting-started.html"],
  ["concepts.html", "en/concepts.html"],
  ["api.html", "en/api.html"],
  ["architecture.html", "en/architecture.html"],
  ["guides/input-bindings.html", "en/input-bindings.html"],
  ["guides/virtual-input.html", "en/virtual-input.html"],
  ["guides/layout.html", "en/layout.html"],
  ["guides/collision.html", "en/collision.html"],
  ["guides/packages.html", "en/packages.html"],
  ["guides/compatibility.html", "en/compatibility.html"],
  ["guides/npm.html", "en/npm.html"],
  ["guides/migrate-0.2.0.html", "en/migrate-0.2.0.html"],
  ["guides/input.html", "en/actions.html"],
  ["guides/gamepads.html", "en/gamepads.html"],
  ["guides/unified-input.html", "en/unified-input.html"],
  ["guides/scenes-ui.html", "en/scenes-ui.html"],
  ["guides/canvas-ui.html", "en/canvas-ui.html"],
  ["guides/canvas-controls.html", "en/canvas-controls.html"],
  ["guides/editing.html", "en/text-input-design.html"],
  ["guides/scrolling.html", "en/scrolling.html"],
  ["guides/sdk-patterns.html", "en/sdk-consumer-patterns.html"],
  ["guides/grid.html", "en/grid.html"],
  ["guides/movement.html", "en/movement.html"],
  ["guides/rendering.html", "en/rendering.html"],
  ["guides/replay.html", "en/replay.html"],
  ["guides/tween.html", "en/tween.html"],
  ["guides/sprites.html", "en/sprites.html"],
  ["guides/tilemap.html", "en/tilemap.html"],
  ["guides/tile-geometry.html", "en/tile-geometry.html"],
  ["guides/host-boundary.html", "en/host-boundary.html"],
  ["guides/tilemap-collision.html", "en/tilemap-collision.html"],
  ["examples.html", "en/examples.html"],
  ["limitations.html", "en/limitations.html"],
  ["hosting.html", "en/hosting.html"],
  ["licensing.html", "en/licensing.html"],
  ["roadmap.html", "en/roadmap.html"],
  ["npm-publishing.html", "en/npm-publishing.html"],
];
