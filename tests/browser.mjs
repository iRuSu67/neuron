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
    page.setDefaultTimeout(20000);
    await page.goto(pathToFileURL(resolve("dist/index.html")).href + "#intro");
    const press = async (name) =>
      page.getByRole("button", { name, exact: true }).click();
    const go = async (name) =>
      page.getByRole("link", { name, exact: true }).click();
    const fits = () =>
      page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      );
    const epoch = page.getByLabel("Training pass");
    const snap = async (name) => {
      assert.ok(await fits(), name + " overflows");
      await page.screenshot({
        path: "test-results/" + name + "-" + width + ".png",
        fullPage: true,
      });
    };
    const intro = page.getByRole("button", {
      name: "Switch off one neuron",
      exact: true,
    });
    await intro.waitFor();
    await snap("start");
    assert.equal(await page.getByRole("main").count(), 1);
    assert.equal(await page.locator(".ds-evidence strong").textContent(), "4");
    await intro.click();
    assert.equal(await page.locator(".ds-evidence strong").textContent(), "8");
    await press("Turn it back on");
    assert.equal(await page.locator(".ds-evidence strong").textContent(), "4");
    await press("Explore six experiments");
    await page.locator(".ds-directory").waitFor();
    await snap("explore");
    await page.locator('.ds-directory [href="#training"]').click();
    await page.getByRole("heading", { name: "Training lab" }).waitFor();
    await press("Use dark theme");
    await snap("dark");
    await page.reload();
    await press("Use light theme");
    await press("Field guide");
    await page.getByRole("dialog").getByText("Start with Rings").waitFor();
    await press("Close guide");
    await press("Spirals");
    await press("Start training");
    await page.getByText("Spirals separated", { exact: true }).waitFor();
    await press("Copy to Free lab");
    await epoch.waitFor();
    assert.equal(await epoch.inputValue(), "100");
    await snap("training");
    await press("Rotate map left");
    await press("Reset view");
    await press("Expand map");
    assert.equal(await page.locator(".builder").isVisible(), false);
    await page.keyboard.press("Escape");
    await page.locator(".builder").waitFor();
    const map = page.locator(".field canvas");
    await map.press("ArrowUp");
    await page.getByText(/Point 1 · Class/).waitFor();
    await map.press("ArrowUp");
    await page.getByText(/Point 2 · Class/).waitFor();
    await snap("point");
    await press("Close point");
    await page
      .getByLabel("Inspect neuron", { exact: true })
      .selectOption("1-0");
    await page.getByRole("heading", { name: "Feature map" }).waitFor();
    await press("Back to output");
    await press("Moons");
    assert.equal(await epoch.inputValue(), "0");
    await press("Undo model change");
    assert.equal(await epoch.inputValue(), "100");
    await page
      .getByRole("button", { name: "Spirals", pressed: true })
      .waitFor();

    await press("Compare");
    await snap("comparison");
    await page.getByLabel("Reveal left surface").press("End");
    await page.getByLabel("Right pass").press("Home");
    assert.equal(
      await page.locator(".sheet .derivatives b").last().innerText(),
      "0 / 256",
    );
    assert.deepEqual(
      (await page.locator(".sheet .derivatives b").allInnerTexts()).slice(0, 2),
      ["0", "0"],
    );
    await page.getByLabel("Left pass").press("End");
    assert.notEqual(
      await page.locator(".sheet .derivatives b").last().innerText(),
      "0 / 256",
    );
    await press("Close panel");
    await press("Replay");
    await press("Pause");
    assert.ok(Number(await epoch.inputValue()) < 100);
    await press("Resume replay");
    await press("Pause");
    await press("Reset training");
    await press("Step");
    assert.equal(await epoch.inputValue(), "1");
    await press("Checkpoint");
    await press("Step");
    assert.equal(await epoch.inputValue(), "2");
    await press("Restore 1");
    assert.equal(await epoch.inputValue(), "1");
    await press("Previous pass");
    await press("Next pass");
    await press("2D");
    await page.locator(".field canvas").click();
    await press("Layer 1 neuron 2");
    await page.getByRole("heading", { name: "Feature map" }).waitFor();
    await press("Back to output");
    await press("XOR");
    assert.equal(
      await page.getByLabel("Activation", { exact: true }).isVisible(),
      false,
    );
    await page
      .getByText("Edit network & learning rate", { exact: true })
      .click();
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
      () =>
        Number(document.querySelector('[aria-label="Training pass"]').value) >
        3,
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
    await go("Cars");
    await snap("circuit");
    await press("Finish heat");
    for (let i = 0; i < 4; i++) await press("Next result");
    const progress = page.locator(".pgRace .pgMark strong");
    assert.equal(await progress.innerText(), "100.0%");
    await press("Gen 1 trail");
    await press("Summit");
    await press("Switchback");
    await press("Race speed 16");
    await press("Finish heat");
    await press("Race speed 1");
    await press("Evolve generation 2");
    await page.locator(".pgRace .pgBar").getByText("Generation 2").waitFor();
    await press("Pause");
    await page.getByRole("button", { name: "Resume heat" }).waitFor();
    await press("Field guide");
    await press("Close guide");
    await go("Digits");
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

    await press("Mute two neurons");
    assert.equal(await score(), "3");
    await press("Restore pair");
    assert.equal(await score(), "7");
    await press("Rotate network left");
    await press("Rotate network right");
    await press("Reset rotation");
    await press("Mute");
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
    await go("Train");
    await epoch.waitFor();
    assert.equal(await epoch.inputValue(), epochAtPause);
    await press("Saved runs");
    await page.getByLabel("Run name").fill("Trial");
    await press("Save run");
    await page.getByText("Saved on this device.").waitFor();
    await snap("archive");
    await press("Share link");
    const link = await page.getByLabel("Shared run URL").inputValue();
    assert.ok(
      link.startsWith("https://irusu67.github.io/neuron/#training/run/"),
    );
    const shared = new URL(link).hash;

    const file = page.waitForEvent("download");
    await press("Export JSON");
    const path = await (await file).path();
    await press("Close panel");
    await press("Reset training");
    await press("Saved runs");
    await press("Open Trial");
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    assert.equal(await epoch.inputValue(), epochAtPause);
    await press("Reset training");
    await press("Saved runs");
    await press("Remove Trial");
    await press("Delete");
    const input = page.getByLabel("Import training file");
    await input.setInputFiles({
      name: "invalid.json",
      mimeType: "application/json",
      buffer: Buffer.from("{}"),
    });
    await page.getByText(/Import failed/).waitFor();
    assert.equal(await epoch.inputValue(), "0");
    await input.setInputFiles(path);
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    assert.equal(await epoch.inputValue(), epochAtPause);
    await page
      .getByText("Edit network & learning rate", { exact: true })
      .click();
    await press("Trace gradient");
    await page.getByLabel("Connection", { exact: true }).selectOption("0");
    await page.locator(".contributions input").press("End");
    await page.locator(".sheet summary").click();
    await snap("gradient");
    const expected = await page
      .locator(".sheet .derivatives b")
      .last()
      .innerText();
    await press("Apply one step");
    assert.equal(
      await page.locator(".sheet .derivatives b").first().innerText(),
      expected,
    );
    await press("Close panel");
    assert.equal(Number(await epoch.inputValue()), Number(epochAtPause) + 1);
    await page.evaluate((fragment) => (location.hash = fragment), shared);
    await page.getByText(/Shared run loaded/).waitFor();
    assert.equal(await epoch.inputValue(), epochAtPause);
    await press("Dismiss message");
    await page.evaluate(() => (location.hash = "training/run/bad"));
    await page.getByText(/run link is invalid/).waitFor();
    assert.equal(await epoch.inputValue(), epochAtPause);
    await go("Puzzles");
    await snap("academy");
    const solve = async (last = false) => {
      await press("Check answer");
      await page.getByText("Solved.").waitFor();
      await press(last ? "Train a model" : "Next lesson");
    };
    await press("Check answer");
    await page.getByText("Try again.").waitFor();
    await press("Show hint");
    await page.getByText(/To undo the bias/).waitFor();
    await press("Hide hint");
    const w = page.getByLabel("Signal weight");
    await w.press("End");
    for (let i = 0; i < 10; i++) await w.press("ArrowLeft");
    await solve();
    await page.reload();
    await page.getByText("1 / 5", { exact: true }).waitFor();
    await press("4");
    await solve();
    await page.getByLabel("Weight change").press("ArrowLeft");
    await solve();
    await press("Silence neuron 1");
    await press("Silence neuron 16");
    await snap("intervention");
    await solve();
    const slider = page.getByLabel("Evaluation checkpoint");
    await slider.press("End");
    await slider.press("ArrowLeft");
    await slider.press("ArrowLeft");
    await solve(true);
    await page.getByRole("heading", { name: "Training lab" }).waitFor();
    await page
      .getByRole("button", { name: "Start training", exact: true })
      .waitFor();
    await go("Puzzles");
    await page.getByText("5 / 5", { exact: true }).waitFor();
    await press("Reset progress");
    await press("Clear results");
    await page.getByText("0 / 5", { exact: true }).waitFor();

    await go("Walkers");
    await page.getByRole("heading", { name: "Walker arena" }).waitFor();
    assert.ok(
      await page
        .getByRole("button", { name: "Race", exact: true })
        .isDisabled(),
    );
    await snap("arena");
    await press("Team setup");
    await page.getByLabel("Kestrel seed").waitFor();
    await press("Close setup");
    await press("Start training");
    await press("Finish generation");
    await page.locator(".ar-story").getByText("Selection").waitFor();
    await press("Team setup");
    await page.getByLabel("Fast-forward").selectOption("8");
    await press("Apply setup");
    await page
      .locator(".ar-warming")
      .waitFor({ state: "hidden", timeout: 30000 });
    await page.locator(".ar-sub").getByText("Generation 8").waitFor();
    await press("Watch Vesper");
    await press("Race");
    await press("Finish Race");
    await press("Tournament");
    await press("Finish Tournament");
    const results = page.locator(".ar-breakdown tbody tr");
    await results.first().waitFor();
    const standings = await results.allTextContents();
    assert.equal(standings.length, 5);
    await snap("tournament");

    await go("Atlas");
    await page.locator(".bp-tag").waitFor();
    await snap("atlas");
    const prediction = () => page.locator(".bp-result strong").textContent();
    assert.equal(await prediction(), "4");
    await press("Inspect highlighted neuron");
    await press("Mute neuron");
    assert.equal(await prediction(), "8");
    await snap("atlas-muted");
    await press("Restore neuron");
    assert.equal(await prediction(), "4");
    await press("Close inspector");
    await press("Follow signal");
    await page.getByLabel("Journey progress").waitFor();
    await press("Exit journey");
    await press("Network and display settings");
    await page.getByRole("button", { name: /Large network/ }).click();
    await page.locator(".bp-generated").waitFor({ state: "attached" });
    await go("Walkers");
    await page.getByRole("heading", { name: "Walker arena" }).waitFor();
    await results.first().waitFor();
    assert.deepEqual(await results.allTextContents(), standings);
    assert.deepEqual(errors, []);
    await page.close();
    console.log(width + "px offline browser test passed");
  }
} finally {
  await browser.close();
}
