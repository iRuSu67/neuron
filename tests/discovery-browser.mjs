// Included in npm run smoke after the production build.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const url = pathToFileURL(resolve("dist/index.html")).href;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ["--disable-webgl"],
});
const options = {
  offline: true,
  viewport: { width: 1366, height: 768 },
  reducedMotion: "reduce",
};
async function open(extra = {}) {
  const p = await browser.newPage({ ...options, ...extra });
  p.setDefaultTimeout(12000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(String(e)));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  p.on("request", (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url());
  });
  const button = (name) => p.getByRole("button", { name, exact: true });
  const link = (name) => p.getByRole("link", { name, exact: true });
  const score = async (selector, expected) => {
    await p.locator(selector).waitFor({ state: "attached" });
    assert.equal(await p.locator(selector).textContent(), expected);
  };
  const fits = async () =>
    assert.equal(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
      `Overflow on ${p.url()} at ${p.viewportSize().width}`,
    );
  const finish = async () => {
    await p.close();
    assert.deepEqual(errors, []);
  };
  return { p, button, link, score, fits, finish };
}
try {
  {
    const { p, button, link, score, fits, finish } = await open();
    await p.goto(url + "#intro");
    const guess = ".ds-evidence strong";
    await score(guess, "4");
    await button("Play signals").waitFor();
    await button("Switch off one neuron").press("Enter");
    await score(guess, "8");
    await p.keyboard.press("Space");
    await score(guess, "4");
    await button("Explore six experiments").press("Enter");
    await p.locator(".ds-hub").waitFor();
    assert.equal(await p.locator(".ds-directory a").count(), 6);
    for (const choice of await p.locator(".ds-directory a").all()) {
      await choice.focus();
      assert.ok((await choice.getAttribute("class")).includes("is-chosen"));
    }
    await p.goto(url);
    await p.reload();
    await link("Replay intro").press("Enter");
    await p.locator(".es-lead").waitFor();
    await link("6 experiments").press("Enter");
    await link("Quick demo").press("Enter");
    await button("Switch off highlighted neuron").press("Enter");
    await score(guess, "8");
    await button("Replay").press("Enter");
    await score(guess, "4");
    await link("Skip intro").press("Enter");
    await p.locator(".ds-directory a[href='#digits']").press("Enter");
    await button("Mute two neurons").press("Enter");
    await score(".score b", "3");
    await p.locator(".dg-bars .best").press("ArrowLeft");
    await p.locator('.dg-bars button[aria-pressed="true"]').waitFor();
    assert.equal(await p.locator(".dg-bars button:focus").innerText(), "2");
    await button("See signal path").press("Enter");
    await link("Trace this drawing in Atlas").press("Enter");
    await score(".bp-result strong", "3");
    await p.locator('.bp-viewport[data-renderer="Canvas"]').waitFor();
    await button("Restore 2 muted").press("Enter");
    await score(".bp-result strong", "7");
    await p.keyboard.press("g");
    await button("Play").waitFor();
    await button("Next stop").press("Enter");
    await p.waitForFunction(
      () =>
        +document.querySelector('[aria-label="Journey progress"]').value > 400,
    );
    await p.getByLabel("Journey progress").press("End");
    await button("Replay").waitFor();
    await button("Previous stop").press("Enter");
    const before = await p.locator(".bp-journey").boundingBox();
    await button("Signal math").click();
    const after = await p.locator(".bp-journey").boundingBox();
    assert.equal(Math.round(before.height), Math.round(after.height));
    await button("Finish").click();
    await button("Replay").waitFor();
    await p.keyboard.press("Escape");
    await button("Follow signal").waitFor();
    await p.keyboard.press("t");
    await button("Next stop").click();
    await p.getByText("Finding patterns", { exact: true }).waitFor();
    await button("Exit journey").click();
    await p.keyboard.press("f");
    await button("Forward").waitFor({ state: "attached" });
    await p.keyboard.press("w");
    await p.keyboard.press("r");
    await button("Inspect highlighted neuron").waitFor();
    await link("Digits").click();
    await score(".score b", "7");
    assert.match(await p.locator(".dg-note").innerText(), /0 of 48 off/);
    await button("Play animation").waitFor();
    await fits();
    await finish();
    console.log(
      "Offline keyboard, replay, persistence, transfer, reduced motion and Atlas journeys passed",
    );
  }
  {
    // Reproduce a touch sequence with no compatibility click. A cancelled
    // gesture or a swipe that returns to its starting position must not jump.
    const { p, button, finish } = await open({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    await p.goto(url + "#digits");
    const shortcut = button("See signal path");
    const focused = p.locator(".dg-next h2:focus");
    const touch = (type, y = 20) =>
      shortcut.evaluate(
        (target, { type, y }) => {
          const finger = new Touch({
            identifier: 5,
            target,
            clientX: 24,
            clientY: y,
          });
          const event = new TouchEvent(type, {
            bubbles: true,
            cancelable: true,
            changedTouches: [finger],
            touches:
              type === "touchend" || type === "touchcancel" ? [] : [finger],
          });
          target.dispatchEvent(event);
          return event.defaultPrevented;
        },
        { type, y },
      );
    await touch("touchstart");
    await touch("touchcancel");
    assert.equal(await touch("touchend"), false);
    assert.equal(await focused.count(), 0);
    await touch("touchstart");
    assert.equal(await touch("touchmove", 90), false);
    assert.equal(await touch("touchend"), false);
    assert.equal(await focused.count(), 0);
    assert.equal(await p.evaluate(() => window.scrollY), 0);
    await touch("touchstart");
    assert.equal(await touch("touchend"), true);
    await focused.waitFor();
    const rect = await focused.boundingBox();
    assert.ok(rect.y >= 0 && rect.y + rect.height <= p.viewportSize().height);
    await finish();
    console.log(
      "Digit path reacts to taps without clicks and ignores drags and cancellations",
    );
  }
  {
    const { p, button, link, score, fits, finish } = await open({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    await p.addInitScript(() =>
      Object.defineProperty(window, "localStorage", {
        get() {
          throw new DOMException("unavailable", "SecurityError");
        },
      }),
    );
    await p.goto(url + "#intro");
    await button("Switch off highlighted neuron").tap();
    await score(".ds-evidence strong", "8");
    await button("Turn it back on").tap();
    await link("Draw your own").tap();
    await score(".score b", "–");
    await button("Try the sample 7").tap();
    await score(".score b", "7");
    await button("Clear").tap();
    const pad = p.locator(".pad svg");
    await pad.scrollIntoViewIfNeeded();
    const r = await pad.boundingBox();
    const cdp = await p.context().newCDPSession(p);
    const touch = (type, points) =>
      cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points });
    const point = (x, y) => ({ x: r.x + x * r.width, y: r.y + y * r.height });
    await touch("touchStart", [point(0.16, 0.12)]);
    await touch("touchMove", [point(0.85, 0.12)]);
    await touch("touchMove", [point(0.4, 0.9)]);
    await touch("touchEnd", []);
    await score(".score b", "7");
    // A real tap immediately after drawing must focus the diagram only once.
    await button("See signal path").tap();
    await p.locator(".dg-next h2:focus").waitFor();
    const transfer = link("Trace this drawing in Atlas");
    await transfer.scrollIntoViewIfNeeded();
    await p.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        ),
    );
    await transfer.tap();
    await p.waitForURL(url + "#brain");
    await score(".bp-result strong", "7");
    const area = await p.locator(".bp-viewport").boundingBox();
    const contacts = (g) =>
      [-g, g].map((dx, id) => ({
        id,
        x: area.width / 2 + dx,
        y: area.y + area.height * 0.43,
      }));
    await touch("touchStart", contacts(30));
    await touch("touchMove", contacts(55));
    await touch("touchEnd", []);
    await p.waitForTimeout(400);
    await button("Reset view").tap();
    await button("Follow signal").tap();
    await button("Next stop").tap();
    await fits();
    await button("Exit journey").tap();
    await link("Digits").tap();
    await button("Undo stroke").tap();
    await score(".score b", "–");
    await link("Puzzles").tap();
    await p.getByLabel("Signal weight").press("End");
    for (let i = 0; i < 10; i++) await p.keyboard.press("ArrowLeft");
    await button("Check answer").tap();
    await p.getByText("Solved.", { exact: true }).waitFor();
    await button("Next lesson").tap();
    await button("4").tap();
    await fits();
    await link("Explore").tap();
    await link("Quick demo").tap();
    await p.locator(".ds-spot").waitFor();
    for (const [width, height] of [
      [320, 640],
      [375, 667],
      [820, 1080],
      [1024, 768],
      [844, 390],
      [1280, 720],
    ]) {
      await p.setViewportSize({ width, height });
      await p.evaluate(
        () =>
          new Promise((res) =>
            requestAnimationFrame(() => requestAnimationFrame(res)),
          ),
      );
      await fits();
      const spot = await p.locator(".ds-spot span").boundingBox();
      assert.ok(
        spot.x > 0 && spot.x + spot.width <= width,
        "Intro label should fit at " + width,
      );
    }
    await finish();
    console.log(
      "Offline touch, pinch, drawing, storage denial, resizing and tablet layout passed",
    );
  }
  {
    // Reach the explanation while the signal is off, including on a very
    // small screen. Check the numbers, focus return and exact Atlas state.
    const { p, button, link, score, finish } = await open({
      viewport: { width: 320, height: 640 },
      isMobile: true,
      hasTouch: true,
    });
    await p.goto(url + "#intro");
    await p.getByText("Interactive AI lab", { exact: true }).waitFor();
    await p
      .getByRole("heading", { name: "How does AI read handwriting?" })
      .waitFor();
    await button("Play signals").tap();
    await button("Pause signals").tap();
    const lines = p.locator(".ds-paper polyline");
    const ink = await lines.evaluateAll((strokes) =>
      strokes.map((s) => s.getAttribute("points")),
    );
    const pos = await button("Switch off one neuron").boundingBox();
    await button("Switch off one neuron").tap();
    await score(".ds-evidence strong", "8");
    assert.deepEqual(
      await lines.evaluateAll((strokes) =>
        strokes.map((s) => s.getAttribute("points")),
      ),
      ink,
    );
    const restore = await button("Turn it back on").boundingBox();
    assert.ok(
      Math.abs(pos.y - restore.y) < 2,
      "Keep the restore action under the same finger",
    );
    await button("How it works").tap();
    const pairs = p.locator(".ds-score-pair");
    await pairs.last().waitFor();
    assert.equal(await pairs.count(), 2);
    assert.deepEqual(
      await p.locator(".ds-reading span:last-child").allTextContents(),
      [">99.9%", "<0.1%", "14.4%", "85.6%"],
    );
    const fits = await pairs.evaluateAll((groups) =>
      groups.every((g) => {
        const r = g.getBoundingClientRect();
        const bounds = g.closest("dialog").getBoundingClientRect();
        return (
          r.top >= bounds.top &&
          r.bottom <= bounds.bottom &&
          r.left >= bounds.left &&
          r.right <= bounds.right
        );
      }),
    );
    assert.ok(fits, "Both scores must be visible together");
    await p.keyboard.press("Escape");
    await p.getByRole("dialog").waitFor({ state: "hidden" });
    await button("Why did the AI guess 8?").tap();
    await link("Inspect this drawing in 3D").tap();
    await button("Restore 1 muted").waitFor();
    assert.match(await p.locator(".bp-count").innerText(), /From intro/);
    await score(".bp-result strong", "8");
    await button("Restore 1 muted").tap();
    await score(".bp-result strong", "4");
    await finish();
    console.log(
      "Opening keeps the drawing fixed, compares both scores and transfers the switch to Atlas",
    );
  }
  {
    const { p, button, link, finish } = await open();
    await p.goto(url + "#explore");
    assert.equal(await p.locator(".ds-directory h2").count(), 2);
    for (const slug of [
      "digits",
      "brain",
      "academy",
      "training",
      "circuit",
      "arena",
    ]) {
      await p.locator('.ds-directory a[href="#' + slug + '"]').press("Enter");
      await button("Field guide").press("Enter");
      const dialog = p.getByRole("dialog");
      await dialog.waitFor();
      assert.ok((await dialog.innerText()).trim().length > 100);
      await p.keyboard.press("Escape");
      await dialog.waitFor({ state: "hidden" });
      assert.ok(
        await button("Field guide").evaluate(
          (el) => el === document.activeElement,
        ),
      );
      await link("Explore").press("Enter");
    }
    await finish();
    console.log(
      "Each experiment opens a keyboard-accessible guide and returns to the index",
    );
  }
} finally {
  await browser.close();
}
