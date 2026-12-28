// SDK contracts use stable exact or caret requirements only.
const stable = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/;
const compare = (a, b) => a.localeCompare(b, "en", { numeric: true });
export function matchesRequirement(version, spec) {
  if (!stable.test(version) || typeof spec !== "string") return false;
  if (!spec.startsWith("^")) return version === spec;
  const min = spec.slice(1);
  if (!stable.test(min) || compare(version, min) < 0) return false;
  const parts = min.split(".");
  const count = parts[0] !== "0" ? 1 : parts[1] !== "0" ? 2 : 3;
  return (
    version.split(".").slice(0, count).join(".") ===
    parts.slice(0, count).join(".")
  );
}

// Resolve one instance per name. Retry older candidates if a later root
// requires an earlier release. Keep the first failed path for diagnostics.
export function resolveSdk(records, roots) {
  if (new Set(roots.map((root) => root.channel)).size > 1)
    return { error: { kind: "mixed" }, items: [] };
  const resolved = new Map();
  function visit(requests) {
    if (!requests.length) return;
    const [{ name, version, channel, parent, ancestors = [] }, ...rest] =
      requests;
    const source = { name, version, channel, parent };
    if (ancestors.includes(name)) return { kind: "cycle", source };
    const previous = resolved.get(name);
    if (previous)
      return matchesRequirement(previous.record.version, version)
        ? visit(rest)
        : { kind: "conflict", source, previous };
    const choices = records
      .filter(
        (r) =>
          r.name === name &&
          r.channel === channel &&
          matchesRequirement(r.version, version),
      )
      .sort((a, b) => compare(b.version, a.version));
    let first;
    for (const record of choices) {
      resolved.set(name, { record, parent });
      const children = Object.entries(record.requires).map(
        ([name, version]) => ({
          name,
          version,
          channel,
          parent: record,
          ancestors: [...ancestors, record.name],
        }),
      );
      const error = visit([...children, ...rest]);
      if (!error) return;
      first ??= error;
      resolved.delete(name);
    }
    return first ?? { kind: "missing", source };
  }
  const error = visit(roots);
  return error ? { error, items: [] } : { items: [...resolved.values()] };
}
