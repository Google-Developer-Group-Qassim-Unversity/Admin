# UI preview

Screenshots real admin pages on a phone and a desktop without a Clerk session
or a backend. `shoot.mjs` bundles the actual pages inside the actual `AppShell`
(`entry.jsx`), compiles `app/globals.css`, stubs Clerk and Next's router
(`stubs/`), and answers every API call from `fixtures/*.mjs`.

```bash
pnpm fonts                       # once: Thmanyah Sans, or screenshots use Tajawal
node tests/ui-preview/shoot.mjs --routes /,/pipeline,/events/209 \
  --viewports phone,desktop --locales ar,en --themes light,dark
```

Every capture checks for horizontal page overflow and exits non-zero on failure.
Use `--viewports phone-small` to check 360px screens as well.

Options: `--out dir` (default `.preview-shots/`, git-ignored), `--full` for a
full-page capture, `--scroll 600` to capture lower down. It uses
`CHROMIUM_PATH`, or `/usr/bin/chromium` when present
(`pnpm exec playwright install chromium` otherwise).

- **Run it from the repo root.** `--routes` defaults to `/`, `--locales` to `ar`
  and `--themes` to `light`, so pass all four flags to cover a page properly.
- **Routes** are listed in `entry.jsx`. Server-component pages are replaced by
  the client component they render. A new page needs a line in `ROUTES`.
- **Fixtures**: each file default-exports
  `[{ method?, path: RegExp, status?, body | (ctx) => body }]`, matched against
  the API path. Unmatched GETs answer `[]` and are listed after the run, so you
  can see which fixtures a page still needs. Keep one file per area.
- **First match wins**, and files load in alphabetical order. To override a
  path that `core.mjs` already answers, name your file so it sorts first (as
  `a-engage.mjs` does).
- The signed-in preview user is a super admin with every permission
  (`ALL_PERMS` in `core.mjs`), acting for every department.
- Page errors and console errors are printed under each screenshot, and make
  the run exit non-zero.

This is a visual check with sample data, not an integration test: the real
browser test for Club Structure lives in `tests/club-structure/`.

The Mail flow check drives lookup, filters, pagination, polling, the row shape
in All, details, retry, copy, the certificate sample (error, retry, another
name), the phone/desktop preview and its full-size dialog, historical null
content, reuse, test mail, capacity capping, confirmation,
discard, queued mail, and the empty and error states. It uses the same API
fixtures, checks 44px targets on phones, and captures the open composer and drawers:

```bash
node tests/ui-preview/shoot.mjs --routes /manage-emails --viewports phone,phone-small,desktop --locales ar,en --themes light,dark --exercise tests/ui-preview/mail-flow.mjs --out .preview-shots/mail/flow
```

`--exercise <module>` runs that module's default export with
`{ page, locale, theme, viewport, out }` before the final screenshot.

The composer check covers help popovers, slider direction and keyboard steps,
capacity markers, live address parsing, retained invalid addresses, audience
state, the phone preview, the discard guard, and reduced motion. It captures
mid-close PNGs and JSON evidence that the closed content remains mounted with
its exit animation running. One desktop case also checks Dialog, AlertDialog
and Popover exit attributes. All mail requests stay inside the fixture harness.

```bash
node tests/ui-preview/shoot.mjs --routes /manage-emails --viewports phone,phone-small,desktop --locales ar,en --themes light,dark --exercise tests/ui-preview/composer-flow.mjs --out .preview-shots/mail-v2-composer
pnpm test # Pure email-parser cases using Node's strip-types runner.
```

Review checks cover certificate sample HTTP/network failures, a delayed sample
response after changing sends, and resetting recipient/preview state. Shared
motion checks exercise Members, Semesters, and event dialogs, including a
calendar popover inside a dialog, hover/keyboard tooltip states, and filled forms
that retain their values and titles throughout the exit. These only
read fixture data and open/close controls; they do not submit forms.

```bash
node tests/ui-preview/shoot.mjs --routes /manage-emails --viewports phone-small,desktop --locales ar,en --themes light,dark --exercise tests/ui-preview/mail-review.mjs --out .preview-shots/mail-v2-review/edge
node tests/ui-preview/shoot.mjs --routes /manage-members,/settings/semesters,/events/209/manage,/events/209/responses,/events/209/attendance,/events/209/content --viewports phone,desktop --locales ar,en --themes light,dark --exercise tests/ui-preview/motion-review.mjs --out .preview-shots/mail-v2-review/shared
```

The event deletion check opens the super-admin modal, inspects submissions,
checks pagination and resource links, and captures both active and quiet examples:

```bash
node tests/ui-preview/shoot.mjs --routes /events/209/edit --viewports phone,phone-small,desktop --locales ar,en --themes light,dark --exercise tests/ui-preview/deletion-flow.mjs --out .preview-shots/deletion
node tests/ui-preview/shoot.mjs --routes /events/209/edit --as dept --viewports phone,desktop --locales ar,en --themes light,dark --exercise tests/ui-preview/deletion-permissions.mjs
```

The double-booking check opens the super-admin booking warning with draft and
published bookings, verifies the available choices and email notice, and confirms
that both bookings are kept:

```bash
node tests/ui-preview/shoot.mjs --routes '/pipeline?book=1' --viewports phone,desktop --locales ar,en --themes light,dark --exercise tests/ui-preview/double-booking-flow.mjs --out .preview-shots/double-booking
```

The Manage points check verifies both role defaults, bonus/discount previews, whole-event totals, repeated saves, invalid amounts, failed saves, reloads, and clearing an adjustment. With `--as design` it verifies read-only access.

```bash
node tests/ui-preview/shoot.mjs --routes /events/209/points --viewports phone,desktop --locales ar,en --themes light,dark --exercise tests/ui-preview/attendance-points-flow.mjs --out .preview-shots/manage-points-flow
```

The acceptance-email reset check covers mixed selections, retry after a blocked
send, successful clearing, preserved acceptance, refreshed data, and disabled
reset actions after clearing:

```bash
node tests/ui-preview/shoot.mjs --routes /events/209/responses --viewports phone-small,desktop --locales ar,en --themes light,dark --exercise tests/ui-preview/reset-email-flow.mjs --out .preview-shots/reset-email
```
