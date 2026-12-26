/** Only the final, explicit loss of a WebGL2 context can outlive the host.
 * Poll outside the submitting task. A zero timeout never requests a GPU wait.
 * Bound retries even if a driver never signals or the page is backgrounded. */
type FenceContext = Pick<
  WebGL2RenderingContext,
  | "fenceSync"
  | "clientWaitSync"
  | "deleteSync"
  | "flush"
  | "isContextLost"
  | "SYNC_GPU_COMMANDS_COMPLETE"
  | "TIMEOUT_EXPIRED"
>;

export async function retireContext(
  gl: FenceContext,
  extension: WEBGL_lose_context,
): Promise<void> {
  if (gl.isContextLost()) return;
  let fence: WebGLSync | null = null;
  try {
    fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (fence) {
      gl.flush();
      const deadline = performance.now() + 10_000;
      do {
        await new Promise<void>((resolve) => setTimeout(resolve, 16));
        if (gl.isContextLost()) return;
        if (gl.clientWaitSync(fence, 0, 0) !== gl.TIMEOUT_EXPIRED) break;
      } while (performance.now() < deadline);
    }
  } finally {
    try {
      if (fence && !gl.isContextLost()) gl.deleteSync(fence);
    } finally {
      if (!gl.isContextLost()) extension.loseContext();
    }
  }
}
