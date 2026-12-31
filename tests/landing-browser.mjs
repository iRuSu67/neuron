// The actual bare entry and back stack, including in a standalone file.
import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const url = pathToFileURL("dist/index.html").href;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ["--disable-webgl"],
});
const errors = [];
try {
  for (const reduced of [true, false]) {
    const page = await browser.newPage({
      viewport: { width: 360, height: 740 },
      hasTouch: true,
      isMobile: true,
      offline: true,
      reducedMotion: reduced ? "reduce" : "no-preference",
    });
    page.setDefaultTimeout(8000);
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (r) => {
      if (/^https?:/.test(r.url())) errors.push(r.url());
    });
    if (!reduced)
      await page.addInitScript(() =>
        Object.defineProperty(window, "localStorage", {
          get() {
            throw new DOMException("denied", "SecurityError");
          },
        }),
      );
    const el = (s) => page.locator(s);
    const tap = async (name) =>
      page.getByRole("button", { name, exact: true }).tap();
    const step = async (n) => el('.es[data-pose="' + n + '"]').waitFor();
    await page.goto(url);
    await step(0);
    await page.evaluate(() => document.fonts.ready);
    const direct = el(".es-direct:visible");
    const bounds = await direct.boundingBox();
    assert.ok(bounds.y + bounds.height <= 740);
    await direct.tap();
    await step(4);
    assert.match(await el(".es-answer").innerText(), /output of one neuron/);
    await tap("Still a 9");
    assert.match(await el(".es-answer").innerText(), /picks 5/);
    await tap("Fix the two-square guess");
    await step(5);
    const dial = el("#es-strength");
    await dial.press("End");
    // Start scrolling on the graph. The native range must not take this as a tap.
    await dial.evaluate((e) =>
      e.scrollIntoView({ block: "center", behavior: "instant" }),
    );
    await page.waitForTimeout(140);
    const rect = await dial.boundingBox();
    const session = await page.context().newCDPSession(page);
    const swipe = async (type, dx, dy) =>
      session.send("Input.dispatchTouchEvent", {
        type,
        touchPoints:
          type === "touchEnd"
            ? []
            : [
                {
                  x: rect.x + rect.width * 0.18 + dx,
                  y: rect.y + rect.height / 2 + dy,
                  id: 1,
                },
              ],
      });
    const y = await page.evaluate(() => scrollY);
    await swipe("touchStart", 0, 0);
    for (let i = 1; i <= 6; i++) await swipe("touchMove", 1, -i * 19);
    await swipe("touchEnd", 0, 0);
    await page.waitForFunction((top) => scrollY > top + 25, y);
    assert.equal(
      await dial.inputValue(),
      "100",
      "vertical swipe changed the signal",
    );
    await session.detach();
    // A tap during an inertial scroll only stops the scroll on touchscreens.
    await page.evaluate(async () => {
      let last = -1,
        stable = 0;
      while (stable < 4) {
        await new Promise((r) => requestAnimationFrame(r));
        stable = scrollY === last ? stable + 1 : 0;
        last = scrollY;
      }
    });
    await el(".es-draw").tap();
    await step(6);
    await tap("Use sample 9");
    await tap("Cover part of it");
    await tap("Find smallest cover");
    await el(".es-findings").waitFor();
    assert.equal(await el(".es-own b").innerText(), "2");
    const scroll = await page.evaluate(() => scrollY);
    await el(".es-nav a:not(.brand)").tap();
    await el(".ds-hub").waitFor();
    await el('.ds-directory a[href="#digits"]').tap();
    await el(".dg:visible").waitFor();
    assert.equal(
      await el(".score b").innerText(),
      "9",
      "only original strokes enter Digits",
    );
    await page.goBack();
    await el(".ds-hub").waitFor();
    await page.goBack();
    await step(6);
    await page.waitForFunction((y) => Math.abs(scrollY - y) < 40, scroll);
    assert.equal(await el(".es-own b").innerText(), "2");
    await el(".es-nav a:not(.brand)").tap();
    await page.getByRole("link", { name: "Replay intro" }).tap();
    await step(0);
    assert.equal(await dial.inputValue(), "0");
    await el(".es-direct:visible").tap();
    await step(4);
    assert.equal(await el(".es-story .es-pair").count(), 0);
    await el(".es-draw").tap();
    await step(6);
    assert.equal(await el(".es-own b").innerText(), "2");
    await page.goto(url);
    await page.reload();
    await el(reduced ? ".ds-hub" : ".es-lead").waitFor();
    assert.equal(await el(".es-findings").count(), 0);
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
    );
    await page.close();
    console.log(
      "First visit, shortcuts, touch scroll, ink handoff, Back, replay and reload passed with " +
        (reduced ? "reduced motion" : "storage denied"),
    );
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
