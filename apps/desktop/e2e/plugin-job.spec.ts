import {test,expect} from "@playwright/test";
for(const locale of ["ru","en"] as const){
  test("background progress and cancellation "+locale, async ({page})=>{
    await page.goto("/");
    await page.locator("h1").first().waitFor();
    await page.evaluate(async lang=>{
      const path="/e2e/pluginJobHarness.tsx";
      (await import(path)).mount(lang);
    },locale);
    await page.locator("#job-start").click();
    for(const theme of ["light","dark"]){
      await page.evaluate(t=>{document.documentElement.dataset.theme=t;},theme);
      await expect(page.locator(".plugin-job")).toContainText(locale==="ru"?"шаг 3":"step 3");
    }
    await page.locator(".plugin-job button").click();
    await expect(page.locator("#job-start")).toBeVisible();
  });
}
