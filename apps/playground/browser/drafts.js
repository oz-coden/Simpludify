// Ordinary examples retain their published keys. Keep edits to each shared
// URL separate and scoped to the current tab, even across language changes.
const sharePrefix = (base) => `simpludify:shared:${base}:`;
export function shareKey(base, id, hash) {
  return `${sharePrefix(base)}${id}${hash}`;
}

export function savedShares(base) {
  const result = [];
  const prefix = sharePrefix(base);
  try {
    for (let i = 0; i < sessionStorage.length; i++) {
      const key = sessionStorage.key(i);
      if (!key?.startsWith(prefix)) continue;
      const split = key.indexOf("#", prefix.length);
      if (split < 0) continue;
      result.push({
        id: key.slice(prefix.length, split),
        hash: key.slice(split),
      });
    }
  } catch {
    // Storage may be blocked. Unsaved edits require confirmation on exit.
  }
  return result;
}

export function openDraft(base, example, hash) {
  const key = hash
    ? shareKey(base, example.id, hash)
    : `simpludify:${base}:${example.id}`;
  const storage = () => (hash ? sessionStorage : localStorage);
  let original = example.code,
    invalid = false,
    saved = null;
  if (hash) {
    try {
      if (!hash.startsWith("#code=") || hash.length > 65536) throw Error();
      original = decodeURIComponent(hash.slice(6));
    } catch {
      invalid = true;
    }
  }
  try {
    saved = storage().getItem(key);
  } catch {
    // Keep the editor usable without persistent storage.
  }
  return {
    hash,
    key,
    original,
    invalid,
    get code() {
      return saved ?? original;
    },
    get edited() {
      return saved !== null;
    },
    save(code) {
      const next = code === original ? null : code;
      if (next === saved) return true;
      try {
        const target = storage();
        // Do not silently replace a newer draft saved in another tab.
        if (target.getItem(key) !== saved) return false;
        if (next === null) target.removeItem(key);
        else target.setItem(key, next);
        saved = next;
        return true;
      } catch {
        return false;
      }
    },
  };
}
