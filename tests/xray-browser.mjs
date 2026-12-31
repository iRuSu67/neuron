// Run with node tests/xray-browser.mjs after the production build.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { bindModel, raster } from "../src/inference.ts";
import { shift, center } from "../src/discovery/shift.ts";
import templates from "../training/paths.json" with { type: "json" };

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ["--disable-webgl"],
});
const url = pathToFileURL(resolve("dist/index.html")).href;
const { instance } = await WebAssembly.instantiate(
  readFileSync("src/neuron.wasm"),
);
const model = bindModel(instance),
  parameters = readFileSync("engine/model.bin");
const errors = [];
const nine = "#digits/shift/9/2/0";
const btn = (p, name) => p.getByRole("button", { name, exact: true });
const launch = (p) => p.locator(".xr-launch");
const slider = (p) => p.getByRole("slider", { name: /strength on B/ });
const ui = (p) => p.getByRole("dialog");
const selection = (p) => p.getByRole("combobox", { name: "Signal to test" });
const close = (p) => btn(p, "Close signal view");
const chosen = (p) =>
  p.locator(".pos-grid [aria-pressed=true]").getAttribute("aria-label");
const closeTo = (v, gap) =>
  assert.ok(Math.abs(v - gap) < 1e-9, v + " vs " + gap);
const rendered = (v) =>
  v > 0.99995
    ? ">99.99%"
    : v > 0 && v < 0.00005
      ? "<0.01%"
      : (100 * v).toFixed(2) + "%";

async function page(hash, w, h, mobile = false, reduce = true) {
  const p = await browser.newPage({
    viewport: { width: w, height: h },
    offline: true,
    hasTouch: mobile,
    isMobile: mobile,
    reducedMotion: reduce ? "reduce" : "no-preference",
  });
  p.setDefaultTimeout(7000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (e) => {
    if (e.type() === "error") errors.push(e.text());
  });
  p.on("request", (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url());
  });
  await p.goto(url + hash);
  await p.locator("main:visible").first().waitFor();
  await p.evaluate(() => document.fonts.ready);
  assert.equal(
    await p.evaluate(
      () => document.createElement("canvas").getContext("webgl2") === null,
    ),
    true,
  );
  return p;
}

// Independent output head. Neither the visualization nor its module is
// imported. Use Wasm observations, and the little-endian training export.
function expected(signal, index, value) {
  if (value === undefined || value === signal.layers[2][index])
    return signal.layers[3];
  const values = signal.layers[2].with(index, value);
  const at = (i) => parameters.readFloatLE(4 * i);
  const logits = Array.from({ length: 10 }, (_, d) =>
    values.reduceRight(
      (s, v, j) => s + v * at(5168 + d * 16 + j),
      at(5328 + d),
    ),
  );
  const exp = logits.map((z) => Math.exp(z - Math.max(...logits)));
  return exp.map((v) => v / exp.reduce((a, b) => a + b));
}
function fixture(d, x, y, on = false) {
  const a = raster(templates[d]),
    b = shift(a, x, y);
  return [
    model.fromPixels(on ? b : a, []),
    model.fromPixels(on ? center(b) : b, []),
  ];
}
async function check(p, scores, live = true) {
  const winner = scores.indexOf(Math.max(...scores));
  const values = await p
    .locator(".xr-scores [data-score]")
    .evaluateAll((nodes) =>
      nodes.map((n) => [+n.dataset.score, n.querySelector("span").textContent]),
    );
  assert.equal(values.length, 10);
  values.forEach(([v, str], d) => {
    closeTo(v, scores[d]);
    assert.equal(str, rendered(scores[d]));
  });
  assert.equal(await p.locator(".xr-won b").innerText(), String(winner));
  if (live) {
    assert.equal(await p.locator(".xr-result>b").innerText(), String(winner));
    assert.equal(
      await p.locator(".xr-result strong").innerText(),
      rendered(scores[winner]),
    );
  }
}
const ink = (p) =>
  p
    .locator(".xr-input svg")
    .evaluateAll((els) => els.map((el) => el.outerHTML));
async function fit(p) {
  const metrics = await ui(p).evaluate((d) => {
    const box = (selector) => d.querySelector(selector).getBoundingClientRect();
    const hit = [
      ...d.querySelectorAll(".xr-actions button,.xr-result>b,header button"),
    ].every((el) => {
      const b = el.getBoundingClientRect();
      return (
        b.bottom <= innerHeight + 1 &&
        b.top >= 0 &&
        el.contains(
          document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2),
        )
      );
    });
    return {
      hit,
      width: innerWidth,
      height: innerHeight,
      overflow: d.scrollWidth - innerWidth,
      body: document.documentElement.scrollWidth - innerWidth,
      ink: box(".xr-input svg").width,
      legendGap: box(".xr-key").top - box(".xr-pair").bottom,
      shelf: box(".xr-actions").bottom,
    };
  });
  assert.ok(
    metrics.hit &&
      metrics.overflow <= 0 &&
      metrics.body <= 0 &&
      metrics.ink >= 32 &&
      metrics.legendGap >= -1,
    JSON.stringify(metrics),
  );
}

async function keyboard() {
  const p = await page(nine, 1366, 768);
  const [a, b] = fixture(9, 2, 0);
  await p.evaluate(() => scrollTo(0, 90));
  const before = await p.evaluate(() => scrollY);
  await p.locator(".pos-grab").focus();
  await p.keyboard.press("Tab");
  assert.ok(await launch(p).evaluate((el) => el === document.activeElement));
  await p.keyboard.press("Enter");
  await ui(p).waitFor();
  assert.equal(await ui(p).getAttribute("aria-labelledby"), "xr-title");
  assert.equal(await p.evaluate(() => document.activeElement.id), "xr-title");
  const frozen = await ink(p);
  const order = [
    "Close signal view",
    "View A",
    "View B",
    "Previous signal",
    "Signal to test",
    "Next signal",
    "Signal 01 strength on B",
  ];
  for (const name of order) {
    await p.keyboard.press("Tab");
    const label = await p.evaluate(() =>
      document.activeElement.getAttribute("aria-label"),
    );
    assert.ok(label?.startsWith(name), label + " vs " + name);
    if (name === "View A") {
      await p.keyboard.press("Space");
      await check(p, a.layers[3], false);
    }
    if (name === "View B") {
      await p.keyboard.press("Enter");
      await check(p, b.layers[3]);
    }
  }
  await p.keyboard.press("ArrowRight");
  closeTo(+(await slider(p).inputValue()), b.layers[2][0] + 0.1);
  await check(p, expected(b, 0, +(await slider(p).inputValue())));
  await slider(p).press("Home");
  assert.equal(+(await slider(p).inputValue()), 0);
  await check(p, expected(b, 0, 0));
  await slider(p).press("End");
  assert.equal(
    await slider(p).inputValue(),
    await slider(p).getAttribute("max"),
  );
  await check(p, expected(b, 0, +(await slider(p).inputValue())));
  await p.keyboard.press("Tab");
  assert.ok(
    await btn(p, "Restore this signal").evaluate(
      (el) => document.activeElement === el,
    ),
  );
  await p.keyboard.press("Enter");
  await check(p, expected(b, 0, a.layers[2][0]));
  assert.match(await p.locator(".xr-live").innerText(), /97.37%/);
  await btn(p, "Mute").press("Space");
  await check(p, expected(b, 0, 0));
  assert.match(await p.locator(".xr-live").innerText(), /99.75%/);
  await btn(p, "Undo").press("Enter");
  await check(p, b.layers[3]);
  assert.deepEqual(await ink(p), frozen);
  assert.equal(
    await ui(p).evaluate((el) => el.getAnimations({ subtree: true }).length),
    0,
  );
  await p.keyboard.press("Escape");
  assert.equal(await ui(p).count(), 0);
  assert.ok(await launch(p).evaluate((el) => el === document.activeElement));
  assert.equal(await p.evaluate(() => scrollY), before);
  assert.match(await chosen(p), /2 right, guess 5/);
  await btn(p, "Try auto-centering").click();
  await launch(p).click();
  await check(p, a.layers[3]);
  await btn(p, "Restore this signal").click();
  await check(p, expected(a, 0, b.layers[2][0]));
  await close(p).click();
  assert.ok(await btn(p, "Undo centering").isVisible());
  assert.match(await chosen(p), /2 right, guess 9/);
  for (const [d, x, y, on] of [
    [6, -3, -1, true],
    [0, -2, -4, false],
    [0, -4, -4, false],
    [9, 0, 0, false],
    [7, 1, 0, false],
    [9, 1, 0, false],
  ]) {
    const [left, right] = fixture(d, x, y, on);
    await p.goto(
      url + "#digits/shift/" + [d, x, y].join("/") + (on ? "/centered" : ""),
    );
    await p.waitForFunction(
      ([a, b]) =>
        Array.from(
          document.querySelectorAll(".pos-score b"),
          (el) => +el.textContent,
        ).join() === [a, b].join(),
      [left.winner, right.winner],
    );
    await launch(p).click();
    await check(p, right.layers[3]);
    const j = +(await selection(p).inputValue());
    if (d === 9 && x === 1) {
      assert.equal((await launch(p).innerText()).trim(), "Compare signals");
      assert.match(
        await p.locator(".xr-clue").innerText(),
        /4 was B’s runner-up/,
      );
    }
    if (!x && !y) {
      assert.equal(await btn(p, "Restore this signal").isDisabled(), true);
      assert.match(await ui(p).innerText(), /identical/);
      await btn(p, "Mute").click();
      await check(p, expected(right, j, 0));
    } else if (left.layers[2][j] !== right.layers[2][j]) {
      await btn(p, "Restore this signal").click();
      await check(p, expected(right, j, left.layers[2][j]));
      if (!d && x === -4)
        assert.match(
          await p.locator(".xr-live").innerText(),
          /No single signal/,
        );
      if (!d && x === -2)
        assert.equal(await p.locator(".xr-won b").innerText(), "8");
    }
    await close(p).click();
  }
  await p.close();
  console.log(
    "Keyboard, masking-independent scores, third winner, clipping and centering passed",
  );
}

async function touch(p, el, points) {
  const b = await el.boundingBox();
  const cdp = await p.context().newCDPSession(p);
  for (const [i, [x, y]] of points.entries()) {
    await cdp.send("Input.dispatchTouchEvent", {
      type: i ? "touchMove" : "touchStart",
      touchPoints: [{ x: b.x + b.width * x, y: b.y + b.height * y }],
    });
  }
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await cdp.detach();
}

async function mobile() {
  const [a, b] = fixture(9, 2, 0);
  const p = await page(nine, 390, 844, true, false);
  await btn(p, "Use dark theme").tap();
  await launch(p).tap();
  await fit(p);
  const frozen = await ink(p);
  await btn(p, "Restore this signal").tap();
  await check(p, expected(b, 0, a.layers[2][0]));
  await p.locator(".xr-input").first().tap();
  await check(p, a.layers[3], false);
  await btn(p, "View edit").tap();
  await check(p, expected(b, 0, a.layers[2][0]));
  assert.deepEqual(await ink(p), frozen);
  await btn(p, "Mute").tap();
  await check(p, expected(b, 0, 0));
  await btn(p, "Undo").tap();
  await check(p, b.layers[3]);
  await touch(p, slider(p), [
    [0.18, 0.5],
    [0.35, 0.5],
    [0.52, 0.5],
    [0.9, 0.5],
  ]);
  const value = +(await slider(p).inputValue());
  assert.ok(value > 20);
  await check(p, expected(b, 0, value));
  await touch(p, p.locator(".xr-knob"), [
    [0.5, 0.5],
    [0.32, 0.5],
    [0.18, 0.5],
    [0.08, 0.5],
  ]);
  const dial = +(await slider(p).inputValue());
  assert.ok(dial < value - 2);
  await check(p, expected(b, 0, dial));
  await p.locator(".xr-hot rect").nth(2).tap();
  assert.equal(await selection(p).inputValue(), "2");
  await btn(p, "Previous signal").tap();
  assert.equal(await selection(p).inputValue(), "1");
  await check(p, b.layers[3]);
  await btn(p, "Next signal").tap();
  assert.equal(await selection(p).inputValue(), "2");
  await selection(p).selectOption("6");
  await btn(p, "Restore this signal").tap();
  for (const [width, height] of [
    [844, 390],
    [768, 1024],
    [390, 844],
    [320, 640],
    [1366, 768],
    [1440, 900],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    await p.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(r)),
        ),
    );
    await fit(p);
    assert.equal(await selection(p).inputValue(), "6");
    await check(p, expected(b, 6, a.layers[2][6]));
    await p.locator(".xr-details summary").tap();
    await p.locator(".xr-proof").waitFor();
    const metrics = await ui(p).evaluate((el) => [
      el.querySelector(".xr-details summary").getBoundingClientRect().top,
      el.querySelector("header").getBoundingClientRect().bottom,
      el.scrollWidth,
      innerWidth,
    ]);
    assert.ok(
      metrics[0] >= metrics[1] - 1 && metrics[2] <= metrics[3],
      metrics.join(" "),
    );
    await p.locator(".xr-details summary").tap();
    await p.locator(".xr-proof").waitFor({ state: "detached" });
  }
  await close(p).tap();
  await launch(p).tap();
  assert.equal(await selection(p).inputValue(), "0");
  await check(p, b.layers[3]);
  await p.reload();
  await launch(p).waitFor();
  assert.equal(await ui(p).count(), 0);
  await p.close();
  console.log(
    "Touch, dial, measured vs edited view, dark theme, rotation, five viewports and reload passed",
  );
}

async function fromInk(p, mask) {
  // A touch can finish before hash navigation mounts the position map.
  // evaluateAll takes an immediate snapshot, so wait for the second board.
  const boards = p.locator(".pos-board");
  await boards.nth(1).waitFor({ state: "visible" });
  // Read back the on-screen raster independently of the new input buttons.
  const images = await boards.evaluateAll((els) =>
    els.map((el) =>
      [...el.querySelectorAll("rect")].map((rect) =>
        rect.getAttribute("fill") === "currentColor"
          ? Math.fround((+rect.getAttribute("opacity") - 0.13) / 0.87)
          : 0,
      ),
    ),
  );
  assert.deepEqual(
    images.map((x) => x.length),
    [144, 144],
  );
  const [a, b] = images.map((x) => model.fromPixels(x, mask));
  await launch(p).tap();
  await check(p, b.layers[3]);
  const index = +(await selection(p).inputValue());
  assert.ok(!mask.includes(32 + index));
  const frozen = await ink(p);
  await p.locator(".xr-input").first().tap();
  await check(p, a.layers[3], false);
  await p.locator(".xr-input").last().tap();
  if (b.layers[2][index] !== a.layers[2][index]) {
    await btn(p, "Restore this signal").tap();
    await check(p, expected(b, index, a.layers[2][index]));
  } else {
    await slider(p).press("End");
    await check(p, expected(b, index, +(await slider(p).inputValue())));
  }
  assert.deepEqual(await ink(p), frozen);
  for (const id of mask) {
    await selection(p).selectOption(String(id - 32));
    assert.ok(await slider(p).isDisabled());
    assert.ok(await btn(p, "Restore this signal").isDisabled());
    assert.equal(await p.locator(".xr-knob").count(), 0);
    await check(p, b.layers[3]);
  }
  await close(p).tap();
}

async function current() {
  const p = await page("#digits", 390, 844, true);
  const open = p.locator('a[href="#digits/shift/current"]');
  await btn(p, "Mute two neurons").tap();
  const old = await p.locator(".dg .score b").innerText();
  await open.tap();
  await fromInk(p, [32, 47]);
  await btn(p, "Try auto-centering").tap();
  await fromInk(p, [32, 47]);
  await p.locator(".pos-heading select").selectOption("9");
  await launch(p).tap();
  assert.equal(await selection(p).inputValue(), "0");
  assert.ok(await slider(p).isEnabled());
  await check(p, fixture(9, 2, 0)[1].layers[3]);
  await p.goBack();
  await p.locator(".dg:visible").waitFor();
  assert.equal(await ui(p).count(), 0);
  assert.equal(await p.locator(".dg .score b").innerText(), old);
  assert.ok(await btn(p, "Restore pair").isVisible());
  await btn(p, "Reset experiment").tap();
  await btn(p, "Clear").tap();
  const pad = p.locator(".dg .pad svg");
  await pad.scrollIntoViewIfNeeded();
  await touch(p, pad, [
    [0.32, 0.18],
    [0.65, 0.2],
    [0.68, 0.36],
    [0.54, 0.49],
    [0.32, 0.68],
    [0.27, 0.78],
    [0.73, 0.78],
  ]);
  await btn(p, "Test a pair").tap();
  await btn(p, "Mute two neurons").tap();
  const stroke = await pad.innerHTML();
  await open.tap();
  await p.locator(".pos-grid button").nth(42).tap();
  assert.equal(new URL(p.url()).hash, "#digits/shift/current");
  assert.equal(await btn(p, "Copy link").count(), 0);
  await fromInk(p, [32, 47]);
  await btn(p, "Try auto-centering").tap();
  await fromInk(p, [32, 47]);
  await p.goBack();
  await p.locator(".dg:visible").waitFor();
  assert.equal(await pad.innerHTML(), stroke);
  await btn(p, "Clear").tap();
  await pad.tap({ position: { x: 7, y: 7 } });
  await open.tap();
  await p.locator(".pos-grid button").first().tap();
  await launch(p).tap();
  assert.match(await ui(p).innerText(), /No ink to compare/);
  assert.equal(await slider(p).count(), 0);
  await btn(p, "Back to position test").tap();
  await p.close();
  console.log(
    "Custom drawing, paired mask, built-in isolation, blank, return and browser Back passed",
  );
}

async function timings(rate) {
  const p = await page(nine, 1366, 768);
  const cdp = await p.context().newCDPSession(p);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate });
  await launch(p).waitFor();
  const ms = await p.evaluate(
    () =>
      new Promise((resolve) => {
        const t = performance.now();
        document.querySelector(".xr-launch").click();
        requestAnimationFrame(() =>
          requestAnimationFrame(() => resolve(performance.now() - t)),
        );
      }),
  );
  assert.ok(await p.locator(".xr-knob").isVisible());
  const box = await slider(p).boundingBox();
  const x = box.x + box.width * 0.1,
    y = box.y + box.height / 2;
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.evaluate(() => {
    const stamps = [],
      latencies = [];
    let frame = 0;
    const range = document.querySelector(".xr-slider input");
    const collect = (t) => {
      stamps.push(t);
      frame = requestAnimationFrame(collect);
    };
    const update = () => {
      const t = performance.now();
      requestAnimationFrame(() => latencies.push(performance.now() - t));
    };
    range.addEventListener("input", update);
    frame = requestAnimationFrame(collect);
    window.endGesture = () => {
      range.removeEventListener("input", update);
      cancelAnimationFrame(frame);
      return [stamps, latencies];
    };
  });
  await p.mouse.move(x + box.width * 0.8, y, { steps: 48 });
  await p.mouse.move(x, y, { steps: 48 });
  await p.mouse.up();
  const [times, waits] = await p.evaluate(() => window.endGesture());
  const frames = times.slice(1).map((v, i) => v - times[i]);
  const pct = (arr, q) =>
    +arr.toSorted((a, b) => a - b)[Math.floor(q * arr.length)].toFixed(1);
  assert.ok(waits.length > 48 && frames.length > 10);
  const [a, b] = fixture(9, 2, 0);
  await check(p, expected(b, 0, +(await slider(p).inputValue())));
  await btn(p, "Restore this signal").click();
  await check(p, expected(b, 0, a.layers[2][0]));
  console.log({
    cpu: rate,
    openToSecondFrame: +ms.toFixed(1),
    durationMs: Math.round(times.at(-1) - times[0]),
    samples: waits.length,
    frameMedianMs: pct(frames, 0.5),
    frameP95Ms: pct(frames, 0.95),
    inputToNextFrameP95Ms: pct(waits, 0.95),
  });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  await cdp.detach();
  await close(p).click();
  for (let i = 0; i < 8; i++) {
    await launch(p).click();
    assert.equal(await p.locator(".xr-net").count(), 1);
    await check(p, b.layers[3]);
    await btn(p, "Mute").click();
    await close(p).click();
    assert.equal(await p.locator("dialog.xr").count(), 0);
  }
  await p.close();
}

try {
  console.log("Offline Chromium", browser.version());
  await keyboard();
  await mobile();
  await current();
  await timings(1);
  await timings(4);
  assert.deepEqual(errors, []);
  console.log(
    "Repeated opens, CPU throttling, runtime, console and network checks passed",
  );
} finally {
  await browser.close();
}
