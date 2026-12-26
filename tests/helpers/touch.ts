import { type CDPSession, expect, type Page } from "@playwright/test";

/** CDP can acknowledge a cancel before Chromium delivers it to the page.
 * Observe distinct DOM pointers independently of any game state assertions. */
export async function cancelTouches(
  page: Page,
  session: CDPSession,
  remaining: number,
): Promise<void> {
  const probe = await page.evaluateHandle(() => {
    const ids = new Set<number>();
    const observe = (event: PointerEvent) => {
      if (event.pointerType === "touch") ids.add(event.pointerId);
    };
    window.addEventListener("pointercancel", observe, true);
    return {
      ids,
      stop: () => window.removeEventListener("pointercancel", observe, true),
    };
  });
  try {
    await session.send("Input.dispatchTouchEvent", {
      type: "touchCancel",
      touchPoints: [],
    });
    await expect.poll(() => probe.evaluate((p) => p.ids.size)).toBe(remaining);
  } finally {
    await probe.evaluate((p) => p.stop());
    await probe.dispose();
  }
}
