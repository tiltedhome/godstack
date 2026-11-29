import { expect, test } from "@playwright/test";
import { fileURLToPath } from "node:url";

// Serve the actual static files through Playwright so these tests work offline.
test.beforeEach(async ({ page }) => {
  await page.route("https://hearing.test/**", async (route) => {
    const name =
      new URL(route.request().url()).pathname.slice(1) || "index.html";
    await route.fulfill({
      path: fileURLToPath(new URL("../v3gpt/" + name, import.meta.url)),
    });
  });
});

test("the title, testimony and working exhibit fit the opening phone view", async ({
  page,
}, info) => {
  for (const width of [320, 390, 430]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("https://hearing.test/");
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator("#testimony")).toBeVisible();
    const rect = await page.locator("canvas").boundingBox();
    expect(rect!.y + rect!.height).toBeLessThan(844);
    if (width === 390 && info.project.name === "phone") {
      await page.screenshot({ path: info.outputPath("opening-390.png") });
    }
    await page.addStyleTag({ content: "html {font-size:200%}" });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await page.getByRole("button", { name: "Inspect", exact: true }).click();
    await expect(page.locator("#finding")).toContainText("Twenty-three");
  }
});

test("each passage has its own link, title, field note and next passage", async ({
  page,
}) => {
  await page.goto("https://hearing.test/#summons/2");
  const seen = new Set<string>();
  for (let i = 0; i < 24; i++) {
    await expect(page.locator("#title")).not.toBeEmpty();
    seen.add(page.url());
    await page.locator("#notes").click();
    await expect(page.getByRole("dialog")).toContainText("Established science");
    await page.locator("#close").click();
    const next = await page.locator("#next").getAttribute("href");
    await page.locator("#next").click();
    await expect(page).toHaveURL("https://hearing.test/" + next);
  }
  expect(seen.size).toBe(24);
  await page.goBack();
  await expect(page).toHaveURL(/#summons\/1$/);
});

test("denied tilt, reduced motion and the 2D objection preserve the evidence", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() =>
    Object.defineProperty(window, "DeviceOrientationEvent", {
      value: { requestPermission: async () => "denied" },
    }),
  );
  await page.goto("https://hearing.test/#body/1");
  await page.locator("#options").click();
  await page.locator("#tilt").click();
  await expect(page.locator("#sensor")).toContainText("Tilt unavailable");
  await page.locator("#flat").click();
  await page.locator("#close").click();
  const diagram = page.locator("#diagram svg");
  const before = await diagram.innerHTML();
  await page.locator("#rotate").click();
  expect(await diagram.innerHTML()).not.toBe(before);
  await expect(page.locator("#finding")).toContainText("second face");
  await page.locator("#zoom").click();
  await expect(page.locator("#scale")).toHaveText("× 1.35");
});

test("scripture and instrument share one document and respect reduced motion", async ({page}) => {
  await page.goto("https://hearing.test/#summons/2");
  const canvas = await page.locator("canvas").elementHandle();
  await page.locator("#next").click();
  await expect(page.locator(".scripture")).toHaveText("Count each maker once.");
  expect(await canvas!.evaluate(el => el === document.querySelector("canvas"))).toBe(true);
  const frame = () => canvas!.evaluate(el => (el as HTMLCanvasElement).toDataURL());
  const opening = await frame();
  await expect.poll(frame).not.toBe(opening);
  await page.emulateMedia({reducedMotion:"reduce"});
  await expect(page.locator(".scripture")).toHaveCSS("animation-name", "none");
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  const still = await frame();
  await page.waitForTimeout(150);
  expect(await frame()).toBe(still);
});
