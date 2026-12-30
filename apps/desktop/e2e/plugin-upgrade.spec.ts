import { expect, test } from "@playwright/test";

for (const locale of ["ru", "en"] as const) {
  test("plugin upgrade retains the operation across themes " + locale, async ({page}) => {
    await page.goto("/");
    await page.locator("h1").first().waitFor();
    await page.evaluate(async lang => {
      const path = "/e2e/pluginUpgradeHarness.tsx";
      (await import(path)).mount(lang);
    }, locale);
    const action = page.getByRole("button", {name: locale === "ru" ? /Обновить p123_operation/ : /Upgrade p123_operation/});
    for (const theme of ["light", "dark"]) {
      await page.evaluate(t => {document.documentElement.dataset.theme = t;}, theme);
      await expect(action).toBeVisible();
      await expect(action).toBeEnabled();
      await expect(page.getByText(/foreign/)).toHaveCount(0);
    }
    await action.click();
    await expect(page.locator("[data-result]")).toHaveAttribute("data-result",
      JSON.stringify({operationId: "p123_operation", targetVersion: "1.1.0"}));
  });
}
