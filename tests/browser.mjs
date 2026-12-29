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
    page.setDefaultTimeout(10000);
    await page.goto(pathToFileURL(resolve("dist/index.html")).href);
    const press = async (name) =>
      page.getByRole("button", { name, exact: true }).click();
    const go = async (name) =>
      page.getByRole("link", { name, exact: true }).click();
    const fits = () =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      );
    const epoch = page.getByLabel("Training epoch");
    const snap = async (name) => {
      assert.ok(await fits(), name + " overflows");
      await page.screenshot({
        path: "test-results/" + name + "-" + width + ".png",
        fullPage: true,
      });
    };
    await epoch.waitFor();
    assert.equal(await epoch.inputValue(), "80");
    await snap("training");
    await press("Watch training");
    await press("Pause");
    assert.ok(Number(await epoch.inputValue()) < 80);
    await press("Reset training");
    await press("Step");
    assert.equal(await epoch.inputValue(), "1");
    await press("Checkpoint");
    await press("Step");
    assert.equal(await epoch.inputValue(), "2");
    await press("Restore 1");
    assert.equal(await epoch.inputValue(), "1");
    await press("Previous epoch");
    await press("Next epoch");
    await press("2D");
    await page.locator(".field canvas").click();
    await press("Layer 1 neuron 2");
    await page.getByRole("heading", { name: "Feature map" }).waitFor();
    await press("Back to output");
    await press("XOR");
    await press("Remove layer");
    await press("Remove layer");
    await press("Add layer");
    await press("Increase layer 1");
    await press("Decrease layer 1");
    await page.getByLabel("Activation", { exact: true }).selectOption("ReLU");
    await page
      .getByLabel("Learning rate", { exact: true })
      .selectOption("0.01");
    await press("Train");
    await page.waitForFunction(
      () => Number(document.querySelector("input[type=range]").value) > 3,
    );
    await press("Pause");
    const epochAtPause = await epoch.inputValue();
    await epoch.focus();
    await epoch.press("Home");
    assert.equal(await epoch.inputValue(), "0");
    await epoch.press("End");
    assert.equal(await epoch.inputValue(), epochAtPause);
    await press("Field guide");
    await press("Close guide");
    await go("Evolution");
    await snap("circuit");
    await press("Finish heat");
    for (let i = 0; i < 4; i++) await press("Next result");
    const progress = page.locator(".stats strong").first();
    assert.equal(await progress.innerText(), "100.0%");
    await press("Gen 1 trail");
    await press("Summit");
    await press("Switchback");
    await press("Race speed 16");
    await press("Evolve");
    await page
      .getByRole("heading", { name: "Generation 2", exact: true })
      .waitFor();
    await press("Pause");
    await press("Field guide");
    await press("Close guide");
    await go("Digit lab");
    await page.locator(".score b").waitFor();
    await page.locator(".micro summary").click();
    assert.equal(await page.locator(".micro tbody tr").count(), 32);
    await page.locator(".micro summary").click();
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
    await go("Training lab");
    await epoch.waitFor();
    assert.equal(await epoch.inputValue(), epochAtPause);
    assert.deepEqual(errors, []);
    await page.close();
    console.log(width + "px offline browser test passed");
  }
} finally {
  await browser.close();
}
