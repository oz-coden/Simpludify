// Exact SDK requirements form a graph. One name must resolve to one instance
// across all roots (otherwise class and component identities can diverge).
export function resolveSdk(records, roots) {
  if (new Set(roots.map((root) => root.channel)).size > 1)
    return { error: { kind: "mixed" }, items: [] };
  const resolved = new Map();
  const active = new Set();
  function visit({ name, version, channel }, parent) {
    const source = { name, version, channel, parent };
    if (active.has(name)) return { kind: "cycle", source };
    const seen = resolved.get(name);
    if (seen) {
      if (seen.record.version !== version)
        return { kind: "conflict", source, previous: seen };
      if (seen.record.channel !== channel)
        return { kind: "mixed", source, previous: seen };
      return;
    }
    const record = records.find(
      (r) => r.name === name && r.channel === channel && r.version === version,
    );
    if (!record) return { kind: "missing", source };
    resolved.set(name, { record, parent });
    active.add(name);
    for (const [dependency, required] of Object.entries(record.requires)) {
      const error = visit(
        { name: dependency, version: required, channel },
        record,
      );
      if (error) return error;
    }
    active.delete(name);
  }
  for (const root of roots) {
    const error = visit(root);
    if (error) return { error, items: [] };
  }
  return { items: [...resolved.values()] };
}
