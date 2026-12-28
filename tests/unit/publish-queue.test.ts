import { afterEach, expect, it, vi } from "vitest";
// @ts-expect-error Build tools are native ESM.
import { runPublication } from "../../scripts/publish-queue.mjs";

function item(name: string, ...dependencies: string[]) {
  return { name, dependencies, status: "pending" };
}
type Item = ReturnType<typeof item>;
const delay = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
afterEach(() => {
  vi.useRealTimers();
});

it("checks the full release before writing and rejects unknown or cyclic dependencies", async () => {
  const publish = vi.fn();
  const lookup = async ({ name }: Item) => {
    if (name === "conflict") throw new Error("archive differs");
    return false;
  };
  await expect(
    runPublication([item("a"), item("conflict")], { lookup, publish }),
  ).rejects.toThrow("archive differs");
  for (const invalid of [
    [item("a", "missing")],
    [item("a", "b"), item("b", "a")],
    [item("a"), item("a")],
  ])
    await expect(runPublication(invalid, { lookup, publish })).rejects.toThrow(
      "publication order",
    );
  expect(publish).not.toHaveBeenCalled();
});

it("keeps the dry run read-only and skips a matching archive that appears after preflight", async () => {
  const items = [item("a"), item("b", "a")];
  const lookup = vi
    .fn()
    .mockResolvedValueOnce(true)
    .mockResolvedValueOnce(false);
  await runPublication(items, { lookup });
  expect(items.map((x) => x.status)).toEqual([
    "already-published-identical",
    "not-published",
  ]);
  const publish = vi.fn();
  await runPublication(items, {
    publish,
    lookup: vi
      .fn()
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false)
      .mockResolvedValue(true),
  });
  expect(publish).not.toHaveBeenCalled();
  expect(items.every((x) => x.status === "already-published-identical")).toBe(
    true,
  );
});

it("fills four slots, gates fan-in on registry visibility and avoids a batch barrier", async () => {
  vi.useFakeTimers();
  const visible = new Set<string>();
  const starts: string[] = [];
  const items = [
    item("a"),
    item("b"),
    item("slow"),
    item("d"),
    item("join", "a", "b"),
    item("extra"),
  ];
  const done = runPublication(items, {
    lookup: ({ name }: Item) => visible.has(name),
    publish: async ({ name }: Item) => {
      starts.push(name);
      await delay(name === "slow" ? 10000 : 5);
      if (name === "b") setTimeout(() => visible.add(name), 100);
      else visible.add(name);
    },
  });
  await vi.advanceTimersByTimeAsync(0);
  expect(starts).toEqual(["a", "b", "slow", "d"]);
  await vi.advanceTimersByTimeAsync(1000);
  expect(starts).toEqual(["a", "b", "slow", "d", "extra"]);
  await vi.advanceTimersByTimeAsync(4100);
  expect(starts.at(-1)).toBe("join");
  expect(visible.has("slow")).toBe(false);
  await vi.runAllTimersAsync();
  await done;
  expect(items.every((x) => x.status === "published-verified")).toBe(true);
});

it("stops queued and rechecking uploads on failure, drains active commands and resumes by digest", async () => {
  vi.useFakeTimers();
  const visible = new Set<string>();
  const starts: string[] = [];
  const items = [
    item("bad"),
    item("slow"),
    item("rechecking"),
    item("other"),
    item("queued"),
    item("child", "bad"),
  ];
  const lookup = async ({ name, status }: Item) => {
    if (name === "rechecking" && status === "not-published") await delay(10);
    return visible.has(name);
  };
  const publish = async ({ name }: Item) => {
    starts.push(name);
    if (name === "bad") throw new Error("npm failed");
    await delay(30);
    visible.add(name);
  };
  const failed = expect(
    runPublication(items, { lookup, publish }),
  ).rejects.toThrow("npm failed");
  await vi.runAllTimersAsync();
  await failed;
  expect(starts).toEqual(["bad", "slow", "other"]);
  expect(items[0]).toMatchObject({
    status: "publish-command-failed",
    error: expect.stringContaining("npm failed"),
  });
  expect(items[1]?.status).toBe("published-verified");
  starts.length = 0;
  await runPublication(
    items.map((x) => item(x.name, ...x.dependencies)),
    {
      lookup: ({ name }: Item) => visible.has(name),
      publish: ({ name }: Item) => {
        starts.push(name);
        visible.add(name);
      },
    },
  );
  expect(starts).toEqual(["bad", "rechecking", "queued", "child"]);
});

it("never releases dependents on a verification error or visibility timeout", async () => {
  vi.useFakeTimers();
  for (const mismatch of [true, false]) {
    const items = [item("a"), item("b", "a")];
    const publish = vi.fn();
    const lookup = ({ status }: Item) => {
      if (mismatch && status === "publish-command-succeeded")
        throw new Error("archive differs");
      return false;
    };
    const failed = expect(
      runPublication(items, { lookup, publish }),
    ).rejects.toThrow(mismatch ? "archive differs" : "not visible");
    await vi.runAllTimersAsync();
    await failed;
    expect(publish).toHaveBeenCalledTimes(1);
    expect(items[0]?.status).toBe("publish-command-succeeded");
  }
});

it("does not republish a version that disappears between checks", async () => {
  const publish = vi.fn();
  const lookup = vi
    .fn()
    .mockResolvedValueOnce(true)
    .mockResolvedValueOnce(false);
  await expect(
    runPublication([item("a")], { lookup, publish }),
  ).rejects.toThrow("disappeared");
  expect(publish).not.toHaveBeenCalled();
});
