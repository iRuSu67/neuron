// Run directly after npm run build. File-only, including the inline worker.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { standard } from "../src/discovery/retrain/recipe.ts";

const url = new URL("../dist/index.html", import.meta.url).href;
assert.deepEqual(readdirSync(new URL("../dist", import.meta.url)), [
  "index.html",
]);
const expected = JSON.parse(
  execFileSync(process.execPath, ["scripts/retrain.mjs", "--json"], {
    encoding: "utf8",
  }),
);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ["--disable-webgl"],
});
const errors = [];
const sizes = [
  [320, 640],
  [390, 844],
  [768, 1024],
  [1366, 768],
  [1440, 900],
];
const button = (p, name) => p.getByRole("button", { name, exact: true });
const link = (p, name) => p.getByRole("link", { name, exact: true });
const primary = (p) => p.locator(".rt-primary:visible");
const pass = (p) => p.getByRole("slider", { name: "Review a recorded pass" });
const cursor = async (p) => Number(await pass(p).inputValue());
const ready = (p) => p.locator(".rt-strip canvas:visible").first().waitFor();
const atLeast = (p, n) =>
  p.waitForFunction(
    (n) => +document.querySelector(".rt-controls input")?.value >= n,
    n,
  );
const answers = (p) => p.locator(".rt-guess b").allTextContents();
const mapGuesses = (p) => p.locator(".pos-score b").allInnerTexts();
const entered = async (p, hash) => {
  await p.goto(url + hash);
  await p.locator("main:visible").first().waitFor();
  await p.evaluate(() => document.fonts.ready);
};

async function fresh({ local = false, touch = false, slow = false } = {}) {
  const p = await browser.newPage({
    offline: true,
    hasTouch: touch,
    isMobile: touch,
    viewport: { width: touch ? 390 : 1366, height: touch ? 844 : 768 },
    reducedMotion: touch ? "reduce" : "no-preference",
  });
  p.setDefaultTimeout(20000);
  p.on("pageerror", (e) => errors.push(String(e)));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  p.on("request", (r) => {
    if (!/^(file:|blob:|data:)/.test(r.url())) errors.push(r.url());
  });
  if (slow) {
    const c = await p.context().newCDPSession(p);
    await c.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  }
  if (local)
    await p.addInitScript(() => {
      window.Worker = undefined;
    });
  else
    await p.addInitScript(() => {
      // Keep genuine old messages for delayed delivery across cancel and restart.
      const Native = window.Worker;
      window.Worker = class extends Native {
        constructor(...args) {
          super(...args);
          window.lastWorker = this;
          this.addEventListener("message", (e) => {
            if (e.data.kind === "frame") window.oldFrame = e.data;
            if (e.data.kind === "result") window.oldResult = e.data;
          });
        }
      };
    });
  return p;
}
async function layout(p, checkPrimary = true) {
  const shape = await p.evaluate(async (check) => {
    await new Promise((done) =>
      requestAnimationFrame(() => requestAnimationFrame(done)),
    );
    if (document.documentElement.scrollWidth > innerWidth)
      return "horizontal overflow";
    if (check) {
      const el = document.querySelector(".rt-primary");
      const b = el.getBoundingClientRect();
      if (
        b.bottom > innerHeight + 1 ||
        b.top < 0 ||
        !el.contains(
          document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2),
        )
      )
        return "primary at " + b.bottom;
    }
    return "ok";
  }, checkPrimary);
  assert.equal(shape, "ok", JSON.stringify(p.viewportSize()) + " " + shape);
}
async function download(p) {
  const pending = p.waitForEvent("download");
  await button(p, "Export results JSON").click();
  const d = await pending;
  assert.equal(d.suggestedFilename(), "neuron-comparison.json");
  const text = readFileSync(await d.path(), "utf8");
  assert.ok(text.length < 150000);
  return JSON.parse(text);
}
async function hidden(p, value) {
  // Headless Chromium keeps background pages visible. Exercise the browser's
  // visibilitychange handler with the corresponding document flag.
  await p.evaluate((value) => {
    Object.defineProperty(document, "hidden", { configurable: true, value });
    document.dispatchEvent(new Event("visibilitychange"));
  }, value);
}
async function desktop() {
  const p = await fresh();
  await entered(p, "#digits/shift/9/2/0");
  assert.deepEqual(await mapGuesses(p), ["9", "5"]);
  assert.equal(p.workers().length, 0);
  const train = link(p, "Train a copy");
  await train.press("Enter");
  await ready(p);
  assert.equal(new URL(p.url()).hash, standard.source);
  assert.equal(p.workers().length, 1);
  assert.ok(p.workers()[0].url().startsWith("blob:"));
  assert.equal(await p.locator("nav a").count(), 6);
  assert.equal(
    await p.locator("nav a[aria-current=page]").getAttribute("href"),
    "#digits",
  );
  assert.equal(
    await p.getByRole("img", { name: /Raw 9, 2 px right/ }).count(),
    1,
  );
  assert.equal(await cursor(p), 0);
  assert.deepEqual(await answers(p), ["5", "5", "5"]);
  for (const [width, height] of sizes) {
    await p.setViewportSize({ width, height });
    await layout(p);
  }
  await link(p, "Back to position map").focus();
  await p.keyboard.press("Tab");
  assert.ok(await primary(p).evaluate((b) => b === document.activeElement));
  await p.keyboard.press("Enter");
  await atLeast(p, 2);
  await p.keyboard.press("Space");
  const n = await cursor(p);
  await p.waitForTimeout(330);
  assert.equal(await cursor(p), n);
  await p.keyboard.press("Tab");
  assert.ok(
    await button(p, "One pass").evaluate((b) => b === document.activeElement),
  );
  await p.keyboard.press("Enter");
  await atLeast(p, n + 1);
  assert.equal(await cursor(p), n + 1);
  await button(p, "Resume training").press("Enter");
  await atLeast(p, n + 3);
  await hidden(p, true);
  const stopped = await cursor(p);
  await p.waitForTimeout(500);
  await hidden(p, false);
  await p.waitForTimeout(280);
  assert.equal(await cursor(p), stopped);
  await button(p, "Resume training").click();
  await atLeast(p, stopped + 1);
  await link(p, "Train").click();
  await p.getByRole("heading", { name: "Training lab" }).waitFor();
  const navPass = await p.locator(".rt-controls input").inputValue();
  await p.waitForTimeout(450);
  await p.goBack();
  await ready(p);
  assert.equal(await cursor(p), Number(navPass));
  await button(p, "Resume training").click();
  await button(p, "Test on fresh digits").waitFor();
  const expectedGuesses = [
    "5",
    ...["usual", "shifted"].map((k) =>
      String(expected.checkpoints.at(-1)[k].guess),
    ),
  ];
  assert.deepEqual(await answers(p), expectedGuesses);
  const first = expected.checkpoints.find((f) => f.shifted.guess !== 5).pass;
  await button(p, "First change · pass " + first).click();
  assert.equal(await cursor(p), first);
  await pass(p).press("ArrowRight");
  assert.equal(await cursor(p), first + 1);
  await pass(p).press("ArrowLeft");
  await button(p, "Replay passes").click();
  await atLeast(p, 24);
  assert.deepEqual(await answers(p), expectedGuesses);
  await button(p, "Test on fresh digits").press("Enter");
  const fix = button(p, "See a fix"),
    regress = button(p, "See a regression");
  await regress.waitFor();
  assert.ok(
    await p
      .locator(".rt-results")
      .evaluate((el) => document.activeElement === el),
  );
  await fix.press("Enter");
  const trial = expected.test.rows.find(
    (r) => (r.x || r.y) && r.usual !== r.label && r.shifted === r.label,
  );
  assert.deepEqual(
    await p.locator(".rt-answers b").allTextContents(),
    [trial.original, trial.usual, trial.shifted].map(String),
  );
  await regress.press("Space");
  assert.match(await p.locator(".rt-case").innerText(), /Regression/);
  await button(p, "All ink kept").click();
  assert.match(
    await p.locator(".rt-case h3").innerText(),
    /^Regression · It’s a [0-9]$/,
  );
  assert.match(await p.locator(".rt-case p").innerText(), /· All ink kept$/);
  await button(p, "Next case").click();
  await button(p, "In place").click();
  assert.ok(await button(p, "0 fixes").isDisabled());
  assert.deepEqual(await download(p), expected);
  await link(p, "Back to position map").press("Enter");
  await p.locator(".pos-total").waitFor();
  assert.equal(new URL(p.url()).hash, "#digits/shift/9/2/0");
  assert.deepEqual(await mapGuesses(p), ["9", "5"]);
  await p.goBack();
  await ready(p);
  await button(p, "Reset").click();
  await ready(p);
  // Stale frame and result from a prior run, delivered through the new worker.
  await p.evaluate(() => {
    if (!window.oldResult || !window.oldFrame)
      throw Error("Missing delayed messages");
    for (const data of [window.oldFrame, window.oldResult])
      window.lastWorker.dispatchEvent(new MessageEvent("message", { data }));
  });
  assert.equal(await cursor(p), 0);
  assert.equal(await p.locator(".rt-results").count(), 0);
  assert.deepEqual(await answers(p), ["5", "5", "5"]);
  await p.getByText("Copy or rerun this recipe").click();
  const text = p.getByLabel("Recipe JSON");
  assert.deepEqual(JSON.parse(await text.inputValue()), expected.recipe);
  await text.fill('{"prediction":9}');
  await button(p, "Rerun recipe").click();
  await p.getByRole("alert").waitFor();
  assert.equal(await cursor(p), 0);
  await text.fill(JSON.stringify(expected.recipe));
  await button(p, "Rerun recipe").click();
  await button(p, "Test on fresh digits").click();
  assert.deepEqual(await download(p), expected);
  await p.close();
  console.log(
    "Inline worker, keyboard, full journey, pause, rewind, tab visibility event, Back, stale replies and exact CLI replay passed.",
  );
}

async function mobile() {
  const p = await fresh({ touch: true });
  await entered(p, "#digits/shift/6/-3/-1/centered");
  assert.deepEqual(await mapGuesses(p), ["6", "5"]);
  await button(p, "Use dark theme").tap();
  await link(p, "Train a copy").tap();
  await ready(p);
  assert.equal(new URL(p.url()).hash, "#digits/retrain/6/-3/-1/centered");
  assert.deepEqual(await answers(p), ["6", "6", "6"]);
  assert.match(await p.locator(".rt-centering").innerText(), /map read 5/);
  for (const [width, height] of sizes) {
    await p.setViewportSize({ width, height });
    await layout(p);
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await button(p, "Train both").tap();
  await atLeast(p, 2);
  await p.setViewportSize({ width: 844, height: 390 });
  await layout(p, false);
  await p.setViewportSize({ width: 390, height: 844 });
  await button(p, "Pause").tap();
  await p.locator(".rt-ribbon").last().locator("span").nth(1).tap();
  assert.equal(await cursor(p), 1);
  await button(p, "Train from here · replace later passes").tap();
  await atLeast(p, 3);
  await button(p, "Reset").tap();
  await ready(p);
  assert.equal(await cursor(p), 0);
  await button(p, "0 px").tap();
  await button(p, "Reset & train both").tap();
  await button(p, "Test on fresh digits").tap();
  await button(p, "0 regressions").waitFor();
  const result = await download(p);
  assert.equal(result.recipe.radius, 0);
  assert.equal(
    result.test.totals.moved.usual,
    result.test.totals.moved.shifted,
  );
  assert.equal(result.test.totals.moved.fixes, 0);
  await p.getByText("Results by digit & type of move").tap();
  await p.setViewportSize({ width: 320, height: 640 });
  await layout(p, false);
  await link(p, "Back to position map").tap();
  await p.locator(".pos-total").waitFor();
  assert.equal(new URL(p.url()).hash, "#digits/shift/6/-3/-1/centered");
  assert.deepEqual(await mapGuesses(p), ["6", "5"]);
  await link(p, "Digit lab").tap();
  await button(p, "Mute two neurons").tap();
  await p.locator('a[href="#digits/shift/current"]').tap();
  await p.locator(".pos-total").waitFor();
  assert.equal(await p.locator(".rt-link").count(), 0);
  await p.locator(".xr-launch").tap();
  await p.locator(".xr-slider input").press("ArrowUp");
  assert.equal(await p.locator(".xr-train").count(), 0);
  await button(p, "Close signal view").tap();
  await p.locator(".pos-heading select").selectOption("9");
  await link(p, "Train a copy").tap();
  await ready(p);
  await link(p, "Digits").tap();
  await p.locator(".dg .pad svg:visible").waitFor();
  assert.equal(await p.locator(".dg .score b").innerText(), "3");
  await link(p, "Atlas").tap();
  await p.locator(".bp-result:visible").waitFor();
  assert.equal(await p.locator(".bp-result strong").innerText(), "3");
  await link(p, "Digits").tap();
  await p.locator(".dg .pad svg:visible").waitFor();
  const guide = button(p, "Field guide");
  await guide.press("Enter");
  await p.getByRole("dialog").waitFor();
  await p.keyboard.press("Escape");
  await p.getByRole("dialog").waitFor({ state: "hidden" });
  assert.ok(await guide.evaluate((el) => document.activeElement === el));
  await p.close();
  console.log(
    "Dark theme, touch, rotation, rewind branch, zero control, centered 6, private input, Atlas, Digits and guide focus passed.",
  );
}

async function stress(local) {
  const p = await fresh({ local, slow: true });
  await entered(p, "#digits/retrain");
  await primary(p).waitFor();
  await p.evaluate(() => {
    const train = document.querySelector(".rt-primary");
    train.click();
    train.click();
  });
  await button(p, "Reset").click();
  await ready(p);
  assert.equal(await cursor(p), 0);
  for (let i = 0; i < 3; i++) {
    await button(p, "Train both").click();
    await atLeast(p, 1);
    await button(p, "Reset").click();
  }
  await ready(p);
  await p.waitForTimeout(400);
  assert.equal(await cursor(p), 0);
  assert.equal(p.workers().length, local ? 0 : 1);
  await p.getByText("How do the copies learn?").click();
  assert.match(
    await p.locator(".rt-numeric").innerText(),
    local ? /shared thread/ : /worker/,
  );
  await button(p, "Train both").click();
  await atLeast(p, 2);
  const pause = await p.evaluate(
    () =>
      new Promise((resolve) => {
        const start = performance.now();
        document.querySelector(".rt-primary").click();
        requestAnimationFrame(() =>
          requestAnimationFrame(() => resolve(performance.now() - start)),
        );
      }),
  );
  const n = await cursor(p);
  await p.waitForTimeout(450);
  assert.equal(await cursor(p), n);
  console.log(
    "4x CPU, " +
      (local ? "cooperative" : "worker") +
      ", pause to second animation frame " +
      pause.toFixed(1) +
      " ms",
  );
  await button(p, "Resume training").click();
  await button(p, "Test on fresh digits").click();
  assert.deepEqual(await download(p), expected);
  await p.reload();
  await ready(p);
  assert.equal(await cursor(p), 0);
  await p.goto(url + "#digits/retrain/current");
  await p.locator(".rt-lab:visible").waitFor({ state: "hidden" });
  await p.close();
}

async function handoff() {
  const p = await fresh({ touch: true });
  await entered(p, "#explore");
  await p.locator("a.ds-position").tap();
  const grid = p.locator(".pos-grid");
  await grid.waitFor();
  await p.evaluate(() => document.fonts.ready);
  const top = () =>
    grid.evaluate((el) => el.getBoundingClientRect().top + scrollY);
  const square = (i) => grid.locator("button").nth(i);
  const select = async (i) => {
    await square(i).tap();
    assert.equal(await square(i).getAttribute("aria-pressed"), "true");
  };
  // A longer clipping caption used to push the map down an entire row.
  for (const width of [320, 390, 412]) {
    await p.setViewportSize({ width, height: 844 });
    const y = await top();
    for (const i of [69, 0, 40, 42]) {
      await select(i);
      assert.ok(
        Math.abs((await top()) - y) < 1,
        "map jumped at " +
          width +
          " after " +
          i +
          " (" +
          y +
          " to " +
          (await top()) +
          ")",
      );
    }
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.locator(".xr-launch").tap();
  await button(p, "Restore this signal").tap();
  assert.equal(await p.locator(".xr-result>b").textContent(), "9");
  await p.locator(".xr-train").tap();
  await ready(p);
  assert.equal(new URL(p.url()).hash, standard.source);
  assert.deepEqual(await answers(p), ["5", "5", "5"]);
  await button(p, "Train both").tap();
  await button(p, "Test on fresh digits").tap();
  await p.locator(".rt-results").waitFor();
  assert.deepEqual(await answers(p), ["5", "5", "9"]);
  for (const radius of [0, 3]) {
    await button(p, radius + " px").tap();
    await button(p, "Reset & train both").tap();
    await button(p, "Test on fresh digits").tap();
    await p.locator(".rt-results").waitFor();
  }
  assert.deepEqual(await p.locator(".rt-runs tbody td").allTextContents(), [
    "148",
    "400",
    "216",
    "384",
    "191",
    "237",
  ]);
  await p.setViewportSize({ width: 320, height: 640 });
  await layout(p, false);
  await p.goBack();
  await grid.waitFor();
  await button(p, "Moved intact").tap();
  await select(0);
  await button(p, "Try auto-centering").tap();
  const selected = await mapGuesses(p);
  await p.locator(".xr-launch").tap();
  await p.locator(".xr-slider input").press("ArrowUp");
  await p.locator(".xr-train").tap();
  await ready(p);
  assert.equal(new URL(p.url()).hash, "#digits/retrain/9/-4/-4/centered");
  assert.equal(await p.locator(".rt-runs").count(), 0);
  await p.goBack();
  await grid.waitFor();
  assert.equal(new URL(p.url()).hash, "#digits/shift/9/-4/-4/centered");
  assert.deepEqual(await mapGuesses(p), selected);
  assert.equal(await square(0).getAttribute("aria-pressed"), "true");
  assert.equal(
    await button(p, "Moved intact").getAttribute("aria-pressed"),
    "true",
  );
  await p.close();
  console.log(
    "Map stability, signal intervention to training, repeat tests and exact browser Back passed.",
  );
}
try {
  await handoff();
  await desktop();
  await mobile();
  await stress(false);
  await stress(true);
  assert.deepEqual(errors, []);
  console.log("All offline. No runtime, console or external request errors.");
} finally {
  await browser.close();
}
