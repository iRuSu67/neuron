// Run against the offline production file after npm run build.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";

const url = pathToFileURL(resolve("dist/index.html")).href;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ["--disable-webgl"],
});
const issues = [];
const button = (p, name) => p.getByRole("button", { name, exact: true });
const link = (p, name) => p.getByRole("link", { name, exact: true });
const ready = (p) =>
  p.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((r) =>
      requestAnimationFrame(() => requestAnimationFrame(r)),
    );
  });
async function open(route, width, height, touch = false) {
  const p = await browser.newPage({
    offline: true,
    hasTouch: touch,
    isMobile: touch,
    viewport: { width, height },
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(10000);
  p.on("pageerror", (e) => issues.push(String(e)));
  p.on("console", (m) => {
    if (m.type() === "error") issues.push(m.text());
  });
  p.on("request", (r) => {
    if (/^https?:/.test(r.url())) issues.push(r.url());
  });
  await p.addInitScript(() => {
    const clear = CanvasRenderingContext2D.prototype.clearRect;
    window.atlasPaints = 0;
    CanvasRenderingContext2D.prototype.clearRect = function (...args) {
      if (this.canvas.parentElement?.classList.contains("bp-viewport"))
        window.atlasPaints++;
      return clear.apply(this, args);
    };
  });
  await p.goto(url + "#" + route);
  await p.locator("main:visible").first().waitFor();
  await ready(p);
  return p;
}
async function reachable(locator) {
  const problem = await locator.evaluate((el) => {
    const r = el.getBoundingClientRect();
    if (document.documentElement.scrollWidth > innerWidth)
      return "horizontal overflow";
    if (
      r.top < 0 ||
      r.left < 0 ||
      r.bottom > innerHeight + 1 ||
      r.right > innerWidth + 1
    )
      return "outside viewport";
    if (
      !el.contains(
        document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2),
      )
    )
      return "covered";
    return null;
  });
  assert.equal(problem, null, locator.toString() + " " + problem);
}
const grid = (locator) =>
  locator
    .locator("rect[opacity]")
    .evaluateAll((rects) =>
      rects.map((r) => Number(r.getAttribute("opacity"))),
    );
const guess = (p) => p.locator(".score b").textContent();

async function digits() {
  const p = await open("digits", 360, 740, true);
  const tap = (name) => button(p, name).tap();
  const pair = button(p, "Mute two neurons");
  await reachable(pair);
  const origin = await pair.boundingBox();
  assert.equal(await guess(p), "7");
  await pair.tap();
  assert.equal(await guess(p), "3");
  assert.deepEqual(await button(p, "Restore pair").boundingBox(), origin);
  assert.match(await p.locator(".dg-reason").innerText(), /7 to 3/);
  await tap("Compare 01 & 16");
  const scores = await p
    .locator(".dg-comparison tbody td:last-child")
    .allTextContents();
  assert.deepEqual(scores, ["7", "7", "7", "3"]);
  await p.getByRole("switch", { name: "Signal 16" }).tap();
  assert.equal(await guess(p), "7");
  assert.match(await p.locator(".dg-reason").innerText(), /3 to 7/);
  assert.doesNotMatch(await p.locator(".dg-reason").innerText(), /Try turning/);
  await button(p, "Find neuron 16 in layer 2").waitFor();
  await tap("Why 7?");
  const expl = p.getByRole("dialog", { name: "Why 7 instead of 3?" });
  await expl.waitFor();
  await reachable(button(p, "Cover square"));
  const scoresBefore = await expl.locator(".why-score").allTextContents();
  await tap("Cover square");
  await button(p, "Put ink back").waitFor();
  await tap("Put ink back");
  assert.deepEqual(
    await expl.locator(".why-score").allTextContents(),
    scoresBefore,
  );
  await tap("Next ink square");
  await tap("Close explanation");
  assert.equal(await guess(p), "7");
  assert.match(
    await p.locator(".dg-comparison tr[aria-current]").innerText(),
    /01 off/,
  );
  await tap("Hide comparison");
  await p.getByRole("switch", { name: "Signal 16" }).tap();
  await tap("Restore pair");
  assert.equal(await guess(p), "7");
  await tap("Sample 0");
  await tap("Mute two neurons");
  assert.equal(await guess(p), "0");
  assert.match(await p.locator(".dg-reason").innerText(), /Still 0/);
  await tap("Restore pair");
  await tap("See signal path");
  await tap("Previous neuron");
  await tap("Mute");
  await tap("Mute two neurons");
  await tap("Restore pair");
  assert.match(await p.locator(".dg-note").innerText(), /1 of 48 off/);
  await tap("Reset experiment");
  await p.locator(".pad svg").tap();
  assert.match(await p.locator(".dg-reason").innerText(), /dot/);
  await tap("Undo stroke");
  assert.equal(await guess(p), "–");
  assert.equal(await p.locator(".dg-bars").count(), 0);
  await p.close();
}

async function drawing() {
  const p = await open("digits/draw", 390, 844, true);
  const pad = p.locator(".pad svg");
  const tap = (name) => button(p, name).tap();
  const cdp = await p.context().newCDPSession(p);
  const touch = (type, ...touchPoints) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
  const r = await pad.boundingBox();
  const point = (x, y, id = 1) => ({
    id,
    x: r.x + r.width * x,
    y: r.y + r.height * y,
  });
  const stroke = async (...points) => {
    await touch("touchStart", points[0]);
    for (const pt of points.slice(1)) await touch("touchMove", pt);
    await touch("touchEnd");
  };
  assert.equal(await guess(p), "–");
  assert.equal(await p.locator(".dg-bars").count(), 0);
  await touch("touchStart", point(0.1, 0.15));
  await touch("touchCancel");
  assert.equal(await guess(p), "–");
  await stroke(point(0.14, 0.14), point(1.02, 0.14));
  assert.ok(
    (await pad.locator("polyline").getAttribute("points")).includes("12,"),
  );
  await tap("Undo stroke");
  await stroke(point(0.14, 0.14), point(0.85, 0.14));
  assert.deepEqual(await pad.boundingBox(), r);
  const before = await pad.locator("polyline").getAttribute("points");
  await touch("touchStart", point(0.8, 0.15));
  await touch("touchStart", point(0.8, 0.15), point(0.25, 0.85, 2));
  await touch("touchCancel");
  assert.equal(await pad.locator("polyline").count(), 1);
  assert.equal(await pad.locator("polyline").getAttribute("points"), before);
  await stroke(point(0.82, 0.14), point(0.4, 0.91));
  await p.evaluate(() => {
    window.focusCount = 0;
    document
      .querySelector(".dg-next h2")
      .addEventListener("focus", () => window.focusCount++);
  });
  await tap("See signal path");
  await p.locator(".dg-next h2:focus").waitFor();
  assert.equal(await p.evaluate(() => window.focusCount), 1);
  assert.equal(await pad.locator("polyline").count(), 2);
  const pixels = await grid(p.locator(".dg-next svg"));
  assert.equal(pixels.length, 144);
  await tap("Test a pair");
  await tap("Mute two neurons");
  const masked = await guess(p);
  await tap("Restore pair");
  await tap("About model scores");
  await reachable(p.getByRole("dialog").getByRole("heading").first());
  await tap("Run the two-neuron experiment");
  await button(p, "Restore pair").waitFor();
  assert.equal(await guess(p), masked);
  assert.deepEqual(await grid(p.locator(".dg-next svg")), pixels);
  assert.equal(await pad.locator("polyline").count(), 2);
  await tap("See signal path");
  await link(p, "Trace this drawing in Atlas").tap();
  await p.locator(".bp-viewport[data-renderer=Canvas]").waitFor();
  assert.equal(await p.locator(".bp-result strong").innerText(), masked);
  assert.deepEqual(await grid(p.locator(".bp-input svg.bp-pixels")), pixels);
  await button(p, "Restore 2 muted").waitFor();
  await tap("Follow signal");
  await button(p, "Play").waitFor();
  await p.getByLabel("Journey progress").press("End");
  await button(p, "Replay").waitFor();
  assert.match(
    await p.locator(".bp-evidence").innerText(),
    new RegExp("Guess " + masked),
  );
  await tap("Signal math");
  assert.match(await p.locator(".bp-formula").innerText(), /×.+≈/);
  await tap("Why " + masked + "?");
  await tap("Cover square");
  await tap("Close explanation");
  await tap("Exit journey");
  await tap("Restore 2 muted");
  await link(p, "Digits").tap();
  await pad.waitFor();
  assert.match(await p.locator(".dg-note").innerText(), /0 of 48 off/);
  assert.equal(
    await guess(p),
    await p.locator(".bp-result strong").textContent(),
  );
  assert.equal(await pad.locator("polyline").count(), 2);
  await p.setViewportSize({ width: 844, height: 390 });
  await ready(p);
  await p.setViewportSize({ width: 390, height: 844 });
  await ready(p);
  assert.deepEqual(await grid(p.locator(".dg-next svg")), pixels);
  await tap("Undo stroke");
  assert.equal(await pad.locator("polyline").count(), 1);
  await button(p, "Mute two neurons").waitFor();
  await tap("Clear");
  await stroke(point(0.5, 0.1), point(0.5, 0.9));
  const drawn = await guess(p);
  await tap("Mute two neurons");
  assert.equal(await guess(p), drawn);
  assert.match(await p.locator(".dg-reason").innerText(), /Still/);
  await p.close();
}

async function atlas() {
  const p = await open("brain", 1366, 768);
  const key = (code) => p.keyboard.press(code);
  const press = (name) => button(p, name).press("Enter");
  await p.locator(".bp-viewport[data-renderer=Canvas]").waitFor();
  await key("i");
  await press("Mute neuron");
  assert.match(await p.locator(".bp-change").innerText(), /4[\s\S]*8/);
  await p.locator(".bp-pin[data-off=true]").waitFor();
  await press("Restore neuron");
  assert.match(
    await p.locator(".bp-change").innerText(),
    /Last switch[\s\S]*8[\s\S]*4/,
  );
  await press("Why 4?");
  await button(p, "Cover square").waitFor();
  await key("Escape");
  await press("Close inspector");
  await key("g");
  await button(p, "Play").waitFor();
  await ready(p);
  // At the first stop the pulse belongs to the selected ink square. A
  // repeated paused frame used to put it at the chase camera's focal point.
  const aligned = await p.locator(".bp-viewport").evaluate((host) => {
    const [drawing, pulse] = [...host.querySelectorAll("canvas")].map((c) =>
      c.getContext("2d").getImageData(0, 0, c.width, c.height),
    );
    let overlap = 0;
    for (let i = 0; i < pulse.data.length; i += 4) {
      if (
        pulse.data[i + 3] > 80 &&
        drawing.data[i] > 190 &&
        drawing.data[i + 1] > 90 &&
        drawing.data[i + 2] < 145
      )
        overlap++;
    }
    return overlap;
  });
  assert.ok(aligned > 0, "The paused pulse overlaps the first orange pixel");
  const cell = p.locator(".bp-journey svg.bp-pixels");
  const attr = await cell.getAttribute("aria-label");
  const [row, col] = attr.match(/\d+/g).map(Number);
  assert.ok((await grid(cell))[(row - 1) * 12 + col - 1] > 0);
  await press("Signal math");
  assert.match(await p.locator(".bp-formula").innerText(), /×.+≈/);
  await press("Next stop");
  await p.locator(".bp-formula").waitFor({ state: "detached" });
  await key("Escape");
  await press("Change input");
  await press("Clear");
  assert.ok(await button(p, "Use input").isDisabled());
  await press("Close input");
  await press("Follow signal");
  await p.getByLabel("Journey progress").press("End");
  await press("Replay");
  await press("Pause");
  await press("Exit journey");
  await press("Network and display settings");
  await p.getByRole("button", { name: /Large network/ }).press("Enter");
  await p.locator(".bp-generated").waitFor();
  await press("Follow signal");
  await press("Next stop");
  await press("Signal math");
  assert.match(await p.locator(".bp-formula").innerText(), /×/);
  await press("Exit journey");
  await press("Resume motion");
  const paints = () => p.evaluate(() => window.atlasPaints);
  const count = await paints();
  await p.waitForFunction((v) => window.atlasPaints > v, count);
  for (let i = 0; i < 2; i++) {
    await link(p, "Digits").press("Enter");
    await button(p, "Mute two neurons").waitFor();
    await ready(p);
    const off = await paints();
    await ready(p);
    assert.equal(await paints(), off);
    await link(p, "Atlas").press("Enter");
    await p.locator(".bp-count").filter({ hasText: "From Digits" }).waitFor();
    // Editing the original trained four creates the shared drawing. Switching
    // to generated weights leaves that trained session intact.
    assert.equal(await p.locator(".bp-result strong").innerText(), "4");
    assert.equal(await guess(p), "4");
    assert.equal(await p.locator(".bp-generated").count(), 0);
    await p.waitForFunction((v) => window.atlasPaints > v, off);
  }
  await p.close();
}
async function academy() {
  const p = await open("academy", 320, 640, true);
  const tap = (name) => button(p, name).tap();
  await reachable(button(p, "Check answer"));
  await tap("Check answer");
  await p.getByText("Try again.", { exact: true }).waitFor();
  await tap("Show hint");
  await tap("Reset puzzle");
  assert.equal(
    await p
      .locator(".ac-feedback")
      .getByText(/Try again|bias/)
      .count(),
    0,
  );
  for (let i = 0; i < 13; i++) await tap("Increase by 0.05");
  const solve = async (last = false) => {
    await tap("Check answer");
    await p.getByText("Solved.", { exact: true }).waitFor();
    if (!last) await tap("Next lesson");
  };
  await solve();
  await p.reload();
  await p.getByText("1 / 5", { exact: true }).waitFor();
  await tap("4");
  await solve();
  await tap("Decrease by 0.05");
  await solve();
  const first = button(p, "Silence neuron 1");
  const y = await first.evaluate(
    (el) => el.getBoundingClientRect().y + scrollY,
  );
  await p.locator(".ac-math summary").tap();
  assert.equal(
    await first.evaluate((el) => el.getBoundingClientRect().y + scrollY),
    y,
  );
  assert.doesNotMatch(
    await p.locator(".ac-math").innerText(),
    /moved|went from/,
  );
  await tap("Silence neuron 1");
  await tap("Silence neuron 16");
  await solve();
  // The horizontal distance between dots measures elapsed passes, not index.
  const ticks = await p
    .locator(".ac-chart g[stroke] circle")
    .evaluateAll((nodes) =>
      nodes.slice(0, 7).map((n) => +n.getAttribute("cx")),
    );
  for (const [i, pass] of [0, 30, 70, 120, 200, 320, 600].entries())
    assert.ok(
      Math.abs((ticks[i] - ticks[0]) / (ticks[6] - ticks[0]) - pass / 600) <
        1e-6,
    );
  assert.match(await p.locator(".ac-readout").innerText(), /Validation/);
  // The checkpoint dots are a second way to select a value.
  await p.locator(".ac-chart g[stroke] circle").nth(11).tap();
  assert.equal(await p.getByLabel("Evaluation checkpoint").inputValue(), "4");
  await tap("Later checkpoint");
  await tap("Earlier checkpoint");
  await solve(true);
  await p.getByText("5 / 5", { exact: true }).waitFor();
  await p.locator(".ac-track button").first().tap();
  await tap("Reset progress");
  await tap("Clear results");
  await p.getByText("0 / 5", { exact: true }).waitFor();
  await p.close();
}
try {
  for (const test of [digits, drawing, atlas, academy]) {
    await test();
    assert.deepEqual(issues, []);
    console.log(test.name + " passed offline");
  }
} finally {
  await browser.close();
}
