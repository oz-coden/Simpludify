// Old API bookmarks point to the index. Keep a normal, focusable link for
// readers without JavaScript, and avoid an extra history entry for others.
function followTopic() {
  // The browser may not have resolved :target when deferred scripts run.
  let id;
  try {
    id = decodeURIComponent(location.hash.slice(1));
  } catch {
    return;
  }
  const link = document.getElementById(id);
  if (link?.matches("a[data-api-target]")) location.replace(link.href);
}
if (document.querySelector("[data-api-target]")) {
  followTopic();
  window.addEventListener("hashchange", followTopic);
}

function enhanceGuides() {
  const en = document.documentElement.lang === "en";
  const search = document.querySelector(".guide-search");
  const input = search.querySelector("input");
  const nav = document.querySelector(".guide-tabs");
  const tabs = [...nav.querySelectorAll("button")];
  const status = document.querySelector(".guide-status");
  const all = status.querySelector("button");
  const count = status.querySelector("span");
  const normalize = (text) =>
    text
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[・()\s]/gu, "");
  const cards = Array.from(
    document.querySelectorAll(".guide-card"),
    (element) => ({
      element,
      button: element.querySelector("button"),
      title: element.querySelector("h2").textContent,
      links: Array.from(element.querySelectorAll("a"), (link) => ({
        link,
        text: normalize(link.dataset.terms),
      })),
      expanded: false,
    }),
  );
  const preview = 3;
  let view = 0;
  const expandable = () =>
    cards.filter(
      (c) =>
        Number(c.element.dataset.view) === view && c.links.length > preview,
    );
  function update() {
    const words = input.value
      .trim()
      .split(/\s+/)
      .map(normalize)
      .filter(Boolean);
    const filtering = words.length > 0;
    let total = 0;
    tabs.forEach((button, i) => {
      button.setAttribute("aria-pressed", String(!filtering && view === i));
    });
    for (const { element, links, expanded, button, title } of cards) {
      const active = filtering || Number(element.dataset.view) === view;
      let matches = 0;
      for (const { link, text } of links) {
        const hit = active && words.every((word) => text.includes(word));
        if (hit) matches++;
        link.hidden = !hit || (!filtering && !expanded && matches > preview);
      }
      total += matches;
      element.hidden = matches === 0;
      button.hidden = filtering || matches <= preview;
      if (!button.hidden) {
        const extra = matches - preview;
        const label = expanded
          ? en
            ? "Show less"
            : "閉じる"
          : en
            ? `Show ${extra} more`
            : `残り${extra}件を表示`;
        button.textContent = label;
        button.setAttribute("aria-expanded", String(expanded));
        button.setAttribute("aria-label", `${title} · ${label}`);
      }
    }
    const current = expandable();
    all.hidden = filtering || current.length === 0;
    all.textContent = current.every((c) => c.expanded)
      ? en
        ? "Collapse all"
        : "すべて閉じる"
      : en
        ? "Expand all"
        : "すべて展開";
    count.textContent =
      total === 0
        ? en
          ? "No matches. Try another keyword."
          : "該当なし。別のキーワードを試してください。"
        : en
          ? `${filtering ? "All topics" : tabs[view].textContent} · ${total} links`
          : `${filtering ? "すべての分類" : tabs[view].textContent} · ${total}件`;
  }
  for (const card of cards)
    card.button.addEventListener("click", () => {
      card.expanded = !card.expanded;
      update();
    });
  all.addEventListener("click", () => {
    const current = expandable();
    const expand = current.some((c) => !c.expanded);
    for (const card of current) card.expanded = expand;
    update();
  });
  tabs.forEach((button, i) => {
    button.addEventListener("click", () => {
      view = i;
      input.value = "";
      update();
    });
  });
  input.addEventListener("input", update);
  for (const button of search.querySelectorAll("button")) {
    button.addEventListener("click", () => {
      input.value = button.textContent;
      input.focus();
      update();
    });
  }
  update();
  search.hidden = nav.hidden = status.hidden = false;
  window.addEventListener("pageshow", update);
}
if (document.querySelector(".guide-search")) enhanceGuides();
