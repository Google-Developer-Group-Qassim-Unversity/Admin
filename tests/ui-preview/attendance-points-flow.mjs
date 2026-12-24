import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

export default async function ({ page, locale }) {
  const m = JSON.parse(await readFile(new URL(`../../messages/${locale}.json`, import.meta.url), "utf8")).eventPoints;
  const student = page.getByTestId("student-total");
  const department = page.getByTestId("department-total");
  await student.waitFor();
  const save = page.getByRole("button", { name: m.save, exact: true });
  if (await student.isDisabled()) return assert.equal(await save.count(), 0, "read-only accounts get no save");

  let current = { department_id: 11, student: role(3, 2), department: role(6, -1) };
  const saves = [];
  let fail = false;
  await page.route("http://api.test/events/209/points", async (route) => {
    if (route.request().method() === "PUT") {
      const payload = route.request().postDataJSON();
      saves.push(payload);
      if (fail) return route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ detail: "Save failed" }) });
      current = { ...current, student: role(3, payload.student_adjustment), department: role(6, payload.department_adjustment) };
    }
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(current) });
  });
  await page.reload();
  await student.waitFor();
  assert.equal(await student.inputValue(), "5");
  assert.equal(await department.inputValue(), "5");
  assert.equal(await save.count(), 0, "nothing to save yet");

  const submit = async () => {
    const response = page.waitForResponse((r) => r.url() === "http://api.test/events/209/points" && r.request().method() === "PUT");
    await save.click();
    await response;
  };
  const step = (input, name) => input.locator("xpath=..").getByRole("button", { name, exact: true });
  await step(student, m.plus.replace("{by}", "5")).click();
  await step(department, m.minus).click();
  assert.equal(await student.inputValue(), "10");
  assert.equal(await department.inputValue(), "4");
  await submit();
  await save.waitFor({ state: "detached" });
  assert.deepEqual(saves[0], { student_adjustment: 7, department_adjustment: -2 });

  await student.fill("");
  assert.equal(await save.isDisabled(), true, "an empty amount can't be saved");
  await student.fill("٤");
  assert.equal(await student.inputValue(), "4", "Arabic digits are read as numbers");
  fail = true;
  await submit();
  await page.getByText("Save failed").waitFor();
  assert.equal(await student.inputValue(), "4", "a failed save keeps the edit");
  fail = false;
  await submit();
  await save.waitFor({ state: "detached" });
  assert.deepEqual(saves.at(-1), { student_adjustment: 1, department_adjustment: -2 });

  await page.reload();
  await student.waitFor();
  assert.equal(await student.inputValue(), "4");
  await page.getByRole("button", { name: m.backToUsual.replace("{points}", "3"), exact: true }).click();
  assert.equal(await student.inputValue(), "3");
}

function role(base, adjustment) {
  return { default_points: base, adjustment, points_per_award: base + adjustment, award_count: 2, event_total: (base + adjustment) * 2 };
}
