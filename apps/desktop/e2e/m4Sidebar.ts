import { expect, type Page } from "@playwright/test";
export async function openSidebar(page: Page, locale: string, theme: string) {
  await page.addInitScript(
    ({ locale, theme }) => {
      const now = new Date().toISOString();
      const parameters = {
        kind: "box",
        width: 60,
        depth: 40,
        height: 20,
        thickness: 2,
        holeDiameter: 0,
        holes: 0,
      };
      localStorage.setItem(
        "forma.projects.v1",
        JSON.stringify([
          {
            schemaVersion: 1,
            id: "m4test",
            name: "M4",
            units: "mm",
            agent: "codex",
            pinned: false,
            createdAt: now,
            updatedAt: now,
            currentRevision: "r2",
            messages: [],
            files: [],
            exports: [],
            revisions: ["r1", "r2"].map((id, i) => ({
              id,
              parent: i ? "r1" : null,
              createdAt: now,
              prompt: id,
              parameters,
            })),
          },
        ]),
      );
      localStorage.setItem("forma.locale", locale);
      localStorage.setItem("forma.theme", theme);
    },
    { locale, theme },
  );
  await page.goto("/#/project/m4test");
  const viewport = page.locator('[data-editor="viewport3d"]');
  await expect(viewport.locator("canvas")).toBeVisible();
  await viewport.focus();
  await page.keyboard.press("KeyN");
  const panel = viewport.locator(".viewport-sidebar");
  await expect(panel).toBeVisible();
  return panel;
}
