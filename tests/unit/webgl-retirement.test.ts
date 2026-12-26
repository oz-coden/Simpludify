import { afterEach, expect, it, vi } from "vitest";
import { retireContext } from "../../packages/web/src/webgl-retirement";

afterEach(() => {
  vi.useRealTimers();
});
function context() {
  vi.useFakeTimers();
  const fence = {};
  const gl = {
    fenceSync: vi.fn((): WebGLSync | null => fence),
    flush: vi.fn(),
    clientWaitSync: vi.fn(() => 0x911b),
    deleteSync: vi.fn(),
    isContextLost: vi.fn(() => false),
    SYNC_GPU_COMMANDS_COMPLETE: 0x9117 as const,
    TIMEOUT_EXPIRED: 0x911b as const,
  };
  const extension = { loseContext: vi.fn(), restoreContext: vi.fn() };
  return { gl, extension, fence };
}

it("defers only final context loss and never blocks a poll", async () => {
  const { gl, extension, fence } = context();
  const done = retireContext(gl, extension);
  expect(gl.flush).toHaveBeenCalledTimes(1);
  expect(extension.loseContext).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(32);
  expect(gl.clientWaitSync).toHaveBeenCalledWith(fence, 0, 0);
  expect(extension.loseContext).not.toHaveBeenCalled();
  gl.clientWaitSync.mockReturnValue(0x911c);
  await vi.advanceTimersByTimeAsync(16);
  await done;
  expect(gl.deleteSync).toHaveBeenCalledExactlyOnceWith(fence);
  expect(extension.loseContext).toHaveBeenCalledTimes(1);
  expect(vi.getTimerCount()).toBe(0);
});
it("releases on a failed wait, a missing fence or a bounded timeout", async () => {
  for (const mode of ["failed", "unavailable", "timeout"]) {
    const { gl, extension } = context();
    if (mode === "failed") gl.clientWaitSync.mockReturnValue(0x911d);
    if (mode === "unavailable") gl.fenceSync.mockReturnValue(null);
    const done = retireContext(gl, extension);
    await vi.advanceTimersByTimeAsync(10020);
    await done;
    expect(gl.deleteSync).toHaveBeenCalledTimes(mode === "unavailable" ? 0 : 1);
    expect(extension.loseContext).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  }
});
it("does not touch an externally lost context again", async () => {
  const { gl, extension } = context();
  const done = retireContext(gl, extension);
  gl.isContextLost.mockReturnValue(true);
  await vi.advanceTimersByTimeAsync(16);
  await done;
  expect(gl.clientWaitSync).not.toHaveBeenCalled();
  expect(gl.deleteSync).not.toHaveBeenCalled();
  expect(extension.loseContext).not.toHaveBeenCalled();
  expect(vi.getTimerCount()).toBe(0);
});
