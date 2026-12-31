// Run against the normal self-contained production file. No dev-server or
// knowledge of the scroll timeline is required to walk the story.
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { bindModel, raster } from "../src/inference.ts";
import samples from "../training/paths.json" with { type: "json" };

const url = pathToFileURL("dist/index.html").href + "#story";
const { instance } = await WebAssembly.instantiate(
  readFileSync("src/neuron.wasm"),
);
const model = bindModel(instance);
const pixels = raster(samples[9]);
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
});
const errors = [];
try {
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [568, 320],
    [844, 390],
    [768, 1024],
    [1280, 720],
    [1440, 900],
  ]) {
    const mobile = width < 1000;
    const page = await b.newPage({
      viewport: { width, height },
      offline: true,
      hasTouch: mobile,
      isMobile: mobile,
      reducedMotion: width === 768 ? "reduce" : "no-preference",
    });
    page.setDefaultTimeout(6000);
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    page.on("request", (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url());
    });
    const el = (s) => page.locator(s);
    const btn = (name) => page.getByRole("button", { name, exact: true });
    const hit = (loc) => (mobile ? loc.tap() : loc.click());
    const settle = () =>
      page.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() =>
              requestAnimationFrame(() =>
                requestAnimationFrame(() => resolve()),
              ),
            ),
          ),
      );
    const read = async (i) => {
      await el("[data-scene], .es-own-section")
        .nth(i)
        .evaluate((n) => {
          const h = document.querySelector(".es-head").offsetHeight;
          const frame =
            document.querySelector(".es-mobile-go").offsetHeight &&
            !n.matches(".es-own-section") &&
            n !== document.querySelector("[data-scene]")
              ? document.querySelector(".es-frame").offsetHeight
              : 0;
          window.scrollBy(0, n.getBoundingClientRect().top - h - frame);
        });
      await el('.es[data-pose="' + i + '"]').waitFor();
      await settle();
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        "overflow " + width + " scene " + i,
      );
    };
    const guess = async (d) =>
      assert.equal(await el(".es-numeral").textContent(), String(d));
    const touch = async (loc, dx, dy, cancel = false) => {
      const box = await loc.boundingBox();
      const c = await page.context().newCDPSession(page);
      const point = (f) => ({
        x: box.x + box.width * (0.4 + dx * f),
        y: box.y + box.height * (0.45 + dy * f),
      });
      await c.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [point(0)],
      });
      for (let i = 1; i <= 5; i++)
        await c.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [point(i / 5)],
        });
      await c.send("Input.dispatchTouchEvent", {
        type: cancel ? "touchCancel" : "touchEnd",
        touchPoints: [],
      });
      await c.detach();
      await settle();
    };
    await page.goto(url);
    await el(".es-wipe").waitFor();
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await el("[data-beat]").count(), 6);
    const go = el(".es-lead .es-go:visible, .es-mobile-go .es-go:visible");
    const bounds = await go.boundingBox();
    assert.ok(
      bounds.y + bounds.height <= height + 2,
      "first action below fold " + width,
    );
    assert.equal(await el(".es-pair").count(), 0);
    assert.equal(await el(".es-effect").isVisible(), false);
    // No interaction is needed to see the result or reach the pad.
    for (let i = 1; i <= 6; i++) {
      await read(i);
      if (i === 3 || i === 4) await guess(model(samples[9], []).winner);
      if (i === 4) assert.equal(await el(".es-pair").count(), 0);
      if (i === 5) {
        await guess(5);
        assert.equal(await el(".es-shift").getAttribute("data-offset"), "2");
        assert.equal(await el("#es-strength").inputValue(), "0");
      }
      if (i === 6)
        assert.ok(
          (await el(".es-own-section h2").boundingBox()).y >=
            (await el(".es-head").boundingBox()).height - 1,
        );
    }
    await read(0);
    await read(6);
    await read(0);
    await hit(el(".es-nav .themeToggle"));
    assert.equal(
      await page.locator("html").getAttribute("data-theme"),
      "night",
    );
    await page.evaluate(
      () => (document.documentElement.style.fontSize = "150%"),
    );
    for (const i of [1, 2, 3, 4, 5]) await read(i);
    await page.evaluate(() => (document.documentElement.style.fontSize = ""));
    await read(0);
    if (width === 1280) {
      await read(2);
      await hit(el(".es-math:not(.es-why) summary"));
      await settle();
      for (const [i, label] of [
        [2, "See the whole network"],
        [3, "Move the 9"],
      ]) {
        await read(i);
        const rect = await btn(label).boundingBox();
        assert.ok(rect.y + rect.height <= height, label + " below fold");
      }
    }
    if (width === 390 || width === 1440) {
      await page.reload();
      await el(".es-wipe").waitFor();
      await page.evaluate(() => document.fonts.ready);
      await page.emulateMedia({ reducedMotion: "reduce" });
      if (mobile) {
        const wipe = el(".es-wipe");
        const v = await wipe.inputValue();
        await touch(wipe, 0.22, 0, true);
        assert.equal(await wipe.inputValue(), v);
        await touch(wipe, 0, -0.48);
        await page.waitForFunction(() => scrollY > 20);
        await page.evaluate(() => scrollTo(0, 0));
        await settle();
        assert.equal(await wipe.inputValue(), v);
      } else {
        await el(".es-wipe").focus();
        await page.keyboard.press("Home");
        await page.keyboard.press("ArrowRight");
        assert.equal(await el(".es-wipe").inputValue(), "1");
        await page.keyboard.press("End");
        assert.equal(await el(".es-wipe").inputValue(), "100");
      }
      await hit(go);
      for (const name of ["Faint edge", "Blank", "Solid"]) {
        await hit(btn(name));
        const text = await el(".es-cell:not(.es-probe) output").innerText();
        const [, r, c] = text.match(/Row (\d+), column (\d+)/);
        const i = (+r - 1) * 12 + (+c - 1);
        await hit(el(".es-follow"));
        await el('.es[data-pose="2"]').waitFor();
        const unit =
          +(await el(".es-part+p").innerText()).match(/Neuron (\d+)/)[1] - 1;
        const w = model.weight(unit * 144 + i);
        const val = pixels[i];
        assert.equal(
          val === 0 ? "Blank" : val === 1 ? "Solid" : "Faint edge",
          name,
        );
        await hit(el(".es-math:not(.es-why) summary"));
        const check = await el(".es-math dd").allTextContents();
        assert.equal(check[0], val.toFixed(4) + " × " + w.toFixed(4));
        assert.equal(check[1], (val * w).toFixed(4));
        assert.equal(
          check[4],
          model(samples[9], []).layers[1][unit].toFixed(4),
        );
        await hit(el(".es-math:not(.es-why) summary"));
        await read(3);
        await guess(9);
        await read(1);
      }
      await read(4);
      if (mobile) {
        for (const [w, h] of [
          [390, 700],
          [844, 390],
          [width, height],
        ]) {
          await page.setViewportSize({ width: w, height: h });
          await settle();
          assert.equal(
            await el(".es").getAttribute("data-pose"),
            "4",
            "rotation leaked the answer",
          );
          assert.equal(await el(".es-pair").count(), 0);
          await guess(9);
        }
      }
      await read(3);
      await hit(el(".es-node").nth(31));
      assert.match(
        await el(".es-probe output").innerText(),
        /Layer 1 · neuron 32/,
      );
      await hit(btn("Next neuron"));
      assert.match(
        await el(".es-probe output").innerText(),
        /Layer 2 · neuron 01/,
      );
      await hit(btn("Show the original pair"));
      await read(4);
      const slide = el(".es-slide");
      assert.equal(await el(".es-pair").count(), 0);
      if (mobile) {
        await touch(slide, 2 / 12, 0, true);
        assert.equal(await slide.inputValue(), "0");
        assert.equal(await el(".es-pair").count(), 0);
      }
      const drag = async (n) => {
        if (mobile) await touch(slide, n / 12, 0);
        else {
          const { x, y, width, height } = await slide.boundingBox();
          const a = x + width * 0.38;
          await page.mouse.move(a, y + height * 0.4);
          await page.mouse.down();
          await page.mouse.move(a + (width * n) / 12, y + height * 0.4, {
            steps: 6,
          });
          await page.mouse.up();
        }
      };
      await drag(2);
      await guess(5);
      await drag(-1);
      await guess(9);
      assert.equal(await slide.inputValue(), "1");
      await drag(-1);
      assert.equal(await slide.inputValue(), "0");
      await hit(btn("Something else"));
      await guess(5);
      assert.equal(await el(".es-pair rect").count(), 4);
      await read(5);
      const dial = el("#es-strength");
      const original = await el(".es-shift").innerHTML();
      await hit(btn("Find the switch"));
      assert.equal(await dial.inputValue(), "22");
      await guess(5);
      await hit(btn("Cross to step 23"));
      assert.equal(await dial.inputValue(), "23");
      await guess(9);
      assert.match(await el(".es-effect").innerText(), /50.2%/);
      await hit(btn("Decrease signal one step"));
      await guess(5);
      await hit(btn("Increase signal one step"));
      await guess(9);
      await hit(btn("Undo the fix"));
      await guess(5);
      await hit(btn("Restore the signal"));
      await guess(9);
      assert.equal(await el(".es-shift").innerHTML(), original);
      for (const n of [4, 3, 2, 1, 0]) {
        await read(n);
        if (n === 4) await guess(5);
        if (n === 3) await guess(9);
      }
      await read(5);
      await guess(9);
      assert.equal(await dial.inputValue(), "100");
      await hit(btn("Replay the question"));
      await settle();
      assert.equal(await el(".es-pair").count(), 0);
      assert.equal(await dial.inputValue(), "0");
      await guess(9);
      await hit(btn("See the result"));
      await guess(5);
      await read(6);
      await hit(btn("Use sample 9"));
      const drawing = await el(".es-pad svg").innerHTML();
      await page.setViewportSize({ width: height, height: width });
      await settle();
      await page.setViewportSize({ width, height });
      await settle();
      await read(6);
      assert.equal(await el(".es-pad svg").innerHTML(), drawing);
      await hit(el(".es-inspect a"));
      await el(".dg:visible").waitFor();
      await page.goBack();
      await el(".es:visible").waitFor();
      await page.waitForFunction(() => scrollY > 500);
      assert.equal(await el(".es-pad svg").innerHTML(), drawing);
      await hit(el(".es-links button"));
      await el('.es[data-pose="0"]').waitFor();
      await read(5);
      await hit(el(".es-repair .es-go"));
      await el('.es[data-pose="6"]').waitFor();
      assert.equal(await el(".es-pad svg").innerHTML(), drawing);
    }
    await page.close();
    console.log("Opening at " + width + " × " + height + " passed");
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
