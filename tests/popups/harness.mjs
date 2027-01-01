// Draws the real components/ui parts on a long page in Chromium, with the classic scrollbar that
// takes its own room (headless Chromium hides it otherwise, and the faults with it).
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { build } from "esbuild";
import { chromium } from "playwright";

const root = path.resolve(import.meta.dirname, "../..");

export async function openHarness() {
  const require = createRequire(import.meta.url);
  const tailwind = require("@tailwindcss/postcss");
  const postcss = createRequire(require.resolve("@tailwindcss/postcss"))("postcss");
  const from = path.join(root, "app/globals.css");
  const { css } = await postcss([tailwind({ base: root })]).process(await readFile(from, "utf8"), { from });
  const bundle = await build({
    entryPoints: [path.join(import.meta.dirname, "entry.jsx")],
    bundle: true,
    write: false,
    format: "iife",
    jsx: "automatic",
    logLevel: "error",
    alias: { "@": root },
    define: { "process.env.NODE_ENV": '"production"' },
  });
  // GitHub's runners ship Chrome.
  const executablePath = [process.env.CHROMIUM_PATH, "/usr/bin/chromium", "/usr/bin/google-chrome"].find((file) => file && existsSync(file));
  const browser = await chromium.launch({ executablePath, ignoreDefaultArgs: ["--hide-scrollbars"] });

  const openPage = async (dir, { width = 1280, height = 800 } = {}) => {
    const page = await browser.newPage({ viewport: { width, height } });
    page.on("pageerror", (error) => { throw error; });
    await page.setContent(`<!doctype html><html lang="${dir === "rtl" ? "ar" : "en"}" dir="${dir}"><head><style>${css}</style></head><body class="antialiased"><div id="root"></div></body></html>`);
    await page.addScriptTag({ content: bundle.outputFiles[0].text });
    await page.evaluate(() => window.scrollTo(0, 300));
    return page;
  };
  return { openPage, close: () => browser.close() };
}

/** Everything that would move if the page lost its scrollbar or its place. */
export const layout = (page) =>
  page.evaluate(() => {
    const box = (id) => {
      const { left, right, top } = document.getElementById(id).getBoundingClientRect();
      return [left, right, top];
    };
    return {
      scrollY: window.scrollY,
      content: box("content"),
      sticky: box("sticky"),
      fixed: box("fixed"),
    };
  });

/** The page scrolls, so its scrollbar is there. */
export const pageScrolls = (page) =>
  page.evaluate(() => {
    const shown = (element) => getComputedStyle(element).overflowY;
    // The body's overflow is the page's as long as <html> has none of its own.
    return !["hidden", "clip"].includes(shown(document.documentElement)) && !["hidden", "clip"].includes(shown(document.body));
  });

/** Where an open popup grows from, next to the control that opened it. */
export const growth = async (page, trigger, slot) => {
  // Radix parks a popup above the page until it knows its place.
  await page.waitForFunction((slot) => !document.querySelector(`[data-slot="${slot}"]`).parentElement.style.transform.includes("-200%"), slot);
  return page.evaluate(
    ([triggerId, slot]) => {
      const content = document.querySelector(`[data-slot="${slot}"]`);
      const box = content.parentElement.getBoundingClientRect();
      const control = document.getElementById(triggerId).getBoundingClientRect();
      const [x, y] = getComputedStyle(content).transformOrigin.split(" ").map(parseFloat);
      const nearest = (at, edges) => Object.entries(edges).sort((a, b) => Math.abs(at - a[1]) - Math.abs(at - b[1]))[0][0];
      return {
        side: content.dataset.side,
        origin: [nearest(y, { top: 0, bottom: box.height }), nearest(x, { left: 0, center: box.width / 2, right: box.width })].join(" "),
        // How far that point is, sideways, from the control.
        away: Math.round(Math.max(control.left - (box.left + x), box.left + x - control.right, 0)),
      };
    },
    [trigger, slot],
  );
};
