import assert from "node:assert/strict";
import { test } from "node:test";
import { openDraft, savedShares } from "../browser/drafts.js";

const example = { id: "getting-started-1", code: "initial" };
const base = "/Simpludify/";
function install(t, name) {
  const entries = new Map();
  const previous = Object.getOwnPropertyDescriptor(globalThis, name);
  const storage = {
    get length() {
      return entries.size;
    },
    key(i) {
      return [...entries.keys()][i] ?? null;
    },
    getItem(key) {
      return entries.get(key) ?? null;
    },
    setItem(key, value) {
      entries.set(key, value);
    },
    removeItem(key) {
      entries.delete(key);
    },
  };
  Object.defineProperty(globalThis, name, {
    configurable: true,
    value: storage,
  });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, name, previous);
    else Reflect.deleteProperty(globalThis, name);
  });
  return storage;
}

test("a shared link preserves existing drafts and resets to its own source", (t) => {
  const local = install(t, "localStorage");
  install(t, "sessionStorage");
  local.setItem("simpludify:/Simpludify/:getting-started-1", "existing");
  const open = (hash = "") => openDraft(base, example, hash);
  assert.equal(open().code, "existing");
  const first = open("#code=a%20b");
  assert.equal(first.code, "a b");
  assert(first.save(""));
  assert(open("#code=c").save("initial"));
  assert.equal(open("#code=a%20b").code, "");
  assert.equal(open("#code=c").edited, true);
  assert.equal(savedShares("/").length, 0);
  assert(first.save(first.original));
  assert.deepEqual(savedShares(base), [{ id: example.id, hash: "#code=c" }]);
  assert.equal(open("#code=a%20b").code, "a b");
  assert.equal(open().code, "existing");
  assert.equal(open("#code=%").invalid, true);
  assert.equal(open(`#code=${"x".repeat(65536)}`).invalid, true);
});

test("failed writes and stale editors cannot replace a saved draft", (t) => {
  const local = install(t, "localStorage");
  const one = openDraft(base, example),
    two = openDraft(base, example);
  assert(one.save("first"));
  assert.equal(two.save("second"), false);
  assert.equal(local.getItem(one.key), "first");
  local.setItem = () => {
    throw new Error("storage full");
  };
  assert.equal(one.save("edited"), false);
  assert.equal(one.code, "first");
  assert(one.save(example.code));
  assert.equal(local.length, 0);
});
