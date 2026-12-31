// Reproduce the first-visit paths on the standalone build. No stored ink or server.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
const app = pathToFileURL(resolve("dist/index.html")).href;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ["--disable-webgl"],
});
const errors = [];
async function open(hash, width, height, touch = true) {
  const p = await browser.newPage({
    offline: true,
    viewport: { width, height },
    hasTouch: touch,
    isMobile: touch,
    reducedMotion: "reduce",
  });
  p.on("pageerror", (e) => errors.push(String(e)));
  p.on("request", (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url());
  });
  p.setDefaultTimeout(10000);
  await p.goto(app + "#" + hash);
  await p.locator("main:visible").first().waitFor();
  await p.evaluate(() => document.fonts.ready);
  return p;
}
const btn = (p, name) =>
  p.getByRole("button", { name, exact: typeof name === "string" });
const link = (p, name) => p.getByRole("link", { name, exact: true });
async function ink() {
  const p = await open("digits/draw", 390, 844);
  const tap = (name) => btn(p, name).tap();
  const pad = p.locator(".dg .pad svg");
  const { x, y, width, height } = await pad.boundingBox();
  const mouse = p.mouse;
  await mouse.move(x + width * 0.68, y + height * 0.86);
  await mouse.down();
  for (const [a, b] of [
    [0.55, 0.16],
    [0.18, 0.55],
    [0.82, 0.52],
  ])
    await mouse.move(x + a * width, y + b * height, { steps: 6 });
  await mouse.up();
  const guess = () => p.locator(".score b").innerText();
  assert.equal(await guess(), "4");
  await tap("Why 4?");
  const show = btn(p, /^Show neuron \d+ in layer 2/);
  const num = Number((await show.innerText()).match(/\d+/)[0]);
  await tap("Cover square");
  assert.match(
    await p.locator(".why-read p").innerText(),
    /gained|lost|changed|balance|difference/,
  );
  await p.locator(".why-sheet summary").tap();
  await p.setViewportSize({ width: 390, height: 475 });
  const dialog = p.locator(".why-sheet");
  await dialog.evaluate((d) => {
    d.scrollTop = d.scrollHeight;
  });
  const close = await btn(p, "Close explanation").boundingBox();
  assert.ok(close.y >= 0 && close.y + close.height <= 475);
  await p.setViewportSize({ width: 390, height: 844 });
  await show.tap();
  const dropdown = p.getByLabel("Select neuron", { exact: true });
  assert.equal(await dropdown.inputValue(), String(31 + num));
  await tap("Mute");
  await tap("Compare scores ↑");
  const scoreChart = p.locator(".dg-bars");
  assert.ok(
    await scoreChart.evaluate((el) => {
      const bounds = el.getBoundingClientRect();
      return (
        el.contains(document.activeElement) &&
        bounds.y >= 0 &&
        bounds.bottom <= innerHeight
      );
    }),
    "Compare scores must show and focus the actual chart",
  );
  const digit = await guess();
  const count = await p.locator(".dg-note").innerText();
  assert.match(count, /1 of 48 off/);
  await link(p, "Trace this drawing in Atlas").tap();
  await p.locator(".bp-result:visible").waitFor();
  assert.equal(await p.locator(".bp-result strong").innerText(), digit);
  await tap("Restore 1 muted");
  await p.goBack();
  await pad.waitFor();
  assert.equal(await guess(), "4");
  assert.match(await p.locator(".dg-note").innerText(), /0 of 48 off/);
  const undo = btn(p, "Undo last switch");
  if (await undo.isVisible()) await undo.tap();
  else await tap(/^Switch off neuron /);
  const changed = await guess();
  assert.notEqual(changed, "4");
  await link(p, "Explore").tap();
  await p.getByText("Continue your drawing").waitFor();
  await p.locator('.ds-directory a[href="#brain"]').tap();
  await p.locator(".bp-result:visible").waitFor();
  assert.equal(await p.locator(".bp-result strong").innerText(), changed);
  await tap("Inspect highlighted neuron");
  await tap("Why " + changed + "?");
  await tap(/^Show neuron /);
  await btn(p, "Restore neuron").waitFor();
  await tap("Restore neuron");
  await link(p, "Digits").tap();
  await pad.waitFor();
  assert.equal(await guess(), "4");
  await link(p, "Atlas").tap();
  await p.locator(".bp-viewport:visible").waitFor();
  assert.equal(await p.locator(".bp-result strong").textContent(), "4");
  await btn(p, "Close inspector").tap();
  await tap("Change input");
  await p.locator(".bp-samples button").nth(5).tap();
  await tap("Use input");
  await link(p, "Digits").tap();
  await pad.waitFor();
  assert.equal(await guess(), "5");
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    true,
  );
  await p.close();
  console.log("Ink, explanation, switch, history and Atlas round trip passed");
}
async function training() {
  const p = await open("training", 390, 844);
  const tap = (name) => btn(p, name).tap();
  await tap("Overfitting");
  await tap("Why can’t I copy?");
  await p.locator(".pgCopyInfo").waitFor();
  await tap("Why can’t I copy?");
  await tap("Skip to pass 600");
  assert.match(await p.locator(".pgPassTicks").innerText(), /Pass 600/);
  const slider = p.getByLabel("Inspect training pass");
  await slider.tap({
    position: { x: (await slider.boundingBox()).width * 0.5, y: 32 },
  });
  const epoch = Number(await slider.inputValue());
  assert.ok(epoch >= 295 && epoch <= 305);
  assert.match(
    await p.locator(".pgBar").innerText(),
    new RegExp("Pass " + epoch),
  );
  await slider.press("ArrowLeft");
  assert.equal(Number(await slider.inputValue()), epoch - 1);
  await tap("Return to pass 600");
  assert.equal(await slider.inputValue(), "600");
  await p.locator("#stop-options button").nth(1).tap();
  assert.equal(await slider.inputValue(), "200");
  await slider.press("End");
  await tap("Return to pass 200");
  assert.equal(await slider.inputValue(), "200");
  await p.close();
  console.log(
    "Training curve seeks without overwriting history or the chosen checkpoint",
  );
}
async function walkers() {
  const p = await open("arena", 1366, 768, false);
  await btn(p, "Finish generation").click();
  const primary = await p.locator(".ar-primary").boundingBox();
  assert.ok(primary.y + primary.height <= 768, JSON.stringify(primary));
  await btn(p, "Train 4 more").click();
  const graph = p.getByRole("slider", { name: "Compare scores by generation" });
  await p.locator('.ar-chart[aria-valuemax="5"]').waitFor();
  await graph.hover({
    position: { x: (await graph.boundingBox()).width * 0.75, y: 70 },
  });
  assert.match(
    await p.locator(".ar-scoreline").innerText(),
    /Gen 4 .*Kestrel .+Vesper /,
  );
  await graph.press("Home");
  assert.match(
    await graph.getAttribute("aria-valuetext"),
    /Gen 1 .*0.39 m.*4.20 m/,
  );
  await graph.press("ArrowRight");
  assert.equal(await graph.getAttribute("aria-valuenow"), "2");
  await p.close();
  console.log("Walker score history supports hover and keyboard comparison");
}
async function puzzles() {
  const p = await open("academy", 360, 740);
  const tap = (name) => btn(p, name).tap();
  await tap(/^Lesson 2 /);
  await tap("8");
  await tap("Check answer");
  assert.match(await p.locator(".ac-feedback").innerText(), /smaller choice/);
  await tap("4");
  await tap("Check answer");
  await tap("Next lesson");
  const svg = p.locator(".ac-chart");
  const start = await svg.locator("circle").first().boundingBox();
  const cdp = await p.context().newCDPSession(p);
  const drag = (type, dx) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints:
        dx == null
          ? []
          : [
              {
                x: start.x + start.width / 2 + dx,
                y: start.y + start.height / 2,
                id: 4,
              },
            ],
    });
  await drag("touchStart", 0);
  await drag("touchMove", -35);
  await drag("touchMove", -68);
  await drag("touchEnd");
  await p
    .locator(".ac-feedback")
    .filter({ hasText: "lowered the penalty" })
    .waitFor();
  assert.ok(Number(await p.getByLabel("Weight change").inputValue()) < -0.5);
  await btn(p, "Check answer").press("Enter");
  await tap("Next lesson");
  await tap("Silence neuron 14");
  assert.match(await p.locator(".ac-feedback").innerText(), /no signal/);
  await tap("Restore neuron 14");
  await tap("Silence neuron 1");
  await tap("Silence neuron 12");
  await tap("Check answer");
  assert.match(await p.locator(".ac-feedback").innerText(), /Solved/);
  assert.deepEqual(
    await p.locator(".ac-pair tbody td:last-child").allTextContents(),
    ["<0.1%", "2.6%", "<0.1%", "89.0%"],
  );
  await tap("Restore neuron 12");
  assert.equal(await p.locator(".ac-pair").count(), 0);
  await tap("Silence neuron 16");
  await tap("Check answer");
  assert.match(await p.locator(".ac-feedback").innerText(), /Solved/);
  assert.equal(
    await p.locator(".ac-pair tr").last().locator("td").last().innerText(),
    "99.8%",
  );
  await p.close();
  console.log(
    "Small-screen puzzles support minimum capacity, dragging and silent bars",
  );
}
async function cars() {
  const p = await open("circuit", 1366, 768, false);
  await btn(p, "Finish heat").click();
  await p.getByLabel("Auto-evolve until a lap is complete").check();
  assert.match(await p.locator(".pgAuto").innerText(), /Press Evolve/);
  await btn(p, "Race speed 16").click();
  assert.match(await p.locator(".pgHeatName").innerText(), /16×/);
  await p.locator(".pgTelemetry summary").filter({ hasText: "Inside" }).click();
  await p.locator(".pgNotes summary").filter({ hasText: "Parents" }).click();
  await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const r = await p.locator(".pgRace .pgRoad").boundingBox();
  assert.ok(r.y >= -1 && r.y + r.height <= 768, JSON.stringify(r));
  await p.getByText("33° L", { exact: true }).waitFor();
  await p.getByText("70° R", { exact: true }).waitFor();
  await p.close();
  console.log("Track stays visible while reviewing sensors and parent records");
}
try {
  for (const check of [ink, training, cars, walkers, puzzles]) await check();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
