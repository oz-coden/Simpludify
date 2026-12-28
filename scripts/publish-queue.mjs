import { publishedArchive } from "./published-archive.mjs";

const maxInFlight = 4;
const pause = (ms) => new Promise((done) => setTimeout(done, ms));

// sdk-version checks that the release set is dependency-first and that each
// manifest pins exactly the dependencies in sdk-packages.
export async function runPublication(
  items,
  { publish, lookup = publishedArchive },
) {
  // Check every version before the first irreversible operation. A registry
  // conflict or a missing prerequisite must also fail a dry run.
  const seen = new Set();
  for (const item of items) {
    if (seen.has(item.name) || !item.dependencies.every((dep) => seen.has(dep)))
      throw new Error(`Invalid SDK publication order at ${item.name}`);
    seen.add(item.name);
    item.status = (await lookup(item))
      ? "already-published-identical"
      : "not-published";
  }
  if (!publish) return;

  const pending = [...items];
  const verified = new Set();
  const running = new Set();
  const failures = [];

  async function submit(item) {
    try {
      // Recheck immediately before publication, including after a long wait.
      if (await lookup(item)) {
        item.status = "already-published-identical";
      } else {
        if (item.status === "already-published-identical")
          throw new Error(
            `Previously published version disappeared for ${item.name}`,
          );
        if (failures.length) return;
        item.status = "publishing";
        await publish(item);
        item.status = "publish-command-succeeded";
        // npm may scan the package for several minutes after accepting it.
        const deadline = Date.now() + 6 * 60_000;
        while (!(await lookup(item))) {
          if (Date.now() >= deadline)
            throw new Error(
              `Publication not visible for ${item.name}; inspect registry before retry`,
            );
          await pause(5000);
        }
        item.status = "published-verified";
      }
      verified.add(item.name);
    } catch (error) {
      if (item.status === "publishing") item.status = "publish-command-failed";
      item.error = String(error);
      failures.push(error);
    }
  }

  // A free slot can immediately take any ready package, even if a slower
  // sibling is still polling. Drain started commands before writing the report.
  while (pending.length || running.size) {
    while (!failures.length && running.size < maxInFlight) {
      const index = pending.findIndex((item) =>
        item.dependencies.every((dep) => verified.has(dep)),
      );
      if (index < 0) break;
      const [item] = pending.splice(index, 1);
      const task = submit(item).finally(() => running.delete(task));
      running.add(task);
    }
    if (!running.size) break;
    await Promise.race(running);
  }
  if (failures.length) throw failures[0];
  if (pending.length) throw new Error("Unresolved SDK dependencies");
}
