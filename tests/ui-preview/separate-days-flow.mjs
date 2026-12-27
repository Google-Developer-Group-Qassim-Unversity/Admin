// Booking days apart through the real calendar: days picked and dropped, and a look at a day that can't be booked.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";

export default async function ({ page, locale, theme, viewport, out }) {
  const { booking } = JSON.parse(await readFile(new URL(`../../messages/${locale}.json`, import.meta.url), "utf8"));
  const now = new Date();
  // Days of the week after next, counted from its Sunday. The calendar opens on five weeks, so all of them show.
  const iso = (n) => new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay() + 14 + n)).toISOString().slice(0, 10);
  const department = { id: 12, name: "Artificial Intelligence", ar_name: "الذكاء الاصطناعي" };
  await page.route("**/pipeline/calendar?*", async (route) => {
    const url = new URL(route.request().url());
    const days = [];
    for (let day = new Date(`${url.searchParams.get("from")}T00:00:00Z`); day <= new Date(`${url.searchParams.get("to")}T00:00:00Z`); day.setUTCDate(day.getUTCDate() + 1)) {
      const date = day.toISOString().slice(0, 10);
      const taken = date === iso(6);
      days.push({ date, status: taken ? "booked" : "open", requests: taken ? [{ id: "other", title: "AI workshop", stage: "in_review", department, dates: [date] }] : [] });
    }
    await route.fulfill({ json: { today: iso(-14), first_bookable_date: iso(-10), days } });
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
  await day(1).click();
  await day(3).click();
  await day(2).click();
  await day(4).click();
  // A picked day is dropped by the same tap that picked it.
  await day(2).click();
  await day(4).click();
  const shot = (name) => page.screenshot({ path: path.join(out, `${name}-${viewport}-${locale}-${theme}.png`) });
  await page.waitForTimeout(500);
  await shot("apart");
  await day(6).click();
  await page.waitForTimeout(500);
  await shot("apart-refused");
  // Looking at a taken day keeps the picked ones, and says the way back to them.
  assert.equal(await page.getByRole("button", { name: booking.book.button, exact: true }).count(), 0);
  await page.getByRole("button", { name: locale === "ar" ? "ارجع لها" : "Back to them", exact: true }).click();
  await page.getByRole("button", { name: booking.book.button, exact: true }).click();
  await page.waitForURL("**/pipeline/requests/r1*");
  assert.deepEqual(sent.dates, [iso(1), iso(3)]);
}
