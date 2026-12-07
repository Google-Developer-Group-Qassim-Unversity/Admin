import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { MEMBERS } from './fixtures/events.mjs';

export default async function exercise({ page, locale, theme, viewport, out }) {
  const m = JSON.parse(await readFile(new URL(`../../messages/${locale}.json`, import.meta.url), 'utf8'));
  let rows = MEMBERS.slice(0, 3).map((member, i) => ({
    member, submission_id: 9000 + i, submitted_at: '2026-11-01T10:00:00',
    form_type: 'registration', submission_type: 'none', is_accepted: true,
    is_invited: i < 2, event_id: 209, form_id: 70, google_submission_value: '', google_form_id: '',
  }));
  await page.route('**/events/submissions/209', route => route.fulfill({ json: rows }));
  let fail = true;
  const requests = [];
  await page.route('**/submissions/reset-email-sent/209', async route => {
    assert.equal(route.request().method(), 'PUT');
    const ids = route.request().postDataJSON();
    requests.push(ids);
    assert.deepEqual([...ids].sort(), [9000, 9001]);
    if (fail) return route.fulfill({ status: 409, json: { detail: 'Wait for the current acceptance email send to finish' } });
    rows = rows.map(row => ids.includes(row.submission_id) ? { ...row, is_invited: false } : row);
    return route.fulfill({ json: { status: 'success' } });
  });
  await page.reload({ waitUntil: 'networkidle' });
  const selectPage = page.locator('[role=checkbox]:visible').first();
  await selectPage.click();
  const reset = page.getByRole('button', { name: m.responses.clearEmailSent, exact: true }).filter({ visible: true });
  await reset.waitFor();
  assert.equal(await reset.isEnabled(), true);
  await page.screenshot({ path: path.join(out, `selected-${viewport}-${locale}-${theme}.png`) });
  if (viewport.startsWith('phone')) {
    const box = await reset.boundingBox();
    assert.ok(box.height >= 44);
    assert.ok(box.x >= 0 && box.x + box.width <= 360);
  }
  await reset.click();
  await page.getByText('Wait for the current acceptance email send to finish', { exact: true }).waitFor();
  assert.equal(await reset.isEnabled(), true, 'failure retains selection for retry');
  fail = false;
  await reset.click();
  await reset.waitFor({ state: 'hidden' });
  assert.equal(requests.length, 2);
  assert.ok(rows.every(row => row.is_accepted && !row.is_invited));
  await selectPage.click();
  assert.equal(await reset.isDisabled(), true, 'cleared rows cannot be cleared again');
}
