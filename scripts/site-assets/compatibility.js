import "./compatibility.css";
import { resolveSdk } from "./resolve-sdk.js";

const { records } = JSON.parse(document.getElementById("sdk-data").textContent);
const english = document.documentElement.lang === "en";
const t = (ja, en) => (english ? en : ja);
const panel = document.querySelector(".sdk-check");
const status = panel.querySelector(".sdk-status");
const command = panel.querySelector("[data-sdk-command]");
const details = panel.querySelector("details");
const language = document.querySelector("[data-language-link]");
const names = [...new Set(records.map((r) => r.name))].sort();
const key = (r) => `${r.channel}:${r.version}`;
const id = (r) => `${r.name}@${r.version}`;
const query = new URLSearchParams(location.search);

function picker(prefix, optional) {
  const name = document.getElementById(`${prefix}-package`);
  const version = document.getElementById(`${prefix}-version`);
  if (optional) name.add(new Option(t("指定なし", "None"), ""));
  for (const n of names) name.add(new Option(n, n));
  const nameKey = optional ? "with" : "package";
  const versionKey = optional ? "at" : "version";
  function choose(value, requested) {
    name.value = value;
    const choices = records.filter((r) => r.name === value);
    version.disabled = !choices.length;
    version.replaceChildren(
      ...choices.map(
        (r) =>
          new Option(
            (r.channel === "npm" ? "npm" : t("ソース", "Source")) +
              " · " +
              r.version,
            key(r),
          ),
      ),
    );
    if (requested) version.value = requested;
    if (!value) version.add(new Option("—", ""));
  }
  const selected = () =>
    records.find((r) => r.name === name.value && key(r) === version.value);
  name.addEventListener("change", () => {
    const desired = optional ? primary.selected() : undefined;
    const required =
      desired &&
      resolveSdk(records, [desired]).items.find(
        (item) => item.record.name === name.value,
      );
    const suggested =
      required?.record ??
      records.find(
        (r) => r.name === name.value && r.channel === desired?.channel,
      );
    choose(name.value, suggested ? key(suggested) : undefined);
    update();
  });
  version.addEventListener("change", update);
  const initial = query.get(nameKey) ?? (optional ? "" : "web");
  const wanted = query.get(versionKey);
  choose(initial, wanted);
  const invalid =
    (initial && !selected()) || (!initial && (!optional || wanted));
  return { selected, invalid, choose, nameKey, versionKey };
}

const primary = picker("sdk-base", false);
const other = picker("sdk-other", true);

function message(error) {
  if (error.kind === "mixed")
    return t(
      "npm 版とソース版の混在は検証対象外です。入手元をそろえてください。",
      "Mixing source and npm builds is unverified. Select one source.",
    );
  if (error.kind !== "conflict")
    return t(
      "この組み合わせの依存情報がありません。",
      "No dependency data for this combination.",
    );
  const { previous, source } = error;
  const requirement = (pkg, parent) =>
    parent ? `${id(parent)} → ${id(pkg)}` : id(pkg);
  const one = requirement(previous.record, previous.parent);
  const two = requirement(source, source.parent);
  return t(
    `依存バージョンが衝突します。 ${one} ／ ${two}`,
    `Version conflict. ${one} vs ${two}`,
  );
}

function update() {
  const roots = [primary.selected(), other.selected()].filter(Boolean);
  const url = new URL(location.href);
  const originalQuery = url.search;
  for (const p of [primary, other]) {
    const r = p.selected();
    if (r) {
      url.searchParams.set(p.nameKey, r.name);
      url.searchParams.set(p.versionKey, key(r));
    } else {
      url.searchParams.delete(p.nameKey);
      url.searchParams.delete(p.versionKey);
    }
  }
  if (originalQuery !== url.search)
    history.replaceState(history.state, "", url);
  const alternate = new URL(language.href);
  alternate.search = url.search;
  language.href = alternate.href;
  const result = resolveSdk(records, roots);
  const issue = result.error;
  const items = result.items;
  const deprecated = items.find(({ record }) => record.deprecated);
  status.dataset.state = issue?.kind ?? (deprecated ? "deprecated" : "ok");
  command.hidden = details.hidden = Boolean(issue);
  if (issue) {
    status.textContent = message(issue);
    return;
  }
  const onNpm = roots[0].channel === "npm";
  const list = [...new Set(roots)];
  status.textContent = deprecated
    ? t(
        `${id(deprecated.record)} は非推奨です。`,
        `${id(deprecated.record)} is deprecated.`,
      )
    : t(
        `依存条件が一致します。SDK は合計 ${items.length} パッケージです。`,
        `Dependencies agree across ${items.length} SDK package(s).`,
      );
  command.hidden = Boolean(deprecated);
  command.querySelector("code").textContent = onNpm
    ? "npm install --save-exact " +
      list.map((r) => `@simpludify/${id(r)}`).join(" ")
    : list.length === 1 && list[0].name === "web"
      ? "npm run create -- ../my-game"
      : "npm run create -- ../my-project --packages " +
        list.map((r) => r.name).join(",");
  details.querySelector("summary").textContent = t(
    "必要なバージョンと依存元",
    "Required versions and requesters",
  );
  const ul = details.querySelector("ul");
  ul.replaceChildren();
  for (const { record, parent } of items) {
    const li = document.createElement("li");
    const title = document.createElement("code");
    title.textContent = id(record);
    const deps = Object.entries(record.external).map(([n, v]) => `${n}@${v}`);
    li.append(
      title,
      " · ",
      [
        parent
          ? t(`${parent.name} から`, `via ${parent.name}`)
          : t("選択", "selected"),
        ...(record.node && !parent ? [`Node.js ${record.node}`] : []),
        ...deps,
      ].join(" · "),
    );
    ul.append(li);
  }
}
panel.hidden = false;
if (primary.invalid || other.invalid) {
  primary.choose("web");
  other.choose("");
  status.dataset.state = "missing";
  status.textContent = t(
    "リンク先の版が見つかりません。パッケージを選び直してください。",
    "Version unavailable. Select a package again.",
  );
  details.hidden = true;
} else update();
