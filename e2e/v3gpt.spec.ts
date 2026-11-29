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
    await expect(page.locator("#fieldNotes")).toContainText(
      "Established science",
    );
    await page.locator("#resume").click();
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

test("scripture and instrument share one document and respect reduced motion", async ({
  page,
}) => {
  await page.goto("https://hearing.test/#summons/2");
  const canvas = await page.locator("canvas").elementHandle();
  await page.locator("#next").click();
  await expect(page.locator(".scripture")).toHaveText("Count each maker once.");
  expect(
    await canvas!.evaluate((el) => el === document.querySelector("canvas")),
  ).toBe(true);
  const frame = () =>
    canvas!.evaluate((el) => (el as HTMLCanvasElement).toDataURL());
  const opening = await frame();
  await expect.poll(frame).not.toBe(opening);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".scripture")).toHaveCSS("animation-name", "none");
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
  const still = await frame();
  await page.waitForTimeout(150);
  expect(await frame()).toBe(still);
});

test("the hearing fits the screen and the reference sections replace each other", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("https://hearing.test/");
  await page.evaluate(() => document.fonts.ready);
  for (let passage = 0; passage < 24; passage++) {
    expect(
      await page.evaluate(() => document.documentElement.scrollHeight),
    ).toBe(844);
    expect(
      await page
        .locator("#hearing")
        .evaluate((el) => el.scrollHeight - el.clientHeight),
    ).toBeLessThanOrEqual(1);
    await page.locator("#next").click();
  }
  await page.locator("#indexLink").click();
  await expect(page.locator("#hearing")).toBeHidden();
  await expect(page.locator("#index")).toBeVisible();
  await page.locator("#notes").click();
  await expect(page.locator("#index")).toBeHidden();
  await expect(page.locator("#fieldNotes")).toBeVisible();
  await page.locator("#resume").click();
  await expect(page.locator("#hearing")).toBeVisible();
});

test("short phones switch between reading and examining in place", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("https://hearing.test/");
  await expect(page.locator("#testimony")).toBeVisible();
  await page.locator("#showExhibit").click();
  await expect(page.locator("#testimony")).toBeHidden();
  await page.locator("#inspect").click();
  await expect(page.locator("#finding")).toBeInViewport();
  await page.locator("#showText").click();
  await expect(page.locator("#testimony")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(
    568,
  );
});

test("Ack's readout and the tooth agree with the evidence on direct passage links", async ({
  page,
}) => {
  await page.goto("https://hearing.test/#dolphin/3");
  await expect(page.locator("#ack")).toHaveText("ACK 0 · Waiting");
  await page.locator("#inspect").click();
  await expect(page.locator("#finding")).toContainText("loop returns");
  for (const [passage, caption] of [
    [2, "The tooth beside its seat"],
    [3, "Contact closed · Reply received"],
  ] as const) {
    await page.goto("https://hearing.test/#receipt/" + passage);
    await expect(page.locator("#plate")).toHaveText(caption);
    await expect(page.locator("#ack")).toHaveText(
      passage === 2 ? "ACK 0 · Waiting" : "ACK 1 · Heard",
    );
    if (!(await page.locator("#diagram").isVisible())) {
      await page.locator("#options").click();
      await page.locator("#flat").click();
      await page.locator("#close").click();
    }
    await expect(page.locator("#diagram circle").first()).toHaveAttribute(
      "stroke-dasharray",
      passage === 2 ? "445 14" : "none",
    );
  }
});
