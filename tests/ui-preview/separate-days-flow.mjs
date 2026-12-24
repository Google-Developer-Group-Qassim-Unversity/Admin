// Booking days apart through the real calendar: a run, a day left out, and a look at a day that can't be booked.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";

export default async function ({ page, locale, theme, viewport, out }) {
  const { booking } = JSON.parse(await readFile(new URL(`../../messages/${locale}.json`, import.meta.url), "utf8"));
  const now = new Date();
  // Next month, where every day but the 12th is open.
  const month = new Date(Date.UTC(now.getFullYear(), now.getMonth() + 1, 1));
  const iso = (n) => new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth(), n)).toISOString().slice(0, 10);
  const department = { id: 12, name: "Artificial Intelligence", ar_name: "الذكاء الاصطناعي" };
  await page.route("**/pipeline/calendar?*", async (route) => {
    const url = new URL(route.request().url());
    const days = [];
    for (let day = new Date(`${url.searchParams.get("from")}T00:00:00Z`); day <= new Date(`${url.searchParams.get("to")}T00:00:00Z`); day.setUTCDate(day.getUTCDate() + 1)) {
      const date = day.toISOString().slice(0, 10);
      const taken = date === iso(12);
      days.push({ date, status: taken ? "booked" : "open", requests: taken ? [{ id: "other", title: "AI workshop", stage: "in_review", department, dates: [date] }] : [] });
    }
    await route.fulfill({ json: { today: iso(1), first_bookable_date: iso(1), days } });
  });
  let sent;
  await page.route("**/pipeline/overlaps?*", (route) => route.fulfill({ json: { requests: [] } }));
  await page.route("**/pipeline/requests", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    sent = route.request().postDataJSON();
    await route.fulfill({ status: 201, json: { id: "r1" } });
  });
  await page.reload({ waitUntil: "networkidle" });
  const day = (n) => page.locator(`[data-date="${iso(n)}"]`);
  if (!(await day(15).count())) await page.getByRole("button", { name: locale === "ar" ? "الشهر الجاي" : "Next month" }).first().click();
  await day(7).click();
  await day(9).click();
  await day(8).click();
  const shot = (name) => page.screenshot({ path: path.join(out, `${name}-${viewport}-${locale}-${theme}.png`) });
  await page.waitForTimeout(500);
  await shot("apart");
  await day(12).click();
  await page.waitForTimeout(500);
  await shot("apart-refused");
  // A picked day is the way back, and stays picked.
  await day(7).click();
  await page.getByRole("button", { name: booking.book.button, exact: true }).click();
  await page.waitForURL("**/pipeline/requests/r1*");
  assert.deepEqual(sent.dates, [iso(7), iso(9)]);
}
