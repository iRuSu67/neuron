import { chromium } from "playwright";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
});
try {
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      offline: true,
    });
    const errors = [];
    page.on("pageerror", (e) => {
      errors.push(String(e));
      console.log(String(e));
    });
    page.on("request", (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url());
    });
    page.setDefaultTimeout(4000);
    await page.goto(pathToFileURL(resolve("dist/index.html")).href);
    await page.locator(".score b").waitFor();
    await page.waitForTimeout(350);
    await page.screenshot({
      path: "test-results/view-" + width + ".png",
      fullPage: true,
    });
    const score = () => page.locator(".score b").innerText();
    assert.equal(await score(), "7");
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    );
    const press = async (name) =>
      page.getByRole("button", { name, exact: true }).click();
    await press("Disable");
    await press("Restore all");
    await press("Next neuron");
    await press("Previous neuron");
    await press("Pause animation");
    await press("Play animation");
    await press("Field guide");
    await press("Close guide");
    await press("Field guide");
    await press("Run the two-neuron experiment");
    assert.equal(await score(), "3");
    await press("Restore all");
    assert.equal(await score(), "7");
    for (let i = 1; i <= 10; i++) {
      await press("Try another sample");
      assert.equal(await score(), String((7 + i * 3) % 10));
    }
    await press("Clear");
    assert.equal(await score(), "–");
    const box = await page.locator(".pad svg").boundingBox();
    const move = (x, y) =>
      page.mouse.move(box.x + box.width * x, box.y + box.height * y, {
        steps: 6,
      });
    await move(0.16, 0.12);
    await page.mouse.down();
    await move(0.85, 0.12);
    await move(0.4, 0.9);
    await page.mouse.up();
    assert.equal(await score(), "7");
    await press("Reset experiment");
    assert.deepEqual(errors, []);
    await page.close();
    console.log(width + "px offline browser test passed");
  }
} finally {
  await browser.close();
}
