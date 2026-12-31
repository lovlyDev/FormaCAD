import { expect,test } from "@playwright/test";
test("theme refreshes plugin segments and toggle removes them", async ({page}) => {
  await page.goto("/");
  await page.locator("h1").first().waitFor();
  await page.evaluate(async () => {
    const path = "/e2e/pluginOverlayHarness.tsx";
    (await import(path)).mount();
  });
  await page.locator("#toggle").click();
  await expect(page.locator("body")).toHaveAttribute("data-overlay","1");
  await page.locator("#theme").click();
  await expect(page.locator("body")).toHaveAttribute("data-overlay","2");
  await page.locator("#toggle").click();
  await expect(page.locator("body")).toHaveAttribute("data-overlay","none");
});
