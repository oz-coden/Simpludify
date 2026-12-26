import assert from "node:assert/strict";

// A version can become visible between preflight and the individual publish.
// Every positive lookup must identify the archive approved for this run.
export async function publishedArchive(entry, lookup = fetch) {
  const { name, version, integrity } = entry;
  const url = `https://registry.npmjs.org/${encodeURIComponent(name)}/${version}`;
  const response = await lookup(url, { signal: AbortSignal.timeout(15000) });
  if (response.status === 404) return false;
  if (!response.ok)
    throw new Error(`Registry request failed: ${response.status} ${name}`);
  const metadata = await response.json();
  assert.equal(metadata.name, name);
  assert.equal(metadata.version, version);
  assert.equal(
    metadata.dist.integrity,
    integrity,
    `Published archive differs for ${name}@${version}`,
  );
  return true;
}
