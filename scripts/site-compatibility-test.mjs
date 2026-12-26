import assert from "node:assert/strict";

export async function testCompatibility(browser, site) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(8000);
  try {
    const url = `${site}guides/compatibility.html`;
    const status = page.locator(".sdk-status");
    const code = page.locator("[data-sdk-command]");
    const state = async (expected) =>
      assert.equal(await status.getAttribute("data-state"), expected);
    await page.goto(`${url}?package=web&version=npm:0.3.0`);
    await status.waitFor();
    await state("ok");
    assert.match(await code.textContent(), /@simpludify\/web@0\.3\.0/);
    await page.selectOption("#sdk-other-package", "core");
    assert.equal(await page.inputValue("#sdk-other-version"), "npm:0.3.0");
    await page.selectOption("#sdk-other-version", "npm:0.2.1");
    await state("conflict");
    assert(await code.isHidden());
    await page.reload();
    await state("conflict");
    await page.locator("[data-language-link]").click();
    await page.waitForURL("**/en/compatibility.html?*");
    await state("conflict");
    assert.match(
      await status.textContent(),
      /Version conflict.*core@0\.3\.0.*core@0\.2\.1/,
    );
    await page.selectOption("#sdk-base-package", "animation");
    const sourceVersion = await page
      .locator('#sdk-base-version option[value^="source:"]')
      .getAttribute("value");
    await page.selectOption("#sdk-base-version", sourceVersion);
    await state("mixed");
    assert(await code.isHidden());
    await page.selectOption("#sdk-other-package", "gameplay");
    await state("ok");
    assert.match(await code.textContent(), /--packages animation,gameplay/);
    await page.locator(".sdk-details summary").click();
    assert.equal(await page.locator(".sdk-details li").count(), 5);
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    );
    await page.goto(`${url}?package=unknown&version=npm:9.9.9`);
    await state("missing");
    assert(await code.isHidden());
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}
