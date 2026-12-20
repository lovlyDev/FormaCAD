import { test, expect } from "@playwright/test";
import { openSidebar } from "./m4Sidebar";
for (const [locale, theme] of [
  ["ru", "dark"],
  ["en", "light"],
])
  test("M4 smart " + locale + " " + theme, async ({ page }) => {
    const panel = await openSidebar(page, locale, theme);
    const ru = locale === "ru";
    await panel
      .getByRole("tab", { name: ru ? "Геометрия" : "Geometry" })
      .click();
    await panel.getByRole("button", { name: "Block" }).click();
    await panel.locator("summary").click();
    await expect(panel.getByRole("status")).toContainText("Block");
    await panel.getByRole("checkbox").check();
    await expect(panel.getByRole("status")).not.toContainText("Block");
    await expect(panel.getByRole("button", { name: "Block" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });
