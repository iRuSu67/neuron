// Standalone production file. No app hooks or access to the browser's model.
import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { bindModel, raster } from "../src/inference.ts";
import { score } from "../src/brain/network.ts";
import samples from "../training/paths.json" with { type: "json" };

const preview = process.env.STORY_PREVIEW;
const url =
  pathToFileURL(resolve(preview || "dist/index.html")).href +
  (preview ? "" : "#story");
const model = bindModel(
  (await WebAssembly.instantiate(readFileSync("src/neuron.wasm"))).instance,
);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ["--disable-webgl"],
});
const errors = [];
const nav = {
  "digits/retrain/9/2/0": ".rt-strip canvas",
  digits: ".dg",
  training: ".pgTeach",
  brain: ".brain-page",
  academy: ".ac",
  circuit: ".pgRace",
  arena: ".arena-page",
  explore: ".ds-hub",
};

async function visit(width, height) {
  const touch = width <= 844;
  const page = await browser.newPage({
    viewport: { width, height },
    hasTouch: touch,
    isMobile: touch,
    offline: true,
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(8000);
  page.on("pageerror", (e) => errors.push(e.name));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push("console error");
  });
  page.on("request", (r) => {
    if (/^https?:/.test(r.url())) errors.push("network request");
  });
  await page.goto(url);
  const section = page.locator(".es-own-section");
  const pen = section.locator(".es-pad svg");
  const guess = section.locator(".es-own b");
  const btn = (name) => section.getByRole("button", { name, exact: true });
  const use = (target) => (touch ? target.tap() : target.press("Enter"));
  const hit = (name) => use(btn(name));
  const align = async () => {
    await section.waitFor();
    await page.evaluate(() => document.fonts.ready);
    await section.evaluate((el) =>
      window.scrollBy({
        top:
          el.getBoundingClientRect().top -
          document.querySelector(".es-head").offsetHeight,
        behavior: "instant",
      }),
    );
    await page.locator('.es[data-chapter="5"]').waitFor();
  };
  await align();
  const fits = async () => {
    assert.ok(
      await section.evaluate(
        (el) =>
          document.documentElement.scrollWidth <= innerWidth &&
          [...el.querySelectorAll("button,a,summary,.es-pad")].every((t) => {
            const r = t.getBoundingClientRect();
            return r.left >= 0 && r.right <= innerWidth;
          }),
      ),
      "layout at " + width,
    );
  };
  const storage = () =>
    page.evaluate(() => JSON.stringify([localStorage, sessionStorage]));
  // Read only the *painted* SVG geometry. Rebuild the input independently, run
  // this test's private Wasm instance on those cells and check both score labels.
  async function check(input, position) {
    const display = await pen.evaluate((svg) => {
      const values = Array(144).fill(0);
      for (const rect of svg.querySelectorAll(".es-cells rect")) {
        values[
          Math.round(rect.y.baseVal.value) * 12 +
            Math.round(rect.x.baseVal.value)
        ] = Number(rect.getAttribute("opacity"));
      }
      const paper = svg.querySelector(".es-slip rect");
      const offset = paper?.parentNode.transform.baseVal.consolidate().matrix;
      return {
        values,
        position: paper
          ? [offset.f, offset.e, paper.width.baseVal.value]
          : null,
      };
    });
    assert.deepEqual(display.position, position);
    const p = raster(input);
    const w = model.fromPixels(p, []).winner;
    if (position) {
      const [row, col, size] = position;
      p.forEach((_, i) => {
        if (
          i >= 12 * row &&
          i < 12 * (row + size) &&
          i % 12 >= col &&
          i % 12 < col + size
        )
          p[i] = 0;
      });
    }
    assert.ok(
      p.every((x, i) => x === display.values[i]),
      "every visible cell equals the masked model input",
    );
    const signal = model.fromPixels(display.values, []);
    assert.equal(
      await guess.innerText(),
      signal.blank ? "?" : String(signal.winner),
    );
    if (!signal.blank) {
      assert.ok(
        (await section.locator(".es-own").innerText()).includes(
          score(signal.layers[3][signal.winner]),
        ),
      );
      assert.ok(
        (await section.locator(".es-baseline").innerText()).includes(
          score(signal.layers[3][w]),
        ),
      );
    }
  }
  const link = async (root, dest) => {
    await use(page.locator(root + ' a[href="#' + dest + '"]'));
    await page
      .locator(nav[dest] + ":visible")
      .first()
      .waitFor();
    assert.equal(new URL(page.url()).hash, "#" + dest);
  };
  return {
    page,
    section,
    pen,
    guess,
    btn,
    use,
    hit,
    check,
    align,
    fits,
    link,
    storage,
  };
}

async function workflow(width, height) {
  const {
    page,
    section,
    pen,
    guess,
    btn,
    use,
    hit,
    check,
    fits,
    link,
    storage,
  } = await visit(width, height);
  const prior = await storage();
  assert.equal(await guess.innerText(), "?");
  assert.equal(await btn("Cover part of it").isDisabled(), true);
  const start = await pen.boundingBox();
  await hit("Use sample 9");
  const saved = await pen.innerHTML();
  assert.equal(await guess.innerText(), "9");
  assert.equal(await btn("Wrong guess?").getAttribute("aria-pressed"), "false");
  assert.deepEqual(await pen.boundingBox(), start);
  await hit("Cover part of it");
  const box = await pen.boundingBox();
  assert.equal(box.width, start.width);
  assert.equal(box.x, start.x);
  assert.equal(box.y, start.y);
  await check(samples[9], [4, 5, 4]);
  assert.match(
    await section.locator(".es-baseline").innerText(),
    /Score for 9/,
  );
  await hit("Size hint only");
  await section.locator(".es-findings").waitFor();
  assert.equal(await section.locator(".es-spot").count(), 0);
  assert.match(await section.locator(".es-findings").innerText(), /5 × 5/);
  await check(samples[9], [4, 5, 4]);
  await hit("Larger square");
  await check(samples[9], [4, 5, 5]);
  await section.getByText(/matched the minimum/).waitFor();
  assert.doesNotMatch(
    await section.locator(".es-findings").innerText(),
    /Try that size by hand/,
  );
  await hit("Compare placements");
  await check(samples[9], [4, 4, 5]);
  assert.equal(await section.locator(".es-spot").count(), 2);
  const comparison = section.locator(".es-spot").nth(1);
  await use(comparison);
  assert.equal(await guess.innerText(), "9");
  assert.equal(await section.locator(".es-scale span").innerText(), "5 × 5");
  assert.equal(await comparison.getAttribute("aria-pressed"), "true");
  await hit("Undo reveal");
  await check(samples[9], [4, 5, 5]);
  await hit("Uncover");
  await check(samples[9], null);
  await hit("Put back");
  await check(samples[9], [4, 5, 5]);
  await hit("Compare placements");
  await use(section.locator(".es-proof summary"));
  await fits();
  const proof = section.locator(".es-proof tbody tr");
  assert.equal(await proof.count(), 5);
  assert.deepEqual(await proof.last().locator("td").allTextContents(), [
    "63",
    "13",
  ]);
  assert.match(await section.locator(".es-proof summary").innerText(), /367/);
  const map = section.locator(".es-chart");
  await map.waitFor();
  assert.equal(await map.locator("button").count(), 63);
  assert.equal(await map.locator('[data-flip="true"]').count(), 13);
  await use(map.locator('[data-spot="4"]'));
  await check(samples[9], [0, 4, 5]);
  await map.locator('[data-spot="4"]').press("ArrowLeft");
  await check(samples[9], [0, 3, 5]);
  if (width === 1440) {
    const last = map.locator('[data-spot="59"]');
    await last.press("Enter");
    await page.keyboard.press("Tab");
    await section
      .locator(".es-edit")
      .evaluate((el) => el.scrollIntoView({ block: "center" }));
    assert.ok(
      await section.evaluate(
        (el) =>
          el.querySelector(".es-work").getBoundingClientRect().bottom <=
          el.querySelector(".es-inspect").getBoundingClientRect().top,
      ),
      "paper clears footer at end of proof",
    );
    await page.keyboard.press("Shift+Tab");
    for (let step = 0; step < 7; step++) await page.keyboard.press("ArrowUp");
    assert.ok(
      await map
        .locator('[data-spot="3"]')
        .evaluate(
          (el) =>
            el.matches(":focus-visible") &&
            el.getBoundingClientRect().top >=
              document.querySelector(".es-head").getBoundingClientRect()
                .bottom +
                3,
        ),
      "focused spot clears sticky header",
    );
  }
  await use(map.locator('[data-spot="36"]'));
  await check(samples[9], [4, 4, 5]);
  // Keep the full proof open across a Digits round trip.
  assert.equal(await storage(), prior);
  assert.equal(page.url(), url);
  if (width === 1440 || width === 390) {
    const inspect = section.locator(".es-inspect a");
    await inspect.scrollIntoViewIfNeeded();
    const y = await page.evaluate(() => scrollY);
    await link(".es-inspect", "digits");
    assert.equal(await page.locator(".dg .score b").innerText(), "9");
    assert.equal(await page.locator(".dg .pad svg").innerHTML(), saved);
    await page.getByRole("button", { name: "Mute", exact: true }).click();
    assert.match(await page.locator(".dg-note").innerText(), /1 of 48 off/);
    await page.goBack();
    await section.waitFor();
    await page.waitForFunction((y) => Math.abs(scrollY - y) < 2, y);
    await check(samples[9], [4, 4, 5]);
    assert.equal(await proof.count(), 5);
    await link(".es-inspect", "digits");
    assert.match(await page.locator(".dg-note").innerText(), /1 of 48 off/);
    await page.goBack();
    await section.waitFor();
  }
  const edit = btn("Back to drawing");
  await edit.evaluate((el) => el.scrollIntoView({ block: "center" }));
  if (width === 1440) await edit.click();
  else await hit("Back to drawing");
  assert.equal(await pen.innerHTML(), saved);
  assert.ok(
    await pen.evaluate((el) => {
      const box = el.getBoundingClientRect();
      return (
        box.top >=
          document.querySelector(".es-head").getBoundingClientRect().bottom &&
        box.bottom <= innerHeight
      );
    }),
    "drawing in view after leaving expanded proof",
  );
  await hit("Wrong guess?");
  assert.match(await section.locator(".es-notice").innerText(), /missed/);
  await hit("Clear");
  assert.equal(await guess.innerText(), "?");
  await hit("Undo");
  assert.equal(await pen.innerHTML(), saved);
  await hit("Cover part of it");
  assert.equal(await section.locator(".es-findings").count(), 0);
  await hit("Find smallest cover");
  await section.locator(".es-cover-pair").waitFor();
  await check(samples[9], [4, 4, 5]);
  await page.locator(".es-nav .themeToggle").click();
  await page.locator('[data-theme="night"]').waitFor();
  await page.addStyleTag({
    content:
      ".es-own-section :is(p,button:not([data-spot]),a,summary,.es-notice,.es-byhand){font-size:1.3em!important}",
  });
  await fits();
  await page.reload();
  await section.waitFor();
  assert.equal(await guess.innerText(), "?");
  assert.equal(await section.locator(".es-findings").count(), 0);
  await page.close();
  console.log(
    "Offline cover, proof, restore and layout passed at " +
      width +
      " × " +
      height,
  );
}

async function routes() {
  const { page, section, link, hit, check } = await visit(1280, 720);
  await hit("Use sample 9");
  await hit("Cover part of it");
  for (const dest of [
    "digits/retrain/9/2/0",
    "academy",
    "training",
    "circuit",
  ]) {
    await link(".es-links", dest);
    await page.goBack();
    await section.waitFor();
    await check(samples[9], [4, 5, 4]);
  }
  await link(".es-links", "explore");
  assert.equal(await page.locator(".ds-directory a").count(), 6);
  for (const dest of [
    "training",
    "circuit",
    "academy",
    "digits",
    "brain",
    "arena",
  ]) {
    await link(".ds-directory", dest);
    await page.goBack();
    await page.locator(".ds-hub").waitFor();
  }
  await page.close();
  console.log(
    "Built-in retraining, cars, puzzles and six Explore routes passed",
  );
}

// Long-lived contacts use the browser's real touch input path, including
// touchcancel and rotation. Moving back onto the pad must not bridge a gap.
async function fingers() {
  const { page, section, pen, guess, hit, align, check, btn } = await visit(
    390,
    844,
  );
  const input = await page.context().newCDPSession(page);
  const touch = async (type, x, y) =>
    input.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: x === undefined ? [] : [{ x, y, id: 1 }],
    });
  const { x, y, width } = await pen.boundingBox();
  const a = x + width * 0.3,
    b = y + width * 0.3;
  await touch("touchStart", a, b);
  await touch("touchMove", a + 30, b + 25);
  await touch("touchCancel");
  await page.waitForFunction(() => !document.querySelector(".es-pad polyline"));
  assert.equal(await guess.innerText(), "?");
  assert.equal(await btn("Undo").isDisabled(), true);
  await touch("touchStart", a, b);
  await touch("touchMove", a + 30, b + 20);
  await touch("touchMove", x - 10, b + 30);
  await touch("touchMove", a + 90, b + 65);
  await touch("touchEnd");
  assert.ok(
    await pen.evaluate((svg) =>
      [...svg.querySelector("polyline").points].every((pt) => pt.x < 7),
    ),
  );
  await hit("Clear");
  await touch("touchStart", a, b);
  await touch("touchMove", a, b + 40);
  await page.setViewportSize({ width: 844, height: 390 });
  await align();
  await touch("touchMove", 490, 238);
  await touch("touchEnd");
  assert.ok(
    await pen.evaluate((svg) =>
      [...svg.querySelectorAll("polyline")].every((l) =>
        [...l.points].every((p) => p.x < 4),
      ),
    ),
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await align();
  await hit("Use sample 9");
  await hit("Cover part of it");
  const grid = await pen.boundingBox();
  const cx = grid.x + (grid.width * 7) / 12,
    cy = grid.y + grid.width / 2;
  await touch("touchStart", cx, cy);
  await touch("touchMove", cx + grid.width / 6, cy);
  await page.waitForFunction(
    () =>
      document.querySelector(".es-table .es-slip").getAttribute("transform") ===
      "translate(7 4)",
  );
  await touch("touchCancel");
  await check(samples[9], [4, 5, 4]);
  await touch("touchStart", cx, cy);
  await touch("touchMove", cx - grid.width / 4, cy);
  await touch("touchEnd");
  await check(samples[9], [4, 2, 4]);
  await page.touchscreen.tap(grid.x + 7, grid.y + 8);
  await check(samples[9], [0, 0, 4]);
  await hit("Larger square");
  await check(samples[9], [0, 0, 5]);
  await hit("Smaller square");
  await check(samples[9], [0, 0, 4]);
  await page.setViewportSize({ width: 844, height: 390 });
  await align();
  await check(samples[9], [0, 0, 4]);
  assert.equal(await section.locator("button:focus-visible").count(), 0);
  await page.close();
  console.log("Touch exit, cancellation, single tap, drag and rotation passed");
}

async function keyboard() {
  const { page, pen, check, hit, section } = await visit(1280, 720);
  const sheet = section.locator(".es-pad");
  await sheet.press("Space");
  for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Space");
  assert.ok(
    await pen.evaluate(
      (svg) => svg.querySelector("polyline").points.length === 7,
    ),
  );
  await hit("Cover part of it");
  await hit("Back to drawing");
  assert.ok(await sheet.evaluate((el) => el.matches(":focus-visible")));
  await hit("Undo");
  assert.equal(await pen.locator("polyline").count(), 0);
  await hit("Use sample 9");
  await hit("Cover part of it");
  assert.ok(await pen.evaluate((el) => el.matches(":focus-visible")));
  await page.keyboard.press("ArrowLeft");
  await check(samples[9], [4, 4, 4]);
  await page.keyboard.press("=");
  await check(samples[9], [4, 4, 5]);
  await page.keyboard.press("Space");
  await check(samples[9], null);
  await page.keyboard.press("Space");
  for (let i = 0; i < 9; i++) await page.keyboard.press("=");
  assert.equal(await section.locator(".es-scale span").innerText(), "11 × 11");
  assert.match(await section.locator(".es-notice").innerText(), /Too much/);
  assert.match(await section.locator(".es-byhand").innerText(), /5 × 5/);
  for (let i = 0; i < 12; i++) await page.keyboard.press("-");
  assert.equal(await section.locator(".es-scale span").innerText(), "1 × 1");
  await hit("Find smallest cover");
  await section.locator(".es-cover-pair").waitFor();
  await check(samples[9], [4, 4, 5]);
  await page.close();
  console.log("Keyboard focus, nudging, size bounds and reversal passed");
}

async function drawings() {
  const { page, pen, hit, guess, section, btn } = await visit(1280, 720);
  const draw = async (points) => {
    const b = await pen.boundingBox();
    const go = ([x, y]) =>
      page.mouse.move(b.x + (b.width * x) / 12, b.y + (b.height * y) / 12);
    await go(points[0]);
    await page.mouse.down();
    for (const pt of points.slice(1)) await go(pt);
    await page.mouse.up();
  };
  await draw([
    [1, 1],
    [1, 3.5],
  ]);
  await hit("Cover part of it");
  await hit("Find smallest cover");
  await section.locator(".es-findings").waitFor();
  assert.match(
    await section.locator(".es-findings").innerText(),
    /No cover qualifies/,
  );
  await hit("Back to drawing");
  await hit("Clear");
  await draw([
    [5, 1],
    [5, 5],
  ]);
  await hit("Cover part of it");
  await hit("Find smallest cover");
  await section.locator(".es-findings").waitFor();
  assert.match(
    await section.locator(".es-findings").innerText(),
    /Still 1 in all 60 tests/,
  );
  assert.equal(await section.locator(".es-spot").count(), 1);
  await hit("Back to drawing");
  await hit("Clear");
  await draw(samples[5][0]);
  assert.equal(await guess.innerText(), "5");
  const saved = await pen.innerHTML();
  await hit("Use sample 9");
  await hit("Undo");
  assert.equal(await pen.innerHTML(), saved);
  await hit("Cover part of it");
  // Interrupt a real scheduled search between its first UI response and finish.
  await section.evaluate(async (el) => {
    el.querySelector(".es-action").click();
    await Promise.resolve();
    if (!el.querySelector(".es-action:disabled"))
      throw Error("Search did not start");
    el.querySelector(".es-edit").click();
  });
  await hit("Clear");
  await hit("Use sample 9");
  await hit("Cover part of it");
  await page.evaluate(
    () =>
      new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
  );
  assert.equal(await section.locator(".es-findings").count(), 0);
  await hit("Back to drawing");
  await hit("Undo");
  await hit("Undo");
  assert.equal(await pen.innerHTML(), saved);
  await hit("Cover part of it");
  await hit("Find smallest cover");
  await section.locator(".es-cover-pair").waitFor();
  assert.equal(await guess.innerText(), "3");
  assert.equal(await section.locator(".es-scale span").innerText(), "3 × 3");
  await hit("Back to drawing");
  await draw([
    [1, 1],
    [1, 5],
  ]);
  await hit("Cover part of it");
  assert.equal(await btn("Find smallest cover").isEnabled(), true);
  assert.equal(await section.locator(".es-findings").count(), 0);
  await page.close();
  console.log(
    "Two real failure cases, interruption, edit and second drawing passed",
  );
}
try {
  await fingers();
  await keyboard();
  await drawings();
  for (const [w, h] of [
    [1440, 900],
    [390, 844],
    [320, 568],
    [844, 390],
    [768, 1024],
    [1280, 720],
  ])
    await workflow(w, h);
  await routes();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
