// The Give points sheet on /points/log: typing part of a name completes it, a
// reason fills the amount, groups add and remove, and winners add three
// placements. Leaves the sheet open, scrolled to the groups, for the shot.
// Nothing is sent: the run stops before Give.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

export default async function ({ page, locale }) {
  const ar = locale === "ar";
  const m = JSON.parse(await readFile(new URL(`../../messages/${locale}.json`, import.meta.url), "utf8")).pointsLayout;
  await page.getByRole("link", { name: m.give, exact: true }).click();
  const sheet = page.getByRole("dialog");
  const title = sheet.locator("#give-title");
  await title.waitFor();
  await title.fill("مقال الروبوتات-هندسة الميكاترونيكس");

  // Part of a department's name, then Enter, picks it.
  const who = sheet.getByRole("combobox").first();
  await who.fill(ar ? "روبو" : "robo");
  await sheet.getByRole("option").first().waitFor();
  await who.press("Enter");
  assert.equal(await sheet.getByRole("button", { name: ar ? "شيل الروبوتات" : "Remove Robotics" }).count(), 1);

  // A reason chip fills the amount.
  await sheet.getByRole("button", { name: ar ? /نشر محتوى تعليمي/ : /Publishing educational content/ }).click();
  assert.equal(await sheet.getByRole("spinbutton").first().inputValue(), "10");

  // "Other reason" searches the whole list.
  await sheet.getByRole("button", { name: ar ? "سبب آخر" : "Other reason" }).click();
  await page.getByRole("option", { name: ar ? /تعاون مع جمعية خارجية/ : /Working with an outside society/ }).waitFor();
  await page.keyboard.press("Escape");

  // A second group can be removed again.
  const addGroup = sheet.getByRole("button", { name: ar ? "أضف مستلمين ثانيين بنقاط مختلفة" : "Add others with a different amount" });
  await addGroup.click();
  const removeSecond = sheet.getByRole("button", { name: ar ? "احذف المجموعة 2" : "Remove group 2" });
  await removeSecond.click();
  assert.equal(await removeSecond.count(), 0);

  // Winners add three member groups at 6 · 5 · 4.
  await sheet.getByRole("button", { name: ar ? /فائزين مسابقة/ : /Competition winners/ }).click();
  const amounts = await sheet.getByRole("spinbutton").evaluateAll((els) => els.map((e) => e.value));
  assert.deepEqual(amounts, ["10", "6", "5", "4"]);
  await sheet.getByRole("button", { name: ar ? "احذف المجموعة 2" : "Remove group 2" }).scrollIntoViewIfNeeded();
}
