import { expect, test } from "@playwright/test";
for (const locale of ["ru","en"] as const) {
  test("plugin tool previews before confirmation " + locale, async ({page}) => {
    await page.goto("/");
    await page.locator("h1").first().waitFor();
    await page.evaluate(async lang => {
      const path = "/e2e/pluginToolHarness.tsx";
      (await import(path)).mount(lang);
    }, locale);
    await expect(page.getByText("begin", {exact:true})).toBeVisible();
    await page.getByText("Fixed",{exact:true}).click();
    await expect(page.getByText("update", {exact:true})).toBeVisible();
    const apply = page.getByRole("button", {name: locale === "ru" ? "Применить инструмент" : "Apply tool"});
    for (const theme of ["dark","light"]) {
      await page.evaluate(t => {document.documentElement.dataset.theme = t;},theme);
      await expect(apply).toBeEnabled();
    }
    await apply.click();
    await expect(page.locator("[data-confirmed]")).toHaveAttribute("data-confirmed","true");
  });
}
