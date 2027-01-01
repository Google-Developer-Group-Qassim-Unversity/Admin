// The /magazines upload, from picking a PDF to a chosen cover, plus a refused file and an issue with its own cover image.
//   node tests/ui-preview/shoot.mjs --routes /magazines --exercise tests/ui-preview/magazine-upload-flow.mjs
import path from "node:path";

export default async function magazineUploadFlow({ page, locale, theme, viewport, out }) {
  const shot = (name) => page.screenshot({ path: path.join(out, `magazine-${name}-${viewport}-${locale}-${theme}.png`) });
  const pick = (name, mimeType) =>
    page.locator('input[type="file"]').setInputFiles({ name, mimeType, buffer: Buffer.from("%PDF-1.7") });

  await pick("cover.png", "image/png");
  await page.getByRole("alert").waitFor();
  await shot("refused");

  await pick("december-2026.pdf", "application/pdf");
  await page.getByRole("progressbar").waitFor();
  await shot("pages-arriving");
  await page.getByRole("radiogroup").waitFor();
  await page.locator('[role="dialog"] button[aria-pressed]').nth(2).click();
  await shot("ready");
  await page.locator('[role="dialog"] button[type="submit"]').click();
  await page.locator("#magazine-title-error").waitFor();
  await page.keyboard.press("Escape");
  await page.locator('[role="dialog"]').waitFor({ state: "detached" });

  // The second issue is one of the first ones, whose cover is not one of its pages.
  const row = page.locator("main li").nth(1);
  if (viewport.startsWith("phone")) {
    await row.locator('[data-slot="dropdown-menu-trigger"]').click();
    await page.getByRole("menuitem").nth(1).click();
  } else {
    await row.getByRole("button", { name: locale === "ar" ? "تعديل" : "Edit" }).click();
  }
  await page.locator("#magazine-title").waitFor();
  await page.waitForTimeout(400);
}
