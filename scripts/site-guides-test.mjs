import assert from "node:assert/strict";

export async function testGuides(page, site) {
  for (const prefix of ["", "en/"]) {
    await page.goto(`${site}${prefix}index.html`);
    const cards = page.locator(".guide-card:visible");
    const search = page.getByRole("searchbox");
    await search.waitFor();
    assert.equal(await cards.count(), 6);
    assert(
      await cards
        .locator(".guide-badge:visible")
        .evaluateAll((badges) =>
          badges.every(
            (badge) =>
              badge.clientHeight <
              2 * Number.parseFloat(getComputedStyle(badge).lineHeight),
          ),
        ),
      "A guide badge wrapped",
    );
    const first = cards.first();
    assert.equal(await first.locator("a:visible").count(), 3);
    await first.locator("button").click();
    assert((await first.locator("a:visible").count()) > 3);
    await page.locator(".guide-status button").click();
    assert.equal(await cards.locator("a[hidden]").count(), 0);
    await page.locator(".guide-status button").click();
    await page.locator(".guide-tabs button").nth(2).click();
    assert(
      await page.locator('a[data-terms][href$="limitations.html"]').isVisible(),
    );
    await page.locator(".guide-search button").nth(2).click();
    assert(
      (await page
        .locator('a[data-terms][href*="api/grid.html#"]:visible')
        .count()) > 0,
    );
    await search.fill("no_such_task");
    assert.equal(await cards.count(), 0);
    await search.fill("ＶＯＩＣＥ.seek");
    const wave = page.locator("a[data-terms]:visible");
    assert.equal(await wave.count(), 1);
    await wave.click();
    await page.waitForURL(
      (url) => url.pathname.endsWith(`/${prefix}api/audio.html`) && !!url.hash,
    );
    assert.equal(await page.locator("h2:target").count(), 1);
    const destination = page.url();
    await page.goto(`${site}${prefix}api.html${new URL(destination).hash}`);
    await page.waitForURL(destination);
    await page.goto(`${site}${prefix}api.html#example-grid-view`);
    await page.waitForURL(`**/${prefix}api/grid.html#example-grid-view`);
    const id = `${prefix}api-grid-view`;
    const link = await page
      .locator("#example-grid-view [data-play-example]")
      .getAttribute("href");
    assert.equal(new URL(link, site).searchParams.get("example"), id);
  }
}
