import { test, expect } from "@playwright/test";
import { openSidebar } from "./m4Sidebar";
for (const [locale, theme] of [
  ["ru", "dark"],
  ["en", "light"],
])
  test("M4 views " + locale + " " + theme, async ({ page }) => {
    const panel = await openSidebar(page, locale, theme);
    const ru = locale === "ru";
    await panel
      .getByRole("tab", { name: ru ? "Вид" : "View", exact: true })
      .click();
    const input = panel.getByRole("textbox");
    await input.fill("A1");
    const save = panel.getByRole("button", {
      name: ru ? "Сохранить камеру" : "Save camera",
    });
    await save.click();
    await input.fill("A1");
    await expect(save).toBeDisabled();
    const camera = () =>
      page.evaluate(() =>
        localStorage.getItem("forma.ui.project.m4test.view.main.camera"),
      );
    const before = await camera();
    await page.locator('[data-editor="viewport3d"] canvas').hover();
    await page.mouse.wheel(0, 200);
    await expect.poll(camera).not.toEqual(before);
    await panel.getByRole("button", { name: "A1" }).click();
    await expect.poll(camera).toEqual(before);
    await panel
      .getByRole("button", { name: ru ? "Удалить вид" : "Remove view" })
      .click();
    await expect(save).toBeEnabled();
  });
