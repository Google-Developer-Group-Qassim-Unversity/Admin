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
  // Two of the three accepted applicants have had their email: both go back to "not emailed" at once.
  const menu = page.locator('main').getByRole('button', { name: m.applicants.menu.label, exact: true });
  const again = page.getByRole('menuitem', { name: m.applicants.menu.resend.replace('{count}', '2'), exact: true });
  await menu.click();
  await again.waitFor();
  await page.screenshot({ path: path.join(out, `menu-${viewport}-${locale}-${theme}.png`) });
  await page.waitForTimeout(250);
  if (viewport.startsWith('phone')) assert.ok((await again.boundingBox()).height >= 44);
  await again.click();
  await page.getByText('Wait for the current acceptance email send to finish', { exact: true }).waitFor();
  fail = false;
  await menu.click();
  await again.click();
  await page.waitForTimeout(300);
  assert.equal(requests.length, 2);
  assert.ok(rows.every(row => row.is_accepted && !row.is_invited));
  await menu.click();
  await page.getByRole('menuitem', { name: m.applicants.menu.refresh, exact: true }).waitFor();
  assert.equal(await page.getByRole('menuitem').filter({ hasText: m.applicants.menu.resend.split('(')[0] }).count(), 0, 'cleared rows cannot be cleared again');
}
