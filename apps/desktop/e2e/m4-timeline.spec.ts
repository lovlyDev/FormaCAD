import { test, expect } from "@playwright/test";
import { openSidebar } from "./m4Sidebar";
for (const [locale, theme] of [
  ["ru", "dark"],
  ["en", "light"],
])
  test("M4 timeline " + locale + " " + theme, async ({ page }) => {
    const panel = await openSidebar(page, locale, theme);
    const ru = locale === "ru";
    await panel
      .page()
      .getByRole("button", { name: ru ? /История/ : /History/ })
      .first()
      .click();
    const timeline = page.locator(".revision-list").getByRole("slider");
    await expect(timeline).toHaveValue("2");
    await page
      .getByRole("button", {
        name: ru ? /Родительская ревизия/ : /Parent revision/,
      })
      .click();
    await expect(timeline).toHaveValue("1");
    await expect(page.locator(".revision-item.current")).toHaveAttribute(
      "id",
      "revision-r2",
    );
    await timeline.press("End");
    await expect(timeline).toHaveValue("2");
  });
