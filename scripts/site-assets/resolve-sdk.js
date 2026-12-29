// SDK contracts use stable exact or caret requirements only.
const stable = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/;
const compare = new Intl.Collator("en", { numeric: true }).compare;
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
  // Only a choice on a failed requirement's path can repair that failure.
  // For a conflict both paths matter, including the earlier selected version.
  function failure(error, ancestors) {
    const involved = new Set(ancestors);
    let earlier = error.previous;
    while (earlier) {
      involved.add(earlier.record.name);
      earlier = earlier.parent && resolved.get(earlier.parent.name);
    }
    return { error, involved };
  }
  function visit(requests) {
    if (!requests.length) return;
    const [{ name, version, channel, parent, ancestors = [] }, ...rest] =
      requests;
    const source = { name, version, channel, parent };
    if (ancestors.includes(name))
      return failure({ kind: "cycle", source }, ancestors);
    const previous = resolved.get(name);
    if (previous)
      return matchesRequirement(previous.record.version, version)
        ? visit(rest)
        : failure({ kind: "conflict", source, previous }, ancestors);
    const choices = records
      .filter(
        (r) =>
          r.name === name &&
          r.channel === channel &&
          matchesRequirement(r.version, version),
      )
      .sort((a, b) => compare(b.version, a.version));
    if (!choices.length) return failure({ kind: "missing", source }, ancestors);
    let first;
    const involved = new Set(ancestors);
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
      const issue = visit([...children, ...rest]);
      if (!issue) return;
      resolved.delete(name);
      if (!issue.involved.has(name)) return issue;
      first ??= issue.error;
      for (const dep of issue.involved) if (dep !== name) involved.add(dep);
    }
    return { error: first, involved };
  }
  const issue = visit(roots);
  return issue
    ? { error: issue.error, items: [] }
    : { items: [...resolved.values()] };
}
