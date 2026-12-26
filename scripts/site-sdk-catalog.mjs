// Server-rendered overview stays readable without JavaScript. The picker reads
// the very same release data as the downloadable file.
export function renderCatalog(data, english, base, escapeHtml) {
  const label = (ja, en) => (english ? en : ja);
  const row = (id, caption) =>
    `<div class="sdk-pick"><label>${caption}<select id="${id}-package"></select></label><label>${label("バージョン", "Version")}<select id="${id}-version"></select></label></div>`;
  const table = data.records
    .filter((r) => r.channel === "source")
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((r) => {
      const published = data.records.filter(
        (p) => p.channel === "npm" && p.name === r.name,
      );
      const latest = published[0]?.version;
      return `<tr><th scope="row"><a href="?package=${escapeHtml(r.name)}&amp;version=${latest ? "npm" : "source"}:${escapeHtml(latest ?? r.version)}">${escapeHtml(r.name)}</a></th><td>${latest ? escapeHtml(latest) : "—"}</td><td>${escapeHtml(r.version)}</td><td>${escapeHtml(Object.keys(r.requires).join(", ") || "—")}</td></tr>`;
    })
    .join("");
  return `<section class="sdk-check" hidden aria-label="${label("組み合わせを確認", "Check a combination")}">
    ${row("sdk-base", label("使いたいパッケージ", "Package"))}
    ${row("sdk-other", label("併用するパッケージ", "Use together with"))}
    <div role="status" aria-live="polite" aria-atomic="true" class="sdk-status"></div>
    <div class="code-block" data-sdk-command hidden><button class="copy-button" type="button" data-copy-code>${label("コピー", "Copy")}</button><pre><code></code></pre></div>
    <details class="sdk-details"><summary></summary><ul></ul></details>
  </section>
  <p class="sdk-stamp">${label("npm 確認日", "Registry checked")} <time datetime="${escapeHtml(data.registryCheckedAt)}">${escapeHtml(data.registryCheckedAt.slice(0, 10))}</time> UTC · <a href="${base}compatibility.json" vite-ignore>compatibility.json</a></p>
  <script id="sdk-data" type="application/json">${JSON.stringify(data).replaceAll("<", "\\u003c")}</script>
  <script type="module" src="../assets/compatibility.js"></script>
  <table class="sdk-overview"><thead><tr><th>${label("名前", "Package")}</th><th>npm</th><th>${label("ソース", "Source")}</th><th>${label("ソースの直接依存", "Source dependencies")}</th></tr></thead><tbody>${table}</tbody></table>`;
}
