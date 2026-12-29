// Check the initial viewport before any interaction can scroll a control into view.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ["--disable-webgl"],
});
const sizes = [
  [320, 640],
  [360, 740],
  [375, 667],
  [390, 844],
  [412, 860],
  [768, 1024],
  [820, 1024],
  [1024, 768],
  [1100, 720],
  [1280, 720],
  [1366, 768],
  [1440, 900],
  [1600, 900],
  [1920, 1080],
];
const url = pathToFileURL(resolve("dist/index.html")).href;
const actions = [
  ["intro", "Switch off one neuron"],
  ["digits", "Mute two neurons"],
  ["academy", "Check answer"],
  ["training", "Start training"],
  ["circuit", "Start first heat"],
  ["arena", "Start training"],
  ["brain", "Follow signal"],
];
try {
  const p = await browser.newPage({ offline: true, reducedMotion: "reduce" });
  p.setDefaultTimeout(15000);
  const errors = [];
  p.on("pageerror", (error) => errors.push(String(error)));
  p.on("request", (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url());
  });
  for (const [slug, label] of actions) {
    await p.goto(url + "#" + slug);
    await p.waitForFunction(
      (hash) =>
        document.title.startsWith("NEURON") &&
        (hash === "intro" ||
          document.querySelector('nav a[aria-current="page"]')?.hash ===
            "#" + hash),
      slug,
    );
    const button = p.getByRole("button", { name: label, exact: true });
    await button.waitFor();
    await p.evaluate(() => document.fonts.ready);
    for (const [width, height] of sizes) {
      await p.setViewportSize({ width, height });
      const failure = await button.evaluate(async (element) => {
        await new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        );
        const { x, y, width, height, bottom, right } =
          element.getBoundingClientRect();
        const nav = document.querySelector("nav");
        if (
          document.documentElement.scrollWidth > innerWidth ||
          (nav && nav.scrollWidth > nav.clientWidth + 1)
        )
          return "page or navigation overflows";
        if (
          x < 0 ||
          y < 0 ||
          bottom > innerHeight + 1 ||
          right > innerWidth + 1
        )
          return "button outside viewport at " + Math.round(bottom);
        if (
          !element.contains(
            document.elementFromPoint(x + width / 2, y + height / 2),
          )
        )
          return "button obscured";
        return "";
      });
      if (failure)
        errors.push(slug + " " + width + "×" + height + " " + failure);
    }
  }
  assert.deepEqual(errors, []);
  console.log(
    actions.length * sizes.length + " first actions in view and unobstructed",
  );
} finally {
  await browser.close();
}
