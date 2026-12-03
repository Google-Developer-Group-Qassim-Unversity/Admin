import assert from "node:assert/strict";

export default async function ({ page, locale }) {
  await page.locator('#student-amount').waitFor();
  assert.equal(await page.getByTestId('student-default').textContent(), '3');
  assert.equal(await page.getByTestId('department-default').textContent(), '6');
  const save = page.getByRole('button', { name: locale === 'ar' ? 'حفظ التعديلات' : 'Save adjustments', exact: true });
  if (await save.count() === 0) {
    assert.equal(await page.locator('#student-amount').isDisabled(), true);
    return;
  }
  let current = { department_id: 11, student: role(3, 2), department: role(6, -1) };
  const saves = [];
  let fail = false;
  await page.route('http://api.test/events/209/points', async (route) => {
    if (route.request().method() === 'PUT') {
      const payload = route.request().postDataJSON();
      saves.push(payload);
      if (fail) return route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ detail: 'Save failed' }) });
      current = { ...current, student: role(3, payload.student_adjustment), department: role(6, payload.department_adjustment) };
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(current) });
  });
  await page.locator('#department-amount').fill('100');
  await page.getByTestId('department-bonus').click();
  assert.equal(await page.getByTestId('student-total').textContent(), '5');
  assert.equal(await page.getByTestId('department-total').textContent(), '106');
  assert.equal(await page.getByTestId('department-event-total').textContent(), '212');
  const submit = async () => {
    const response = page.waitForResponse(r => r.url() === 'http://api.test/events/209/points' && r.request().method() === 'PUT');
    await save.click();
    await response;
    await page.waitForFunction(() => !document.querySelector('button[type="submit"]')?.disabled);
  };
  await submit(); await submit();
  assert.deepEqual(saves.slice(0, 2), [0, 1].map(() => ({ student_adjustment: 2, department_adjustment: 100 })));
  await page.getByTestId('student-discount').click();
  await page.locator('#student-amount').fill('1');
  await page.getByTestId('department-discount').click();
  await page.locator('#department-amount').fill('10');
  assert.equal(await page.getByTestId('student-total').textContent(), '2');
  assert.equal((await page.getByTestId('department-total').textContent()).replace(/\p{Cf}/gu, ''), '-4');
  await page.locator('#student-amount').fill('');
  assert.equal(await save.isDisabled(), true);
  await page.locator('#student-amount').fill('1.5');
  assert.equal(await save.isDisabled(), true);
  await page.locator('#student-amount').fill('1');
  fail = true; await submit();
  assert.equal(await page.locator('#student-amount').inputValue(), '1');
  fail = false; await submit();
  assert.deepEqual(saves.at(-1), { student_adjustment: -1, department_adjustment: -10 });
  await page.reload();
  await page.locator('#student-amount').waitFor();
  assert.equal(await page.locator('#student-amount').inputValue(), '1');
  assert.equal(await page.getByTestId('student-discount').getAttribute('aria-pressed'), 'true');
  await page.getByRole('button', { name: locale === 'ar' ? 'إزالة التعديل' : 'Remove adjustment' }).first().click();
  assert.equal(await page.getByTestId('student-total').textContent(), '3');
}

function role(base, adjustment) {
  return { default_points: base, adjustment, points_per_award: base + adjustment, award_count: 2, event_total: (base + adjustment) * 2 };
}
