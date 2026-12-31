// Run against the production single file with networking disabled.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
});
try {
  for (const width of [390, 1440]) {
    const touch = width === 390;
    const page = await browser.newPage({
      offline: true,
      viewport: { width, height: touch ? 844 : 900 },
      hasTouch: touch,
      isMobile: touch,
      reducedMotion: touch ? "reduce" : "no-preference",
    });
    page.setDefaultTimeout(30000);
    const errors = [];
    page.on("pageerror", (err) => errors.push(String(err)));
    page.on("request", (request) => {
      if (/^https?:/.test(request.url())) errors.push(request.url());
    });
    await page.goto(
      pathToFileURL(resolve("dist/index.html")).href + "#training",
    );
    const click = async (locator) => (touch ? locator.tap() : locator.click());
    const button = (name) => page.getByRole("button", { name, exact: true });
    const hit = (name) => click(button(name));
    const go = (name) => click(page.getByRole("link", { name, exact: true }));
    const see = async (selector, text) =>
      page.locator(selector).filter({ hasText: text }).first().waitFor();
    const snap = async (name) => {
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
        name + " overflow",
      );
      await page.screenshot({
        path: `test-results/playground-${name}-${width}.png`,
        fullPage: true,
      });
    };
    await see(".pgField b", "66 / 128");
    await hit("Find a miss");
    await see("#point-reading", "Miss");
    await page.locator(".pgField canvas").press("ArrowRight");
    await hit("Train for one pass");
    await see(".pgBar", "Pass 1");
    await hit("Reset challenge");
    await snap("cold");
    if (touch) await hit("Use dark theme");
    if (touch) await hit("Start training");
    else await button("Start training").press("Enter");
    await see(".pgCoach h2", "Rings separated");
    await hit("Test on fresh points");
    await see(".pgField b", "256 / 256");
    await hit("Show untrained guesses");
    await see(".pgDelta", "130 of 256");
    await hit("Back to result");
    await snap("rings");
    await hit("Try XOR");
    await hit("Try a straight line");
    await button("Add hidden layer").waitFor();
    await see(".pgField b", "68 / 128");
    await hit("Add hidden layer");
    await see(".pgTeach .intro", "Four neurons can bend");
    await hit("Start training");
    await see(".pgCoach h2", "XOR solved");
    await hit("Compare with one line");
    await see(".pgDelta", "One line · 68");
    await snap("xor");
    await hit("Back to result");
    await hit("Test on fresh points");
    await see(".pgField b", "254 / 256");
    await hit("Copy to Free lab");
    const epoch = page.getByLabel("Training pass");
    assert.equal(await epoch.inputValue(), "100");
    await hit("Step");
    assert.equal(await epoch.inputValue(), "101");
    await snap("free");
    await hit("Challenges");
    await see(".pgField b", "254 / 256");
    await hit("Try Spirals");
    await hit("Start training");
    await see(".pgCoach h2", "Spirals separated");
    await hit("Test on fresh points");
    await see(".pgField b", "249 / 256");
    await hit("Try Overfitting");
    await hit("Start training");
    await hit("Choose a stopping point");
    await click(
      page.locator("#stop-options button").filter({ hasText: "Pass 600" }),
    );
    await see(".pgDelta", "227 of 256");
    await click(
      page.locator("#stop-options button").filter({ hasText: "Pass 200" }),
    );
    await see(".pgDelta", "252 of 256");
    await see(".pgCoach h2", "Overfitting spotted");
    await button("Try Free lab").waitFor();
    await snap("overfit");
    await go("Cars");
    await snap("grid");
    await hit("Start first heat");
    await see(".pgRace .pgCoach h2", "Left the road");
    await see(".pgRace .pgMark", "17.6%");
    await hit("Copies");
    await hit("Next result");
    await see(".pgRace .pgMark", "17.6%");
    await hit("Fine");
    await see(".pgRace .pgCoach", "Exact copies");
    await hit("Reset track");
    await hit("Finish heat");
    await hit("Race speed 16");
    await hit("Follow leader");
    await hit("Evolve generation 2");
    await see(".pgRace .pgMark", "32.3%");
    await snap("chase");
    await hit("Full track");
    for (let i = 0; i < 3; i++) await hit("Next result");
    await see(".pgRace .pgMark", "100.0%");
    await see(".pgRace .pgBar", "Best lap · 11.22 s");
    await snap("clear");
    await click(page.getByRole("button", { name: /Test #\d+ on Summit/ }));
    await see(".pgTransferStats", "11.22 s");
    const time = page.getByLabel("Test drive time");
    const max = +(await time.inputValue());
    await hit("Play replay");
    await page.waitForFunction(() => {
      const t = document.querySelector(".pgReplay input");
      return t.valueAsNumber > 0 && t.valueAsNumber < +t.max;
    });
    await hit("Pause replay");
    const paused = +(await time.inputValue());
    assert.ok(paused > 0 && paused < max);
    await page.waitForTimeout(80);
    assert.equal(+(await time.inputValue()), paused);
    await page.getByLabel("Test drive time").press("Home");
    await see(".pgTransfer label", "0.00 s");
    await click(
      page.getByRole("dialog").getByRole("button", { name: "Close" }),
    );
    await see(".pgRace .pgBar", "Best lap · 11.22 s");
    await hit("Train new drivers on Summit");
    await hit("Finish heat");
    await see(".pgRace .pgCoach", "Missed the bend");
    await see(".pgRace .pgCoach", "Track position jumped");
    await click(page.getByLabel("Auto-evolve until a lap is complete"));
    await hit("Evolve generation 2");
    await see(".pgRace .pgCount", "2 / 3");
    await hit("Train new drivers on Switchback");
    await hit("Finish heat");
    for (let i = 1; i < 9; i++) await hit("Next result");
    await see(".pgRace .pgCount", "3 / 3");
    await snap("portfolio");
    await go("Walkers");
    await see(".ar-sub", "Generation 1");
    assert.ok(await button("Race").isDisabled());
    await snap("arena");
    await hit("Start training");
    await see(".ar-readout", "Fallen");
    await see(".ar-story", "Selection");
    await see(".ar-readout", "0.00 m");
    await see(".ar-selection", "3 scored");
    await snap("selection");
    await see(".ar-motion", "G1 best #24");
    await hit("Replay winner #24");
    await see(".ar-readout", "#24");
    await hit("Finish replay");
    await hit("Back to training");
    await hit("Train 4 more");
    await hit("Compare Gen 1 vs Gen 5");
    await hit("Finish replay");
    await see(".ar-story", "gain of 0.99 m");
    await snap("comparison");
    await hit("Back to training");
    assert.equal(await button("Replay champion").count(), 0);
    await page.getByRole("button", { name: /^Replay winner #/ }).click();
    await hit("Finish replay");
    await see(".ar-readout", "1.38 m");
    await hit("Back to training");
    const configure = async (equal) => {
      await hit("Team setup");
      await page.getByLabel("Vesper seed").fill("42");
      await page.getByLabel("Kestrel mutation").selectOption("0.15");
      await page
        .getByLabel("Vesper mutation")
        .selectOption(equal ? "0.15" : "0.7");
      await page.getByLabel("Fast-forward").selectOption("8");
      if (!equal) await snap("setup");
      await hit("Apply setup");
      await page.locator(".ar-warming").waitFor({ state: "hidden" });
      await see(".ar-sub", "Generation 8");
    };
    await configure(false);
    await hit("Race champions");
    await hit("Start race");
    await hit("Pause");
    await hit("Follow");
    await hit("Finish Race");
    await see(".ar-rank", "Vesper wins");
    await snap("race");
    await hit("Try five new courses");
    await hit("Run tournament");
    await hit("Finish Tournament");
    await see(".ar-rank", "36.43 m");
    const courses = page.locator(".ar-breakdown tbody tr");
    const scores = await courses.allTextContents();
    assert.equal(scores.length, 5);
    await snap("cup");
    await hit("Run again");
    await hit("Finish Tournament");
    assert.deepEqual(await courses.allTextContents(), scores);
    await configure(true);
    await hit("Tournament");
    await hit("Finish Tournament");
    assert.equal(await courses.filter({ hasText: "Tie" }).count(), 5);
    await snap("tie");
    await go("Train");
    await hit("Rings");
    await hit("Reset challenge");
    await hit("Start training");
    await page.waitForTimeout(380);
    await go("Walkers");
    await page.waitForTimeout(400);
    await go("Train");
    await button("Continue training").waitFor();
    const pass = await page.locator(".pgTeach .pgBar span").textContent();
    await page.waitForTimeout(350);
    assert.equal(
      await page.locator(".pgTeach .pgBar span").textContent(),
      pass,
    );
    assert.deepEqual(errors, []);
    await page.close();
    console.log(
      width +
        "px offline " +
        (touch ? "touch" : "keyboard and mouse") +
        " passed",
    );
  }
} finally {
  await browser.close();
}
