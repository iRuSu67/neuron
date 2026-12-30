import { chromium } from "playwright";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { readFileSync } from "node:fs";
import { bindModel } from "../src/inference.ts";
import { report, toCSV } from "../src/discovery/shift.ts";
import samples from "../training/paths.json" with { type: "json" };

const { instance } = await WebAssembly.instantiate(
  readFileSync("src/neuron.wasm"),
);
const expectedCSV = toCSV(report(bindModel(instance), samples));
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ["--disable-webgl"],
});
const app = pathToFileURL(resolve("dist/index.html")).href;
const errors = [];
const cases = [
  [320, 640],
  [360, 740],
  [390, 844],
  [412, 860],
  [768, 1024],
  [861, 768],
  [1024, 768],
  [1100, 720],
  [1280, 720],
  [1366, 768],
  [1440, 900],
  [1920, 1080],
];
async function pageAt(hash, width, height, touch = false) {
  const p = await browser.newPage({
    offline: true,
    viewport: { width, height },
    hasTouch: touch,
    isMobile: touch,
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(9000);
  p.on("pageerror", (e) => errors.push(String(e)));
  p.on("request", (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url());
  });
  await p.goto(app + "#" + hash);
  await p.locator("main:visible").first().waitFor();
  await p.evaluate(() => document.fonts.ready);
  return p;
}
const button = (p, name) => p.getByRole("button", { name, exact: true });
const guesses = (p) => p.locator(".pos-score b").allInnerTexts();
const feedback = (p) => p.locator(".pos-feedback").innerText();
const cell = (p) => p.locator('.pos-grid button[aria-pressed="true"]');
async function compare() {
  const p = await pageAt("explore", 1440, 900);
  await p.locator(".ds-position").press("Enter");
  const center = button(p, "Try auto-centering");
  await center.waitFor();
  assert.equal(await p.locator(".pos-grid button").count(), 81);
  assert.equal(await p.locator('.pos-grid button[tabindex="0"]').count(), 1);
  assert.deepEqual(await guesses(p), ["9", "5"]);
  assert.match(await feedback(p), /All ink kept/);
  assert.match(await p.locator(".pos-total").innerText(), /15\s*\/ 81/);
  for (const [width, height] of cases) {
    await p.setViewportSize({ width, height });
    const layout = await center.evaluate(async (el) => {
      await new Promise((ok) =>
        requestAnimationFrame(() => requestAnimationFrame(ok)),
      );
      const b = el.getBoundingClientRect();
      return [
        document.documentElement.scrollWidth <= innerWidth,
        b.bottom,
        el.contains(
          document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2),
        ),
      ];
    });
    assert.ok(
      layout[0] && layout[1] <= height + 1 && layout[2],
      width + " × " + height + " first action " + JSON.stringify(layout),
    );
    if ([390, 1440].includes(width))
      await p.screenshot({
        path: "test-results/position-" + width + ".png",
        fullPage: true,
      });
  }
  await p.setViewportSize({ width: 1440, height: 900 });
  await center.press("Enter");
  assert.deepEqual(await guesses(p), ["5", "9"]);
  assert.match(await feedback(p), /fixed this mistake/);
  assert.match(await p.locator(".pos-total").innerText(), /55\s*\/ 81/);
  await button(p, "Undo centering").press("Space");
  await cell(p).press("Home");
  assert.deepEqual(await guesses(p), ["9", "9"]);
  await p.keyboard.press("ArrowRight");
  await p.keyboard.press("ArrowRight");
  assert.equal(
    await cell(p).evaluate((el) => document.activeElement === el),
    true,
  );
  assert.deepEqual(await guesses(p), ["9", "5"]);
  await button(p, "Reset position").click();
  const { x, y, width } = await p.locator(".pos-grab").boundingBox();
  await p.mouse.move(x + width / 2, y + width / 2);
  await p.mouse.down();
  await p.mouse.move(x + (width * 2) / 3, y + width / 2, { steps: 4 });
  await p.mouse.up();
  assert.deepEqual(await guesses(p), ["9", "5"]);
  await p.locator(".pos-grab").press("Home");
  await button(p, "Find a change").click();
  assert.match(await feedback(p), /2 right/);
  await button(p, "Moved intact").click();
  assert.deepEqual(await p.locator(".pos-bars strong").allInnerTexts(), [
    "20 / 25 right",
    "25 / 25 right",
  ]);
  assert.equal(await button(p, "See where it fails").count(), 0);
  await button(p, "Clipped").click();
  assert.deepEqual(await p.locator(".pos-bars strong").allInnerTexts(), [
    "148 / 775 right",
    "440 / 775 right",
  ]);
  await button(p, "See where it fails").click();
  assert.deepEqual(await guesses(p), ["6", "5"]);
  assert.match(await feedback(p), /made it worse/);
  assert.equal(
    await p
      .locator(".pos-heading h1")
      .evaluate((el) => el === document.activeElement),
    true,
  );
  await p.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: undefined,
      configurable: true,
    }),
  );
  await button(p, "Copy link").click();
  const link = new URL(await p.locator(".pos-copy").inputValue());
  assert.equal(link.hash, "#digits/shift/6/-3/-1/centered");
  await p.goto(app + link.hash);
  await button(p, "All positions").waitFor();
  assert.deepEqual(await guesses(p), ["6", "5"]);
  await button(p, "Use dark theme").click();
  await p.screenshot({
    path: "test-results/position-centered-dark.png",
    fullPage: true,
  });
  const downloading = p.waitForEvent("download");
  await button(p, "Download all 810 trials").click();
  const file = await downloading;
  assert.equal(readFileSync(await file.path(), "utf8"), expectedCSV);
  console.log(
    "Position lab: 12 viewports, mouse, keyboard, full CSV parity and the shareable regression case passed.",
  );
  await p.close();
}

async function touch() {
  const p = await pageAt("digits/shift", 390, 844, true);
  await p.locator(".pos-grid button").first().tap();
  assert.match(await feedback(p), /4 left, 4 up/);
  await p.locator(".pos-grid button").nth(42).tap();
  assert.deepEqual(await guesses(p), ["9", "5"]);
  await button(p, "Try auto-centering").tap();
  assert.deepEqual(await guesses(p), ["5", "9"]);
  await p.setViewportSize({ width: 844, height: 390 });
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    true,
  );
  await p.setViewportSize({ width: 390, height: 844 });
  await p.getByRole("link", { name: "Digit lab", exact: true }).tap();
  await button(p, "Mute two neurons").tap();
  const open = p.locator('a[href="#digits/shift/current"]');
  await open.tap();
  assert.match(await p.locator(".pos-message").innerText(), /2 switched off/);
  assert.equal((await guesses(p))[0], "3");
  assert.equal(await button(p, "Copy link").count(), 0);
  await p.goBack();
  assert.equal(await p.locator(".dg .score b").innerText(), "3");
  await button(p, "Reset experiment").tap();
  await button(p, "Clear").tap();
  assert.equal(await open.count(), 0);
  const pad = p.locator(".dg .pad svg");
  await pad.tap({ position: { x: 7, y: 7 } });
  const original = await p.locator(".dg .score b").innerText();
  await open.tap();
  assert.match(await p.locator(".pos-message").innerText(), /partial mark/);
  await p.locator(".pos-grid button").first().tap();
  assert.match(await feedback(p), /entire mark/);
  assert.equal(await button(p, "Try auto-centering").isDisabled(), true);
  assert.equal(await button(p, "Copy link").count(), 0);
  assert.equal(new URL(p.url()).hash, "#digits/shift/current");
  await p.getByRole("link", { name: "Edit in Digits" }).tap();
  assert.equal(await p.locator(".dg .score b").innerText(), original);
  await open.tap();
  await p.reload();
  assert.match(await p.locator(".pos-message").innerText(), /original tab/);
  assert.deepEqual(await guesses(p), ["9", "5"]);
  await p.close();
  console.log(
    "Touch, rotation, muted 7, clipped mark, privacy and return to the pad passed.",
  );
}
try {
  await compare();
  await touch();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
