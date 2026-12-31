// Additional decision and recovery checks against the shipped, offline file.
// The release, layout and longer playthrough suites run separately.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { experiment, practice } from "../src/playground/lessons.ts";
import { pack, runFragment } from "../src/studio/archive.ts";

const url = pathToFileURL(resolve("dist/index.html")).href;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ["--disable-webgl"],
});
const errors = [];
async function open(route, width = 360, height = 740, touch = true) {
  const p = await browser.newPage({
    offline: true,
    viewport: { width, height },
    isMobile: touch,
    hasTouch: touch,
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(15000);
  p.on("request", (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url());
  });
  p.on("pageerror", (e) => errors.push(String(e)));
  await p.goto(url + route);
  await p.evaluate(() => document.fonts.ready);
  return p;
}
const button = (p, name) => p.getByRole("button", { name, exact: true });
async function inView(p, selector) {
  const rect = await selector.evaluate((el) => {
    const { top, bottom, left, right } = el.getBoundingClientRect();
    const hit = document.elementFromPoint(
      (left + right) / 2,
      (top + bottom) / 2,
    );
    return {
      top,
      bottom,
      left,
      right,
      visible:
        el.contains(hit) &&
        top >= -1 &&
        bottom <= innerHeight + 1 &&
        left >= 0 &&
        right <= innerWidth + 1 &&
        document.documentElement.scrollWidth <= innerWidth,
    };
  });
  assert.ok(rect.visible, selector + " " + JSON.stringify(rect));
}
const text = (p, selector) => p.locator(selector).innerText();
const see = (p, css, part) =>
  p.locator(css).filter({ hasText: part }).first().waitFor();
const tabTo = async (p, goal) => {
  for (let n = 0; n < 42; n++) {
    await p.keyboard.press("Tab");
    if (await goal.evaluate((e) => document.activeElement === e)) return;
  }
  assert.fail("Tab did not reach " + goal);
};
try {
  for (const [route, name, progress, pattern] of [
    ["training", "Start training", ".pgBar span", /Pass [1-9]/],
    ["circuit", "Start first heat", ".pgHUD", /Front/],
    ["arena", "Start training", ".ar-hud", /0\.[1-9]/],
  ]) {
    const p = await open("#" + route, 1024, 768, false);
    const primary = button(p, name);
    await inView(p, primary);
    await tabTo(p, primary);
    await p.keyboard.press("Enter");
    await see(p, progress, pattern);
    await p.keyboard.press("Space");
    await button(
      p,
      route === "training"
        ? "Continue training"
        : route === "circuit"
          ? "Resume heat"
          : "Resume",
    ).waitFor();
    await p.close();
  }
  console.log("Keyboard entry, play and pause passed on three routes");

  const p = await open("#training");
  const hit = (n) => button(p, n).tap();
  const visit = async (slug) => {
    await p.goto(url + "#" + slug);
    await p.locator('nav [href="#' + slug + '"][aria-current]').waitFor();
  };
  // Exercise a transient, nearly collapsed plot and its real ResizeObserver.
  const thin = await p.addStyleTag({
    content: ".pgTeach .pgField canvas { width:1px }",
  });
  await p.waitForFunction(
    () =>
      document.querySelector(".pgField canvas").width ===
      Math.round(devicePixelRatio),
  );
  await thin.evaluate((el) => el.remove());
  await p.waitForFunction(
    () => document.querySelector(".pgField canvas").width > 100,
  );
  assert.deepEqual(errors, []);
  const cdp = await p.context().newCDPSession(p);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await inView(p, button(p, "Start training"));
  await inView(p, button(p, "Find a miss"));
  const pinned = (await text(p, "#point-reading")).match(/Miss · (#\d+)/)[1];
  await hit("Train for one pass");
  await see(p, "#point-reading", "Fixed · " + pinned);
  await see(p, ".pgField b", "77 / 128");
  await hit("Fresh points");
  await see(p, ".pgField b", "155 / 256");
  await hit("Show untrained guesses");
  await see(p, ".pgField b", "130 / 256");
  await see(p, ".pgDelta", "Pass 1 got 25 more right");
  await hit("Back to result");
  await hit("Skip to pass 30");
  await see(p, ".pgField b", "256 / 256");
  await hit("Try XOR");
  await hit("Skip to pass 100");
  await hit("Add hidden layer");
  await hit("Skip to pass 100");
  await hit("Test on fresh points");
  await hit("Compare with one line");
  await see(p, ".pgField b", "124 / 256");
  await see(p, ".pgDelta", "Hidden layer got 130 more right");
  await hit("Back to result");
  await hit("One line · 124 of 256");
  await see(p, ".pgField b", "124 / 256");
  await hit("Hidden layer · 254 of 256");
  await see(p, ".pgField b", "254 / 256");
  await hit("Try Spirals");
  await hit("Train for one pass");
  await hit("Train for one pass");
  await see(p, ".pgCoach", "15 fewer");
  await p
    .locator(".pgTeach summary")
    .filter({ hasText: "Change the learning rate" })
    .tap();
  await hit("Tiny · 0.001");
  await hit("Train for one pass");
  await see(p, ".pgDelta", "rate 0.03");
  await hit("Reset challenge");
  await see(p, ".pgField b", "59 / 128");
  await hit("Overfitting");
  await hit("Skip to pass 600");
  await hit("Choose a stopping point");
  await inView(p, p.locator(".pgField canvas"));
  await inView(p, p.locator("#stop-options button").nth(1));
  await p.locator("#stop-options button").nth(1).tap();
  await see(p, ".pgDelta", "252 of 256");
  await see(p, "#stop-options", "252 to 227");
  assert.equal(await button(p, "Copy to Free lab").count(), 0);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  console.log(
    "Pinned correction, partial validation, capacity, rate and noisy checkpoint passed under 4× CPU throttling",
  );

  await visit("circuit");
  await hit("Use dark theme");
  await inView(p, button(p, "Start first heat"));
  await hit("Finish heat");
  await hit("Copies");
  await see(p, ".pgBar", "Random");
  await see(p, ".pgPlan", "Copies");
  await hit("Next result");
  await inView(p, button(p, "Evolve generation 3"));
  await hit("Mixed");
  await see(p, ".pgBar", "Copies");
  await see(p, ".pgResult", "Exact copies");
  await see(p, ".pgPlan", "Mixed");
  await hit("Next result");
  await see(p, ".pgBar", "12.38 s");
  await hit("Review best path");
  await p.locator(".pgTelemetry summary").click();
  await see(p, ".pgTelemetry", "At the start");
  const replayTime = p.getByLabel("Time along best path");
  const sensors = p.locator(".pgSensors");
  const heightAtStart = (await sensors.boundingBox()).height;
  assert.equal(await sensors.locator("i").count(), 0);
  await replayTime.press("ArrowRight");
  assert.equal((await sensors.boundingBox()).height, heightAtStart);
  await see(p, ".pgTelemetry", "Steering at 0.05 s");
  const bars = () =>
    p
      .locator(".pgSensors i")
      .evaluateAll((els) => els.map((el) => el.style.height));
  const firstBars = await bars();
  assert.equal(firstBars.length, 5);
  await replayTime.press("End");
  await see(p, ".pgTelemetry", "Steering at 12.38 s");
  assert.notDeepEqual(await bars(), firstBars);
  await replayTime.press("Home");
  await replayTime.press("ArrowRight");
  assert.deepEqual(await bars(), firstBars);
  await replayTime.press("End");
  await p.locator(".pgTelemetry summary").click();
  await see(p, ".pgHUD", "12.38 s");
  await inView(p, p.locator(".pgRoad canvas"));
  await p
    .locator(".pgNotes summary")
    .filter({ hasText: "Parents & records" })
    .click();
  await hit("Inspect generation 1");
  await see(p, ".pgRecords", "Chart only");
  assert.equal(await p.locator(".pgRecords input").inputValue(), "1");
  assert.equal(await p.locator(".pgBars [aria-current=true]").innerText(), "1");
  await hit("Inspect generation 3");
  assert.equal(await p.locator(".pgRecords input").inputValue(), "3");
  await hit("Switchback");
  await hit("Finish heat");
  await hit("Harbor");
  await see(p, ".pgBar", "12.38 s");
  await hit("Reset track");
  await see(p, ".pgBar", "Generation 1");
  assert.equal(await button(p, "Gen 1 trail").count(), 0);
  await hit("Switchback");
  await see(p, ".pgResult", "Left the road");
  await hit("Harbor");
  await hit("Undo Harbor reset");
  await see(p, ".pgBar", "12.38 s");
  console.log(
    "Planned vs applied inheritance, equal-time paths and isolated reset recovery passed",
  );

  await visit("arena");
  await hit("Start training");
  await see(p, ".ar-hud", /0\.[2-9]/);
  await visit("circuit");
  await hit("Next result");
  await visit("arena");
  await button(p, "Resume").waitFor();
  assert.ok(await button(p, "Race").isDisabled());
  const time = await text(p, ".ar-hud");
  await hit("Team setup");
  await p.getByLabel("Vesper seed").fill("-1");
  await hit("Apply setup");
  assert.ok(await p.getByRole("dialog").isVisible());
  await hit("Close setup");
  assert.equal(await text(p, ".ar-hud"), time);
  await hit("Finish generation");
  await see(p, ".ar-motion", "2.68 m");
  await see(p, ".ar-readout", "Fallen");
  await see(p, ".ar-story", "#24");
  await hit("Reset teams");
  await hit("Cancel");
  await hit("Train 4 more");
  await hit("Replay Gen 1");
  await hit("Finish replay");
  await see(p, ".ar-readout", "#24");
  await see(p, ".ar-readout", "0.39 m");
  await hit("Back to training");
  await see(p, ".ar-sub", "Generation 5");
  await hit("Race champions");
  await hit("Finish Race");
  await see(p, ".ar-story", "5.80 m to 2.73 m after slip");
  await hit("Team setup");
  await hit("Identical teams");
  await hit("Apply setup");
  await see(p, ".ar-sub", "Generation 8");
  await hit("Tournament");
  await hit("Finish Tournament");
  await see(p, ".ar-story", "Identical controls");
  assert.equal(
    await p
      .locator(".ar-breakdown tbody tr")
      .filter({ hasText: "Tie" })
      .count(),
    5,
  );
  await hit("Back to training");
  await hit("Reset teams");
  await hit("Erase training");
  await button(p, "Start training").waitFor();
  assert.ok(await button(p, "Tournament").isDisabled());
  await p.close();
  console.log(
    "Interrupted training, invalid seed, reset confirmation, ranked replay and real ties passed",
  );

  const lesson = experiment("XOR", true);
  practice(lesson, 9, 0.03);
  const link = runFragment(pack(lesson.run, 0.03, "test"));
  const saved = await open(link, 390, 844);
  const epoch = saved.getByLabel("Training pass");
  await epoch.waitFor();
  assert.equal(await epoch.inputValue(), "9");
  await saved.reload();
  await epoch.waitFor();
  await saved.getByText(/Shared run loaded/).waitFor();
  assert.equal(await epoch.inputValue(), "9");
  await saved.goto(url + "#training/run/bad");
  await saved.getByText(/run link is invalid/).waitFor();
  assert.equal(await epoch.inputValue(), "9");
  await button(saved, "Challenges").tap();
  await inView(saved, button(saved, "Start training"));
  assert.deepEqual(errors, []);
  console.log(
    "Fresh storage shared link, reload and invalid-link recovery passed offline",
  );
} finally {
  await browser.close();
}
