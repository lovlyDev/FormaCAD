import { test, expect } from "@playwright/test";
import { openSidebar } from "./m4Sidebar";
for (const [locale, theme] of [
  ["ru", "dark"],
  ["en", "light"],
])
  test("M4 geometry " + locale + " " + theme, async ({ page }) => {
    const panel = await openSidebar(page, locale, theme);
    const ru = locale === "ru";
    await panel
      .getByRole("tab", { name: ru ? "Геометрия" : "Geometry" })
      .click();
    const search = panel.getByRole("searchbox");
    await search.fill("missing");
    await expect(panel.locator("tbody tr")).toHaveCount(0);
    await search.fill("bloc");
    const body = panel.getByRole("button", { name: "Block" });
    await body.click();
    await expect(body).toHaveAttribute("aria-pressed", "true");
    await expect(panel.locator("tbody")).toContainText("60");
  });
