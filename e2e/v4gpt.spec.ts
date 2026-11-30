import { expect, test } from "@playwright/test";
import { fileURLToPath } from "node:url";

const origin = "https://edition.test/godstack/v4gpt/";
const chapters = ["breakfast", "ears", "animals", "sheet", "filament", "bowl"];

test.beforeEach(async ({ page }) => {
  await page.route(origin + "**", async (route) => {
    const path = new URL(route.request().url()).pathname.split("/v4gpt/")[1];
    await route.fulfill({
      path: fileURLToPath(
        new URL("../v4gpt/" + (path || "index.html"), import.meta.url),
      ),
    });
  });
});

test("all 18 passages fit the 390 × 844 spread and share one canvas", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(origin);
  await page.evaluate(() => document.fonts.ready);
  const canvas = await page.locator("canvas").elementHandle();
  for (const chapter of chapters) {
    for (let n = 1; n <= 3; n++) {
      await expect(page).toHaveURL(origin + "#" + chapter + "/" + n);
      for (const selector of ["#title", "#passage", "#action", "#next"]) {
        await expect(page.locator(selector)).toBeInViewport({ ratio: 1 });
      }
      expect(
        await page
          .locator("#reading")
          .evaluate((el) => el.scrollHeight - el.clientHeight),
      ).toBeLessThanOrEqual(1);
      await page.locator("#next").click();
    }
  }
  await expect(page).toHaveURL(origin + "#breakfast/1");
  expect(
    await canvas!.evaluate((el) => el === document.querySelector("canvas")),
  ).toBe(true);
  expect(errors).toEqual([]);
});

test("the layout supports narrow, short, desktop, and enlarged views", async ({
  page,
}) => {
  for (const size of [
    { width: 320, height: 844 },
    { width: 430, height: 844 },
    { width: 1366, height: 820 },
  ]) {
    await page.setViewportSize(size);
    await page.goto(origin);
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator("#action")).toBeInViewport({ ratio: 1 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(size.width);
  }
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto(origin + "#filament/3");
  await expect(page.locator("#exhibit")).toBeHidden();
  await page.getByRole("button", { name: "Examine", exact: true }).click();
  await page.getByRole("button", { name: "Divide again" }).click();
  await expect(page.locator("#metric")).toContainText("2 intervals");
  await page.getByRole("button", { name: "Read", exact: true }).click();
  await page.addStyleTag({ content: "html { font-size: 200%; }" });
  await expect(page.locator("#next")).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
});

test("contents, field notes, keyboard focus and browser history follow the passage", async ({
  page,
}) => {
  await page.goto(origin + "#sheet/2");
  await expect(page.locator("#title")).toHaveText("The cost of forgetting");
  await page.getByRole("button", { name: "Field notes" }).press("Enter");
  await expect(
    page.getByRole("heading", { name: "Field notes" }),
  ).toBeFocused();
  await expect(page.locator("#science")).toContainText("Landauer");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Field notes" })).toBeFocused();
  await page.getByRole("button", { name: "Contents" }).click();
  await expect(page.locator("#chapterLinks a")).toHaveCount(6);
  await page
    .getByRole("link", { name: /The Length of a Thought/ })
    .press("Enter");
  await expect(page).toHaveURL(/#filament\/1$/);
  await expect(page.locator("#title")).toBeFocused();
  await page.goBack();
  await expect(page).toHaveURL(/#sheet\/2$/);
  await expect(page.locator("#plate")).toHaveAttribute("data-scene", "erase");
});

test("the controls show direction, inherited variation, heat and reversible scratch state", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(origin + "#breakfast/2");
  for (let i = 1; i <= 8; i++) {
    await expect(page.locator("#metric")).toHaveText(`Axis ${i} of 8`);
    await page.getByRole("button", { name: "Spill again" }).click();
  }
  await expect(page.locator("#metric")).toHaveText("Axis 1 of 8");
  await page.goto(origin + "#ears/3");
  await page.getByRole("button", { name: "Copy a strand" }).click();
  await page.getByRole("button", { name: "Copy a strand" }).click();
  await expect(page.locator("#metric")).toHaveText("Copy 2");
  await expect(page.locator("#finding")).toContainText("sixth symbol survives");
  await page.goto(origin + "#sheet/2");
  await page.getByRole("button", { name: "Erase a bit" }).click();
  await expect(page.locator("#metric")).toHaveText("Heat +1 · 7 bits left");
  await page.goto(origin + "#filament/1");
  await page.getByRole("button", { name: "Run the gates" }).click();
  await expect(page.locator("#metric")).toHaveText("Scratch 1 · Answer 0");
  await page.getByRole("button", { name: "Record the answer" }).click();
  await expect(page.locator("#metric")).toHaveText("Scratch 1 · Answer 1");
  await page.getByRole("button", { name: "Reverse the scratch gate" }).click();
  await expect(page.locator("#metric")).toHaveText("Scratch 0 · Answer 1");
  await page.goto(origin + "#filament/3");
  for (let depth = 1; depth <= 4; depth++) {
    await page.getByRole("button", { name: "Divide again" }).click();
    await expect(page.locator("#metric")).toHaveText(
      `${2 ** depth} intervals · step ${depth}`,
    );
  }
  await page.goto(origin + "#bowl/2");
  for (let axis = 2; axis <= 8; axis++) {
    await page.getByRole("button", { name: "Build the address" }).click();
    await expect(page.locator("#metric")).toHaveText(
      `${axis} of 8 axes · ${2 ** axis} addresses`,
    );
  }
});

test("the still diagram shows the same rim and the reversal of the knocks", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(origin);
  await page.getByRole("button", { name: "Exhibit settings" }).click();
  await page.getByRole("checkbox", { name: "Simplified 2D view" }).check();
  await page.getByRole("button", { name: "Close exhibit settings" }).click();
  await expect(page.locator("#diagram svg")).toContainText("CHIPPED RIM");
  await expect(page.locator("#diagram svg")).toContainText("3 FROM BELOW");
  await expect(page.locator("#metric")).toHaveText("3 below · 2 back");
  await page.evaluate(() => (location.hash = "#bowl/3"));
  await expect(page.locator("#diagram svg")).toContainText("SAME CHIP");
  await page.getByRole("button", { name: "Cross the bowl" }).click();
  await expect(page.locator("#diagram svg")).toContainText("3 OUT");
  await expect(page.locator("#diagram svg")).toContainText("2 BACK");
  await expect(page.locator("#metric")).toHaveText("3 out · 2 back");
  await expect(page).toHaveURL(/#bowl\/3$/);
});

test("geometry matches the book's quarters, neighbor edges and 3–2 rhythm", async ({
  page,
}) => {
  await page.goto(origin);
  const data = await page.evaluate(async (url) => {
    const {
      quarters,
      knockEvents,
      strand,
      spillVector,
      addressEdges,
      addresses,
    } = await import(url);
    return {
      quarters: quarters(2),
      opening: knockEvents(false).map((event: { side: string }) => event.side),
      closing: knockEvents(true).map((event: { side: string }) => event.side),
      inherited: strand(1)[5] === strand(2)[5] && strand(0)[5] !== strand(1)[5],
      spills: new Set(
        Array.from({ length: 8 }, (_, i) => spillVector(i + 1).join(",")),
      ).size,
      vertices: addresses.length,
      edges: addressEdges.length,
      neighborEdges: addressEdges.every(
        ({ from, to, bit }: { from: number; to: number; bit: number }) =>
          (from ^ to) === 2 ** bit,
      ),
    };
  }, origin + "geometry.js");
  expect(data).toEqual({
    quarters: [
      [0, 1 / 16],
      [3 / 16, 1 / 4],
      [3 / 4, 13 / 16],
      [15 / 16, 1],
    ],
    opening: ["far", "far", "far", "near", "near"],
    closing: ["near", "near", "near", "far", "far"],
    inherited: true,
    spills: 8,
    vertices: 256,
    edges: 1024,
    neighborEdges: true,
  });
});
