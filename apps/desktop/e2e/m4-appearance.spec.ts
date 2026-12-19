import { test, expect } from "@playwright/test";
import { openSidebar } from "./m4Sidebar";
for (const [locale, theme] of [
  ["ru", "dark"],
  ["en", "light"],
])
  test("M4 PBR " + locale + " " + theme, async ({ page }) => {
    const panel = await openSidebar(page, locale, theme);
    await page.evaluate(async () => {
      (await import("/src/stores/workspace.ts")).useWorkspace
        .getState()
        .setSelected("Block");
    });
    const slider = panel.getByRole("slider", {
      name: locale === "ru" ? /Металличность/ : /Metalness/,
    });
    await slider.press("End");
    await expect(slider).toHaveValue("1");
    await page.evaluate(async () => {
      (await import("/src/lib/theme.ts")).applyTheme(
        document.documentElement.dataset.theme === "dark" ? "light" : "dark",
      );
    });
    await expect(slider).toHaveValue("1");
    await panel
      .getByRole("button", {
        name:
          locale === "ru"
            ? "Вернуть исходный материал"
            : "Restore original material",
      })
      .click();
    await expect(slider).toHaveValue("0");
  });
