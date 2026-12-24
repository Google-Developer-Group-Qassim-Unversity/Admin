// Shared Radix motion on real consumers, including a Popover inside a Dialog.
import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export default async function exercise({ page, locale, theme, viewport, out }) {
  const m = JSON.parse(await readFile(new URL(`../../messages/${locale}.json`, import.meta.url), "utf8"));
  const route = new URL(page.url()).pathname;
  const evidence = {};
  const state = (locator) => locator.evaluate((node) => ({
    state: node.dataset.state, name: getComputedStyle(node).animationName,
    duration: getComputedStyle(node).animationDuration, opacity: getComputedStyle(node).opacity,
    animations: node.getAnimations().filter((animation) => animation.playState === "running").length,
  }));
  const settled = async (locator, key) => {
    await locator.waitFor();
    await page.waitForTimeout(230);
    evidence[`${key}-open`] = await state(locator);
    assert.equal(evidence[`${key}-open`].opacity, "1");
    assert.equal(evidence[`${key}-open`].animations, 0, "no overlapping or repeating motion at rest");
  };
  const exit = async (locator, key, duration = "0.2s", check) => {
    // Hoverable tooltips keep a pointer grace period before entering closed state.
    await page.waitForFunction(({ id, slot }) => (id ? document.getElementById(id) : document.querySelector(`[data-slot="${slot}"]`))?.dataset.state === "closed", {
      id: await locator.getAttribute("id"), slot: await locator.getAttribute("data-slot"),
    });
    await page.waitForTimeout(35);
    evidence[`${key}-exit`] = await state(locator);
    assert.equal(evidence[`${key}-exit`].state, "closed");
    assert.equal(evidence[`${key}-exit`].name, "exit");
    assert.equal(evidence[`${key}-exit`].duration, duration);
    assert.equal(evidence[`${key}-exit`].animations, 1);
    if (check) await check();
    await locator.waitFor({ state: "hidden" });
  };
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const dialog = page.locator('[data-slot="dialog-content"]');
  if (route === "/manage-members") {
    await page.getByRole("button", { name: m.createMember.createMember, exact: true }).click();
    await settled(dialog, "members-dialog");
    await dialog.locator("#name").fill("Kept during exit");
    await dialog.locator("#gender").click();
    const select = page.locator('[data-slot="select-content"]');
    await settled(select, "members-select");
    assert.equal(evidence["members-select-open"].duration, "0.15s");
    await page.keyboard.press("Escape");
    await select.waitFor({ state: "hidden" });
    assert.equal(await dialog.getAttribute("data-state"), "open");
    await page.screenshot({ path: path.join(out, `members-dialog-${viewport}-${locale}-${theme}.png`) });
    await dialog.locator('[data-slot="dialog-close"]').evaluate((node) => node.click());
    await exit(dialog, "members-dialog", "0.2s", async () => assert.equal(await dialog.locator("#name").inputValue(), "Kept during exit"));
    await page.getByRole("button", { name: m.createMember.createMember, exact: true }).click();
    await settled(dialog, "members-reopen");
    assert.equal(await dialog.locator("#name").inputValue(), "", "form resets after exit");
    await dialog.locator('[data-slot="dialog-close"]').evaluate((node) => node.click());
    await exit(dialog, "members-reopen");
    await page.getByRole("button", { name: m.manageMembersPage.batchImport, exact: true }).click();
    await settled(dialog, "members-batch");
    await dialog.locator("#batch-token").fill("Kept during exit");
    await dialog.locator('[data-slot="dialog-close"]').evaluate((node) => node.click());
    await exit(dialog, "members-batch", "0.2s", async () => assert.equal(await dialog.locator("#batch-token").inputValue(), "Kept during exit"));
    await page.locator('main [data-slot="dropdown-menu-trigger"]:visible').first().click();
    const menu = page.locator('[data-slot="dropdown-menu-content"]');
    await settled(menu, "members-menu");
    await page.keyboard.press("Escape");
    await exit(menu, "members-menu", "0.15s");
  } else if (route === "/settings/semesters") {
    await page.getByRole("button", { name: m.semestersPage.addSemester, exact: true }).click();
    await settled(dialog, "semester-dialog");
    await dialog.locator("#semester-start").click();
    const popover = page.locator('[data-slot="popover-content"]');
    await settled(popover, "calendar-in-dialog");
    await page.screenshot({ path: path.join(out, `calendar-in-dialog-${viewport}-${locale}-${theme}.png`) });
    await page.keyboard.press("Escape");
    await exit(popover, "calendar-in-dialog");
    assert.equal(await dialog.getAttribute("data-state"), "open", "Escape closes only the top layer");
    assert.equal(await dialog.locator("#semester-start").evaluate((node) => node === document.activeElement), true);
    await dialog.locator('[data-slot="dialog-close"]').evaluate((node) => node.click());
    await exit(dialog, "semester-dialog");
    await page.locator('main button[title]:visible').filter({ hasText: m.semestersPage.editSr.split("{name}")[0] }).first().click();
    await settled(dialog, "semester-edit");
    const editTitle = await dialog.locator('[data-slot="dialog-title"]').innerText();
    await dialog.locator('[data-slot="dialog-close"]').evaluate((node) => node.click());
    await exit(dialog, "semester-edit", "0.2s", async () => assert.equal(await dialog.locator('[data-slot="dialog-title"]').innerText(), editTitle));
    await page.locator('main button[title]:visible').filter({ hasText: m.semestersPage.deleteSr.split("{name}")[0] }).first().click();
    const alert = page.locator('[data-slot="alert-dialog-content"]');
    await settled(alert, "semester-delete");
    const deleteTitle = await alert.locator('[data-slot="alert-dialog-title"]').innerText();
    await alert.getByRole("button", { name: m.common.actions.cancel, exact: true }).first().evaluate((node) => node.click());
    await exit(alert, "semester-delete", "0.2s", async () => assert.equal(await alert.locator('[data-slot="alert-dialog-title"]').innerText(), deleteTitle));
  } else if (route.endsWith("/content")) {
    const addLink = page.getByRole("button", { name: m.eventContent.addRecordingLink, exact: true }).first();
    await addLink.focus();
    await addLink.press("Enter");
    await settled(dialog, "content-link");
    await dialog.locator("#content-link-label").fill("Kept during exit");
    await dialog.locator('[data-slot="dialog-close"]').evaluate((node) => node.click());
    await exit(dialog, "content-link", "0.2s", async () => assert.equal(await dialog.locator("#content-link-label").inputValue(), "Kept during exit"));
    await page.locator('main input[type="file"]').first().setInputFiles({ name: "kept.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4") });
    await settled(dialog, "content-upload");
    await dialog.locator('[data-slot="dialog-close"]').evaluate((node) => node.click());
    await exit(dialog, "content-upload", "0.2s", async () => assert.ok((await dialog.innerText()).includes("kept.pdf")));
  }
  assert.equal(await page.locator('[data-slot$="-overlay"]').count(), 0, "no orphaned overlays");
  await writeFile(path.join(out, `${route.replaceAll("/", "-")}-${viewport}-${locale}-${theme}.json`), JSON.stringify(evidence, null, 2));
}
