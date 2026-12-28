import { createHash } from "node:crypto";
import published from "./published-keys.json" with { type: "json" };

// Only the surrounding setup belongs here. The editor's source of truth is the
// same MarkdownIt token that Shiki highlights and the docs copy button copies.
const game = `import { Game } from "@simpludify/web";
const game = new Game();`;
const scene = `${game}
const scene = game.engine.scene;`;
const run = "await game.run();";
const actor = `import { Character } from "@simpludify/web";
${scene}
const actor = game.add(Character());`;
const panel = `import { CanvasColumn, CanvasLabel } from "@simpludify/web";
${scene}
const panel = CanvasColumn([CanvasLabel("Simpludify")], { padding: 32 });
game.canvasUI(panel);`;
const input = `import { Action, defineActions, KeyCode } from "@simpludify/web";
${scene}
const Actions = defineActions({ Move: Action.axis2D(), Fire: Action.button() });
const controls = game.actions(Actions);`;
const viewport = `import { Game, CanvasColumn, CanvasLabel, CanvasPanel, Character } from "@simpludify/web";
const game = new Game();
game.scene("play", (context) => {
  context.add(Character());
  const hud = CanvasLabel("HUD");
  const hint = CanvasLabel("Viewport");`;
const play = '});\nawait game.run("play");';
const drift = [
  "",
  `import { Character } from "@simpludify/web";
${game}
game.add(Character()).add(new Drift());
${run}`,
];
const shape = (name) => [
  "",
  `${game}
game.add(${name});
${run}`,
];
const render = [
  "",
  `${game}
actor.require(Transform.type).x = 400;
actor.require(Transform.type).y = 225;
game.add(actor);
${run}`,
];
const collision = [
  "",
  `import { Engine } from "@simpludify/runtime";
const engine = new Engine();
engine.activate(scene);
for (let i = 0; i < 30; i++) engine.step(1 / 60);
console.log("Contacts", contacts.length, "→", world.contactsFor(collider).length);
engine.dispose();`,
];
const terrain = ["", "console.log(map.get(0, 0), map.get(1, 0));"];
const list = [
  "",
  `${game}
game.canvasUI(list);
${run}`,
];
const bindings = ["", "console.log(input);"];
const recipes = {
  "concepts:1": [scene, run],
  "concepts:2": drift,
  "concepts:3": [
    `import { Label } from "@simpludify/web";
${scene}
const label = Label("0");
game.uiOverlay(label);`,
    run,
  ],
  "api:2": [game, run],
  "api:3": drift,
  "api:4": [
    "",
    `import { Engine } from "@simpludify/runtime";
const engine = new Engine();
engine.activate(scene);
engine.step(1);
engine.dispose();`,
  ],
  "api:5": [
    `import { Engine } from "@simpludify/runtime";
const engine = new Engine();
const scene = engine.scene;`,
    `player.require(Transform.type).x = 135;
engine.step(1 / 60);
console.log("Contacts", contacts.length, "→", world.contactsFor(playerCollider).length);
engine.dispose();`,
  ],
  "api:6": ["", "console.log({ screen, world });"],
  "api:8": ["", 'game.logger.info("Game ready");'],
  "api:9": [
    `import { Actor, Renderable, Transform } from "@simpludify/web";
${game}
const assets = game.assets;
const actor = game.add(new Actor());
actor.add(new Transform({ x: 400, y: 225 }));`,
    run,
  ],
  "api:10": [
    game,
    `await theme.ready;
console.log(music.state, game.audio.group("music").volume);
${run}`,
  ],
  "input-bindings:2": bindings,
  "input-bindings:3": ["", "console.log(JSON.parse(json));"],
  "text-input-design:2": [
    "",
    `import { CanvasColumn } from "@simpludify/web";
${game}
game.canvasUI(CanvasColumn([number, slider], { padding: 16, gap: 12 }));
${run}`,
  ],
  "sdk-consumer-patterns:1": [viewport, play],
  "sdk-integration:1": [viewport, play],
  "sdk-consumer-patterns:2": [
    `import { Character, Game } from "@simpludify/web";
const game = new Game();
const scene = game.engine.scene;
const context = scene;
const actor = game.add(Character());
type World = { x: number };
const world: World = { x: 100 };
function renderBetween(a: World, b: World, t: number) {
  actor.x = a.x + (b.x - a.x) * t;
}`,
    `showCommittedWorld({ x: 650 });
${run}`,
  ],
  "packages:2": ["", "console.log(energy.value);"],
  "npm:2": [
    "",
    `import { Label } from "@simpludify/web";
${game}
game.uiOverlay(Label("Simpludify"));
${run}`,
  ],
  "migrate-0.2.0:3": [
    "",
    "console.log(game.audio.state, game.assets.progress);",
  ],
  "migrate-0.2.0:4": ["", 'game.logger.info("Game ready");'],
  "tween:1": [scene, run],
  "tween:2": [actor, run],
  "tween:3": [panel, run],
  "tween:4": [
    `import { CanvasColumn, CanvasSlider } from "@simpludify/web";
${scene}
const volume = CanvasSlider({ label: "Volume", value: 10 });
const hp = CanvasSlider({ label: "HP", value: 100, readOnly: true });
game.canvasUI(CanvasColumn([volume, hp], { padding: 20, gap: 12 }));`,
    run,
  ],
  "tween:5": [
    `import { canvasTween, Tween } from "@simpludify/web";
${panel}
panel.setPresentation({ offsetX: 60, opacity: 0 });`,
    run,
  ],
  "tween:6": ["", "console.log(state);"],
  "ja/canvas-ui:2": list,
  "en/canvas-ui:4": list,
  "en/canvas-ui:3": [
    'import { CanvasLabel } from "@simpludify/web";',
    `import { CanvasColumn } from "@simpludify/web";
${game}
game.canvasUI(CanvasColumn([status, error]));
${run}`,
  ],
  "sprites:2": ["", 'console.log(grid.get("idle"), atlas.get("face"));'],
  "ja/grid:3": ["", "console.log(grid.get(1, 0), grid.get(1, 1));"],
  "en/grid:3": ["", "console.log(cells.get(1, 0), cells.get(1, 1));"],
  "ja/action-input:2": [
    input,
    `import { Character } from "@simpludify/web";
game.add(Character({ movement: controls.reader(Actions.Move) }));
${run}`,
  ],
  "ja/action-input:3": [input, ""],
  "en/action-input:2": ["", 'await game.run("play");'],
  "ja/replay:3": ['import { Game } from "@simpludify/web";', run],
  "en/replay:4": [
    "",
    `import { Engine, ReplayRecorder } from "@simpludify/runtime";
const engine = new Engine({ seed: 42 });
const A = defineActions({ Move: Action.axis2D(), Fire: Action.button() });
const controls = new ActionController(A, { scene: engine.scene, input: engine.input });
const recorder = new ReplayRecorder(engine, {
  controllers: { player: controls },
  metadata: { gameVersion: "movement-example-1" },
});
controls.createSource().set(A.Move, { x: 1, y: 0 });
for (let i = 0; i < 60; i++) engine.step(1 / 60);
const data = recorder.finish();
engine.dispose();
await viewMovementReplay(data);`,
  ],
  "ja/rendering:1": render,
  "en/rendering:2": render,
  "ja/rendering:4": shape("ship"),
  "en/rendering:1": shape("actor"),
  "rendering:5": [
    `import { Action, defineActions, KeyboardBindings, Character } from "@simpludify/web";
${scene}
const A = defineActions({ Move: Action.axis2D() });
const controls = game.actions(A, { Move: KeyboardBindings.WASD });
const player = game.add(Character({ movement: controls.reader(A.Move) }));
game.camera.zoom = 2;`,
    run,
  ],
  "scenes-ui:2": [
    `import { Label, Panel, defineEvent } from "@simpludify/web";
${scene}
const ScoreChanged = defineEvent<{ score: number }>("ScoreChanged");
const ui = game.uiOverlay.bind(game);`,
    `scene.events.emit(ScoreChanged, { score: 1 });
${run}`,
  ],
  "collision:1": collision,
  "collision:2": terrain,
  "ja/tilemap-collision:1": terrain,
  "tile-geometry:3": shape("actor"),
  "prism-raid:1": [
    "",
    `${game}
ship.require(Transform.type).x = 400;
ship.require(Transform.type).y = 225;
game.add(ship);
${run}`,
  ],
};

// The frozen lists record the one-based IDs of the first published examples.
// Their order must never follow later Markdown edits. Use an explicit marker
// for new examples and to carry a published key across a source change.
export function exampleKey(previous, page, token) {
  const match =
    previous?.type === "html_block" &&
    /^<!-- playground: ([a-z0-9]+(?:-[a-z0-9]+)*) -->$/.exec(
      previous.content.trim(),
    );
  if (match) return match[1];
  const digest = createHash("sha256")
    .update(token.content.trim())
    .digest("hex")
    .slice(0, 24);
  const index = published[page.route]?.indexOf(digest) ?? -1;
  if (index >= 0) return String(index + 1);
  throw Error(
    `Missing Playground key at ${page.source}:${token.map[0] + 1}. Add <!-- playground: name --> before the fence. For an edit, use the existing example's URL suffix.`,
  );
}

export function exampleSource(page, keyPart, token) {
  const name = page.source
    .replace(/(\/README)?\.md$/, "")
    .split("/")
    .at(-1);
  const key = `${name}:${keyPart}`;
  const recipe = recipes[`${page.lang}/${key}`] ?? recipes[key];
  if (!recipe && token.info.trim() !== "ts verify")
    throw Error(
      `Missing Playground context for ${page.source} snippet ${keyPart}`,
    );
  const [before = "", after = ""] = recipe ?? [];
  const imports = new Set();
  let body = token.content.trimEnd();
  if (key === "migrate-0.2.0:3")
    body = body.replace(
      "game.setFont(font);",
      "await font.ready;\ngame.setFont(font);",
    );
  if (key === "input-bindings:2") {
    const prompt =
      page.lang === "ja"
        ? "入力待ちです。ゲーム画面をクリックするか、キーを押してください。"
        : "Waiting for a key or click in the game.";
    body = body.replace(
      "const input = await capture.result;",
      `console.log("${prompt}");\nconst input = await capture.result;`,
    );
  }
  // Keep local assets explicit and portable to the exported Vite project.
  if (
    body.includes("new Game") ||
    before.includes("new Game") ||
    after.includes("new Game")
  ) {
    for (const [literal, file, symbol] of [
      ['import.meta.env.BASE_URL + "player.svg"', "player.svg", "playerUrl"],
      ['"./hero.png"', "player.svg", "playerUrl"],
      ['"hero.png"', "hero.svg", "heroUrl"],
      ['"terrain.png"', "terrain.svg", "terrainUrl"],
      ['"./rules.json"', "rules.json", "rulesUrl"],
      ['"./theme.ogg"', "silence.wav", "audioUrl"],
      ['"./ui.woff2"', "triangle.ttf", "fontUrl"],
    ]) {
      if (!body.includes(literal)) continue;
      imports.add(`import ${symbol} from "./${file}?url";`);
      body = body.replaceAll(literal, symbol);
    }
  }
  if (
    /^(movement|action-input):/.test(key) &&
    body.includes("engine.step(") &&
    !body.includes("console.log(")
  ) {
    body = body.replace(
      "engine.dispose();",
      "console.log(engine.snapshot().actors);\nengine.dispose();",
    );
  }
  const wrapped =
    before || after || imports.size || body !== token.content.trimEnd();
  const markers =
    page.lang === "ja"
      ? ["// ドキュメントの例", "// 実行・結果の確認"]
      : ["// Documentation example", "// Run and inspect"];
  const prefix = [Array.from(imports).join("\n"), before]
    .filter(Boolean)
    .join("\n");
  const code = `${[
    prefix,
    prefix ? markers[0] : "",
    body,
    after ? markers[1] : "",
    after,
  ]
    .filter(Boolean)
    .join("\n")}\n`;
  return { code, adapted: Boolean(wrapped) };
}
