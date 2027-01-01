import assert from "node:assert/strict";
import { after, before, test } from "node:test";

import { growth, layout, openHarness, pageScrolls } from "./popups/harness.mjs";

let harness: Awaited<ReturnType<typeof openHarness>>;
before(async () => { harness = await openHarness(); });
after(() => harness?.close());

const POPUPS = [
  ["popover-start", "popover-content", "start"],
  ["popover-center", "popover-content", "center"],
  ["popover-end", "popover-content", "end"],
  ["menu-start", "dropdown-menu-content", "start"],
  ["menu-end", "dropdown-menu-content", "end"],
  ["select", "select-content", "start"],
  ["combobox", "popover-content", "start"],
  ["date", "popover-content", "start"],
] as const;
const WINDOWS = [["dialog", "dialog-content"], ["alert-dialog", "alert-dialog-content"], ["sheet", "sheet-content"]] as const;

for (const dir of ["rtl", "ltr"]) {
  const edge = { start: dir === "rtl" ? "right" : "left", center: "center", end: dir === "rtl" ? "left" : "right" };

  test(`${dir}: a popup grows out of its control, below it and above it`, async () => {
    const page = await harness.openPage(dir);
    for (const [at, side, corner] of [["top", "bottom", "top"], ["bottom", "top", "bottom"]] as const) {
      for (const [name, slot, align] of POPUPS) {
        await page.click(`#${name}-${at}`);
        await page.waitForSelector(`[data-slot="${slot}"][data-side]`);
        assert.deepEqual(await growth(page, `${name}-${at}`, slot), { side, origin: `${corner} ${edge[align]}`, away: 0 }, `${name}, ${at}`);
        await page.keyboard.press("Escape");
        await page.waitForSelector(`[data-slot="${slot}"]`, { state: "detached" });
      }
    }
    await page.close();
  });

  test(`${dir}: a select or a menu leaves the page and its scrollbar alone`, async () => {
    const page = await harness.openPage(dir);
    const rest = await layout(page);
    assert.ok(rest.fixed[1] < 1280, "this browser shows no classic scrollbar, so the test would prove nothing");
    for (const [name, slot] of POPUPS) {
      await page.click(`#${name}-top`);
      await page.waitForSelector(`[data-slot="${slot}"][data-side]`);
      assert.deepEqual(await layout(page), rest, `${name}, open`);
      assert.equal(await pageScrolls(page), true, `${name}: the scrollbar is gone`);
      await page.keyboard.press("Escape");
      await page.waitForSelector(`[data-slot="${slot}"]`, { state: "detached" });
      assert.deepEqual(await layout(page), rest, `${name}, closed`);
    }
    await page.close();
  });

  test(`${dir}: a window over the page locks it without moving it`, async () => {
    const page = await harness.openPage(dir);
    const rest = await layout(page);
    for (const [name, slot] of WINDOWS) {
      await page.click(`#${name}`);
      await page.waitForSelector(`[data-slot="${slot}"]`);
      assert.deepEqual(await layout(page), rest, `${name}, open`);
      assert.equal(await pageScrolls(page), false, `${name}: the page behind still scrolls`);
      if (name === "dialog") {
        await page.click("#select-in-dialog");
        await page.waitForSelector('[data-slot="select-content"]');
        assert.deepEqual(await layout(page), rest, "a select inside a dialog");
        assert.equal(await pageScrolls(page), false, "a select unlocks the page behind its dialog");
        await page.keyboard.press("Escape");
        await page.waitForSelector('[data-slot="select-content"]', { state: "detached" });
        await page.waitForFunction(() => document.activeElement?.id === "select-in-dialog");
      }
      await page.keyboard.press("Escape");
      await page.waitForSelector(`[data-slot="${slot}"]`, { state: "detached" });
      assert.deepEqual(await layout(page), rest, `${name}, closed`);
    }
    // Clerk's account panel locks the page itself: its useScrollLock writes these two on the body.
    await page.evaluate(() => {
      document.body.style.overflow = "hidden";
      document.body.style.paddingRight = `${window.innerWidth - document.documentElement.clientWidth}px`;
    });
    assert.deepEqual(await layout(page), rest, "Clerk's account panel");
    await page.close();
  });

  test(`${dir}: a long list scrolls, by wheel and by keyboard`, async () => {
    const page = await harness.openPage(dir);
    await page.focus("#select-top");
    await page.keyboard.press("Enter");
    const list = page.locator('[data-slot="select-content"]');
    await list.waitFor();
    const scrolled = () => page.evaluate(() => Math.max(...[...document.querySelectorAll('[data-slot="select-content"], [data-slot="select-content"] *')].map((element) => element.scrollTop)));
    await list.hover();
    await page.mouse.wheel(0, 300);
    await page.waitForFunction(() => [...document.querySelectorAll('[data-slot="select-content"], [data-slot="select-content"] *')].some((element) => element.scrollTop > 200));
    assert.ok((await scrolled()) > 200);
    assert.equal(await page.evaluate(() => window.scrollY), 300, "the wheel went to the page");
    await page.keyboard.press("End");
    await page.waitForFunction(() => document.activeElement?.textContent === "option 59");
    await page.keyboard.press("Enter");
    await list.waitFor({ state: "detached" });
    assert.equal(await page.textContent("#select-top"), "option 59");
    await page.waitForFunction(() => document.activeElement?.id === "select-top");
    await page.close();
  });
}
