export type FullscreenState = "unavailable" | "windowed" | "fullscreen";

export interface FullscreenOptions {
  /** Optional orientation hint while this element owns fullscreen. */
  orientation?: "landscape" | "portrait";
}
// The browser has one lock per screen. A late completion must never
// release a newer request, even if a different surface made it.
const rotationOwners = new WeakMap<ScreenOrientation, symbol>();
export function fullscreenControl(
  surface: HTMLElement,
  render: (state: FullscreenState, pending: boolean, failed: boolean) => void,
  options: FullscreenOptions = {},
) {
  const doc = surface.ownerDocument;
  let pending = false,
    disposed = false;
  function state(): FullscreenState {
    if (doc.fullscreenElement === surface) return "fullscreen";
    if (
      doc.fullscreenElement ||
      !doc.fullscreenEnabled ||
      typeof surface.requestFullscreen !== "function" ||
      typeof doc.exitFullscreen !== "function"
    )
      return "unavailable";
    return "windowed";
  }
  function refresh(failed = false) {
    if (!disposed) render(state(), pending, failed);
  }
  const orientation = doc.defaultView?.screen?.orientation as
    | (ScreenOrientation & { lock?: (mode: string) => Promise<void> })
    | undefined;
  let active: symbol | undefined;
  function unlock(token: symbol) {
    if (!orientation || rotationOwners.get(orientation) !== token) return;
    rotationOwners.delete(orientation);
    try {
      orientation.unlock();
    } catch {
      /* The browser can revoke a lock on exit. */
    }
  }
  let held = false;
  function release() {
    if (active && held) unlock(active);
    active = undefined;
    held = false;
  }
  async function requestOrientation() {
    if (!options.orientation || !orientation?.lock) return;
    const token = Symbol();
    active = token;
    rotationOwners.set(orientation, token);
    try {
      await orientation.lock(options.orientation);
      if (active !== token || doc.fullscreenElement !== surface) unlock(token);
      else held = true;
    } catch {
      if (rotationOwners.get(orientation) === token)
        rotationOwners.delete(orientation);
      // A rejected orientation hint does not fail fullscreen.
    }
  }
  const changed = () => {
    if (doc.fullscreenElement !== surface) release();
    refresh();
  };
  doc.addEventListener("fullscreenchange", changed);
  refresh();
  return {
    async toggle() {
      const current = state();
      if (pending || disposed || current === "unavailable") return;
      pending = true;
      let failed = false;
      try {
        const result =
          current === "fullscreen"
            ? doc.exitFullscreen()
            : surface.requestFullscreen({ navigationUI: "hide" });
        refresh();
        await result;
        if (doc.fullscreenElement !== surface) release();
        else if (!disposed && current === "windowed") void requestOrientation();
      } catch {
        failed = true;
      } finally {
        pending = false;
        refresh(failed);
      }
    },
    dispose() {
      disposed = true;
      release();
      doc.removeEventListener("fullscreenchange", changed);
    },
  };
}

/** Observe usable CSS pixels. Select a primitive mode to suppress redundant changes. */
export function observeLayout<T>(
  element: Element,
  choose: (width: number, height: number) => T,
  apply: (mode: T) => void,
): () => void {
  let mode: T,
    initialized = false,
    active = true;
  const observer = new ResizeObserver((entries) => {
    const rect = entries[0]?.contentRect;
    if (!active || !rect || rect.width <= 0 || rect.height <= 0) return;
    const next = choose(rect.width, rect.height);
    if (!initialized || !Object.is(mode, next)) {
      initialized = true;
      mode = next;
      apply(mode);
    }
  });
  observer.observe(element);
  return () => {
    active = false;
    observer.disconnect();
  };
}
