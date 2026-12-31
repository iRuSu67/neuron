// Same route inside a regular build or in the standalone story preview.
import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { bindModel, raster } from "../src/inference.ts";
import { shift } from "../src/discovery/shift.ts";
import samples from "../training/paths.json" with { type: "json" };
import { compare, intervene } from "../src/discovery/xray/decision.ts";

const preview = process.env.STORY_PREVIEW;
const url =
  pathToFileURL(resolve(preview || "dist/index.html")).href +
  (preview ? "" : "#story");
const { instance } = await WebAssembly.instantiate(
  readFileSync("src/neuron.wasm"),
);
const model = bindModel(instance);
const pix = raster(samples[9]);
const c = compare(model, pix, shift(pix, 2, 0), []);
const k = c.suggested;
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
});
const errors = [];
try {
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
    [320, 568],
  ]) {
    const mobile = width < 600;
    const page = await b.newPage({
      viewport: { width, height },
      hasTouch: mobile,
      isMobile: mobile,
      reducedMotion: "reduce",
      offline: true,
    });
    page.setDefaultTimeout(10000);
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    page.on("request", (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url());
    });
    const check = async (i) => {
      await page.locator('.es[data-chapter="' + i + '"]').waitFor();
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      const heading = await page
        .locator("[data-beat] :is(h1,h2)")
        .nth(i)
        .boundingBox();
      const obstacle = await page
        .locator(mobile && i > 0 && i < 5 ? ".es-frame" : ".es-head")
        .boundingBox();
      assert.ok(
        heading.y + 2 >= obstacle.y + obstacle.height,
        "Heading covered at " + width + "/" + i,
      );
    };
    const btn = (name) => page.getByRole("button", { name, exact: true });
    const hit = async (el) => (mobile ? el.tap() : el.press("Enter"));
    const next = async (i) => {
      await hit(
        i === 1 && mobile
          ? page.locator(".es-mobile-go .es-go")
          : page
              .locator("[data-beat]")
              .nth(i - 1)
              .locator(".es-go"),
      );
      await check(i);
    };
    const guess = async (n) => {
      await page.waitForFunction(
        (expected) =>
          document.querySelector(".es-numeral").textContent ===
          String(expected),
        n,
      );
    };
    await page.goto(url);
    await page.locator(".es").waitFor();
    await page.evaluate(() => document.fonts.ready);
    await check(0);
    const wipe = page.locator(".es-wipe");
    if (mobile) {
      await wipe.tap({ position: { x: 28, y: 55 } });
      assert.ok(+(await wipe.inputValue()) < 35);
    } else {
      await wipe.press("End");
      assert.equal(await wipe.inputValue(), "100");
      await wipe.press("Home");
      assert.equal(await wipe.inputValue(), "0");
    }
    await next(1);
    const cell = page.locator(".es-pick");
    const size = await cell.boundingBox();
    const options = {
      position: { x: size.width * 0.04, y: size.height * 0.04 },
    };
    if (mobile) await cell.tap(options);
    else await cell.click(options);
    assert.equal(
      await page.locator(".es-cell:not(.es-probe) b").innerText(),
      "0.00",
    );
    await hit(btn("Next pixel"));
    assert.match(
      await page.locator(".es-cell:not(.es-probe) output").innerText(),
      /column 2 /,
    );
    await next(2);
    await guess(c.a.winner);
    await next(3);
    await hit(btn("Still a 9"));
    await guess(c.b.winner);
    for (const [index, name] of [
      "Original",
      "1 square",
      "2 squares",
    ].entries()) {
      await hit(btn(name));
      await guess(model.fromPixels(shift(pix, index, 0), []).winner);
      assert.equal(
        await page.locator(".es-shift").getAttribute("data-offset"),
        String(index),
      );
    }
    await hit(btn("Something else"));
    await guess(c.b.winner);
    await next(4);
    await guess(c.b.winner);
    const dial = page.locator("#es-strength");
    await dial.press("Home");
    await dial.press("ArrowRight");
    assert.equal(await dial.inputValue(), "1");
    await dial.press("End");
    const fixed = intervene(c, k, c.a.layers[2][k]);
    await guess(fixed.winner);
    assert.match(await page.locator(".es-effect").innerText(), /97.4%/);
    await hit(btn("Undo the fix"));
    await guess(c.b.winner);
    await hit(btn("Restore the signal"));
    await guess(fixed.winner);
    await next(5);
    await hit(btn("Use sample 9"));
    assert.equal(await page.locator(".es-own b").innerText(), "9");
    await hit(btn("Clear"));
    assert.equal(await page.locator(".es-own b").innerText(), "?");
    const pad = page.locator(".es-pad svg");
    await pad.scrollIntoViewIfNeeded();
    if (mobile) await pad.tap();
    else await pad.click();
    assert.match(await page.locator(".es-own").innerText(), /Keep drawing/);
    await hit(btn("Undo"));
    assert.equal(await page.locator(".es-own b").innerText(), "?");
    const box = await pad.boundingBox();
    const coords = ([x, y]) => [
      box.x + (box.width * x) / 12,
      box.y + (box.height * y) / 12,
    ];
    const line = samples[9][0];
    await page.mouse.move(...coords(line[0]));
    await page.mouse.down();
    for (const point of line.slice(1)) await page.mouse.move(...coords(point));
    await page.mouse.up();
    assert.equal(await page.locator(".es-own b").innerText(), "9");
    const before = await pad.innerHTML();
    await hit(page.locator(".es-inspect a"));
    await page.locator(".dg:visible").waitFor();
    assert.equal(await page.locator(".score b").innerText(), "9");
    await page.goBack();
    await page.locator(".es:visible").waitFor();
    await page.waitForFunction(() => scrollY > 500);
    assert.equal(await pad.innerHTML(), before);
    await hit(page.locator(".es-links button"));
    await check(0);
    await hit(page.locator('.es-nav a[href="#explore"]:not(.brand)'));
    await page.locator(".ds-hub").waitFor();
    await page.close();
    console.log(
      "Story, prediction, intervention, ink, Back and skip passed at " + width,
    );
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
