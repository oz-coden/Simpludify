// Trusted bootstrap in an opaque-origin iframe. Only the initial parent message
// carries a port. User source is delivered as data, never interpolated into HTML.
const nonce = document.currentScript.nonce;
function moduleUrl(js) {
  return URL.createObjectURL(new Blob([js], { type: "text/javascript" }));
}
function installScript(type, text, onError) {
  const script = document.createElement("script");
  script.type = type;
  script.nonce = nonce;
  script.textContent = text;
  if (onError) script.addEventListener("error", onError, { once: true });
  document.head.append(script);
}
function formatValue(value) {
  if (typeof value === "string") return value;
  if (value instanceof Error) return `${value.name}: ${value.message}`;
  if (typeof value !== "object" || value === null) return String(value);
  const seen = new WeakSet();
  let left = 80;
  try {
    return (
      JSON.stringify(value, (_key, v) => {
        if (--left < 0) return;
        if (typeof v === "bigint") return String(v);
        if (v && typeof v === "object") {
          if (seen.has(v)) return "[Circular]";
          seen.add(v);
        }
        return v;
      }) ?? String(value)
    );
  } catch {
    return "[Object]";
  }
}

// Use Game's public FrameDriver port to freeze both clocks together. A custom
// driver supplied by the example always wins. Never drive the game over IPC.
function driver() {
  let pending,
    time = 0,
    last,
    frame,
    paused = false;
  function tick(ms) {
    const next = pending;
    pending = undefined;
    time += ms;
    next?.(time);
  }
  function schedule() {
    if (!paused && pending)
      frame = requestAnimationFrame((now) => {
        tick(last === undefined ? 0 : now - last);
        last = now;
      });
  }
  return {
    request(callback) {
      pending = callback;
      schedule();
      return 1;
    },
    cancel() {
      cancelAnimationFrame(frame);
      pending = undefined;
    },
    get paused() {
      return paused;
    },
    pause() {
      paused = !paused;
      if (paused) cancelAnimationFrame(frame);
      else {
        last = undefined;
        schedule();
      }
    },
    step() {
      if (paused) tick(1000 / 60);
    },
  };
}

function snapshot(game, sdk) {
  const scene = game.engine.scene;
  const actors = scene.actors.slice(0, 50).map((actor) => {
    const t = actor.get(sdk.Transform.type),
      m = actor.get(sdk.Motion.type),
      r = actor.get(sdk.Renderable.type),
      a = actor.get(sdk.ActionMovement.type);
    return {
      id: actor.id,
      enabled: actor.enabled,
      Transform: t && { x: t.x, y: t.y, rotation: t.rotation },
      Motion: m && { speed: m.speed, x: m.direction.x, y: m.direction.y },
      Renderable: r && {
        width: r.width,
        height: r.height,
        color: r.color,
        visible: r.visible,
      },
      ActionMovement: a && { scale: a.scale },
    };
  });
  return { scene: scene.id, count: scene.actors.length, actors };
}

async function launch(data, port) {
  let lines = 0;
  const send = (kind, value) => port.postMessage({ kind, value });
  const fail = (error, event) => {
    const frame =
      typeof error?.stack === "string" &&
      /\bmain\.js:(\d+):(\d+)/.exec(error.stack);
    const position = frame
      ? [+frame[1], +frame[2]]
      : event?.filename?.endsWith("main.js")
        ? [event.lineno, event.colno]
        : undefined;
    send("failure", { message: formatValue(error).slice(0, 2048), position });
  };
  addEventListener("error", (e) => fail(e.error ?? e.message, e));
  addEventListener("unhandledrejection", (e) => fail(e.reason));
  for (const level of ["log", "info", "debug", "warn", "error"]) {
    console[level] = (...args) => {
      if (lines++ < 200)
        send("log", {
          level,
          text: args.map(formatValue).join(" ").slice(0, 4096),
        });
      else if (lines === 201) send("log", { level: "warn", text: "… (200)" });
    };
  }
  try {
    const style = document.createElement("style");
    style.textContent = data.css;
    document.head.append(style);
    const { modules } = await import(moduleUrl(data.sdk));
    const web = modules["@simpludify/web"];
    const games = new Map();
    let inspecting = false;
    function current() {
      let active;
      for (const [game, state] of games) {
        if (game.engine.disposed) games.delete(game);
        else if (state.running && !active)
          active = { game, clock: state.clock };
      }
      return active ?? {};
    }
    function report() {
      const { game, clock } = current();
      send("controls", {
        live: !!game,
        frames: !!clock,
        paused: !!clock?.paused,
      });
      if (inspecting) send("snapshot", game ? snapshot(game, web) : null);
    }
    class Game extends web.Game {
      constructor(options = {}) {
        const clock = options.frames ? undefined : driver();
        super(clock ? { ...options, frames: clock } : options);
        games.set(this, { clock, running: false });
        this.logger.subscribe((entry) => {
          if (entry.fatal) fail(entry.cause ?? entry.message);
        });
      }
      run(...args) {
        const result = super.run(...args);
        const state = games.get(this);
        if (state && !state.running) {
          state.running = true;
          report();
        }
        return result;
      }
    }
    modules["@simpludify/web"] = { ...web, Game };
    modules["@simpludify/web/style.css"] = {};
    globalThis.playgroundModules = modules;
    const imports = {};
    for (const [name, api] of Object.entries(modules)) {
      const exports = Object.keys(api)
        .map(
          (key) =>
            `export const ${key}=globalThis.playgroundModules[${JSON.stringify(name)}].${key};`,
        )
        .join("\n");
      imports[name] = moduleUrl(exports);
    }
    for (const [file, url] of Object.entries(data.assets)) {
      imports[`./${file}?url`] = moduleUrl(
        `export default ${JSON.stringify(url)};`,
      );
    }
    installScript("importmap", JSON.stringify({ imports }));
    port.onmessage = ({ data: command }) => {
      if (command === "clear") {
        lines = 0;
        return;
      }
      if (command === "pause") current().clock?.pause();
      if (command === "step") current().clock?.step();
      if (command === "inspect" || command === "console")
        inspecting = command === "inspect";
      if (command === "dispose") {
        for (const game of games.keys()) game.dispose();
        games.clear();
        port.close();
        return;
      }
      report();
    };
    setInterval(() => {
      if (inspecting || [...games.keys()].some((g) => g.engine.disposed))
        report();
    }, 200);
    addEventListener("pagehide", () => {
      for (const game of games.keys()) game.dispose();
    });
    globalThis.playgroundDone = () => {
      report();
      send("done", !!current().game);
    };
    installScript(
      "module",
      `${data.js}\n;globalThis.playgroundDone();\n//# sourceURL=main.js`,
      () => fail(new Error("Could not load main.ts or one of its imports.")),
    );
  } catch (error) {
    fail(error);
  }
}
addEventListener("message", function receive(event) {
  if (event.source !== parent || !event.ports[0]) return;
  removeEventListener("message", receive);
  launch(event.data, event.ports[0]);
});
