# GDG Qassim Admin: design

A guide for anyone, human or agent, building UI here. A new page should look like it was always part of
the console.

The console belongs to the same club as the Website and the iOS app: Google's colours, heavy Arabic
headings, black pill buttons, one yellow pill for where you are. It has its own look on top of that, called
**الشريط** (the ribbon): a blue-lit canvas, white cards that catch light, and one painted card that says what
to do now.

**The code is the source of truth.** Tokens are in `app/globals.css`. Shared pieces are in
`components/flood-card.tsx`, `components/journey.tsx`, `components/event-ribbon.tsx`, `components/gdg.tsx`,
`components/list-card.tsx`, `components/status-badge.tsx`, `components/page-header.tsx`,
`components/app-shell.tsx` and `components/ui/`. If this file and the code disagree, fix the one that is
wrong.

## 0. Three ideas

1. **One line, five stops.** Every event is at one of التجهيز, المتقدمين, الحضور, النقاط, الختام
   (Prepare, Applicants, Attendance, Points, Wrap-up), from the first held day to the last certificate.
   Its state comes from `lib/journey.ts` and is drawn by `event-ribbon.tsx`. Don't invent another progress
   display.
2. **A page starts with what the person came to do.** Setup, history and totals come after it.
3. **One painted card per page.** `FloodCard` is the one thing that asks for something, in the colour of its
   state. Home is the only page that may show more than one. A page with nothing to ask has none.

---

## 1. Colour

| Token | Use |
| --- | --- |
| `bg-background` | The canvas: blue-tinted, lit from two corners. Never plain grey |
| `bg-card`, `.panel` | Cards, bars, fields |
| `bg-surface-2`, `bg-surface-3` | Hover and quiet fills, tracks |
| `text-foreground`, `text-ink-2`, `text-ink-3` | Titles, body, captions |
| `border-line`, `border-line-strong` | Dividers, outline buttons |
| `border-input` | Field edges only: they need 3:1 contrast |
| `bg-primary` | The main button: black in light, white in dark |
| `var(--pill)` + `text-pill-ink` | The yellow gradient: the page you're on, or a count waiting for you |

**Colour is a state.** Nothing is coloured because it looks nice.

| Colour | Means | Examples |
| --- | --- | --- |
| **yellow** | your turn | a request to finish, applicants to answer |
| **red** | late, returned or failed | a hold running out, emails that didn't arrive, delete |
| **blue** | with someone else, or information | a request with Design, the current semester, links |
| **green** | live now, or finished | an event that is on, registration open, everyone confirmed |
| neutral | no state | a member, a setting |

Each has a fill (`bg-green`), a tinted ground (`bg-green-soft`) and a text colour for that ground
(`text-green-ink`). Use soft and ink together.

- **Never brown, never mud.** Yellow text is ink in light and gold on navy in dark, never a darkened or
  dimmed yellow. Don't put a translucent yellow or red over navy: it turns brown or maroon.
- **Inside a `FloodCard` every token already adapts** (`text-ink-2`, a `Button`, `bg-surface-2`), in both
  themes. Nothing inside it sets a colour of its own.
- **Night is navy, not grey.** Dark mode works by itself if you use tokens. Never write a hex value or a
  `dark:` colour outside `globals.css`, except in the drawings.
- A status gets its colour in `components/status-badge.tsx` and nowhere else. For a new kind of status,
  add a map there and show it with `StatePill`.
- Department colours identify a department. They aren't a state.

## 2. Type

- **Tajawal** draws Arabic and **Google Sans** draws Latin letters and digits. Both files are in
  `public/fonts`. Google Sans has Arabic letters of its own, so its `unicode-range` in `globals.css`
  must stay Latin only. Without that, all Arabic text silently changes font.
- Page title 26px at weight 800 or 900. Painted card title 22 to 30px at 900. Section title 19px at 800. Row
  title 15 to 17px at 700. Body 15 to 16px. Caption 13px. Nothing under 12px, except the counter on a tab bar
  icon.
- Signed numbers (`+20`) sit in `dir="ltr"`.
- Rank by weight before size. No all-caps and no label above a heading.
- **Number columns** use `.tabular` and line up on the right in both languages, so units sit under units.
- **Dates and numbers** go through `lib/format.ts` (`useFormatters()`, `useTimeAgo()`,
  `intlLocale()`): the reader's language, Western digits, Gregorian calendar. Never a bare
  `toLocaleString()`, `en-US` or `ar-SA`, or date-fns `format` for display.
- **Mixed directions.** Wrap names, titles and places in `<bdi>`. Use `dir="auto"` only on an element
  that holds nothing else. In a translated sentence, wrap the value with `isolate()`.

## 3. Shape, depth, motion

- Cards and panels `rounded-xl` (20px), painted cards `rounded-4xl` (28px), fields `rounded-lg` (12px), small
  posters 9px. Buttons, chips, counters and tabs are full pills.
- **Light comes from above.** Cards carry `--card-light` and the blue shadow `--e1`; something that floats
  uses `--e2` or `--e3`. Shadows are the canvas's blue, darker. Never a grey or black shadow in light mode.
- Cards never sit inside cards.
- Motion is 140ms for colour and 240ms for movement, and shows a change of state. Respect
  `prefers-reduced-motion`.
- Icons are Lucide, 16 to 20px, 2px stroke. Icons that point somewhere flip in Arabic
  (`rtl:-scale-x-100`). No emoji.
- **Art never sits behind text.** The ribbon in its loop (`LoopArt`) belongs to the large yellow card on home
  and points, and to sign-in. The four faces (`Faces`) belong to empty, finished and lost states.

## 4. Building a page

- Open with `PageHeader`: title, then the page's one main action. A subtitle only when the title can't say it.
- **Lists.** A table inside a card from 1000px up when there are four or more columns to compare.
  Below that, the same records become rows. Rows lead with a poster, a department tile or an avatar.
- **States.** Every list has four: loading (`RowsSkeleton`, never a lone spinner), empty (`EmptyLine`:
  what would be here, and the action that fills it), error (`Alert` with a retry), and content.
- **Forms.** A task with many fields is a page with `FormActions`. A short one is a `Dialog` or `Sheet`,
  which becomes a bottom sheet on phones. Labels sit above fields. Errors sit under the field and say
  what's needed.
- **One main button per area.** The rest are `outline` or `ghost`. A button that opens a picker inside a
  form is `variant="field"`, so it looks like the fields around it. Deleting asks first, with
  `AlertDialog`.
- **Posters** always sit in a 4:5 frame. An upload with another shape is shown whole on a blurred copy of
  itself. With no upload, show a tile in the department's colour.
- Toasts confirm what just happened in one line.

## 5. Phones

Admins run the club from their phones, so every page works at 360px with a thumb.

- Touch targets are at least 44px. Shared controls already grow on touch screens.
- The tab bar has five items; the rest are under المزيد. The page's main button sits above it at 390×844.
- One column. The list comes before secondary numbers.
- Never hide an action to save space. Move it lower.
- Long tasks get a sticky action bar. Nothing depends on hover, and pages never scroll sideways.
- Inputs get the right `type`, `inputMode` and `enterKeyHint`, and stay 16px so iOS doesn't zoom.

## 6. Always

- **Arabic first.** Logical properties only (`ms`, `pe`, `start`, `text-start`).
- **Every string** goes through `next-intl`, in both `messages/en.json` and `messages/ar.json`, with
  plurals for counts. Labels are plain and neutral; sentences are the club's Najdi Arabic (`تبي`, `الحين`).
- **One word for one thing.** It is a فعالية at every stage, never a طلب or a مسار. People who sign up are
  المتقدمين. A held day is محجوز لك لين. Points per person are نقاط كل حاضر.
- **Say what the person can do, not how it's built.** No environment variables, table names or codes.
- **Only real data.** Show what an endpoint returns or what follows from it. No invented totals.
- **Whole class names.** Tailwind reads source text, so map a tone to a full class string. Never build
  one like `` `bg-${tone}` ``.

## 7. Before you finish

1. `rg -n "toLocale|ar-SA|en-US|#[0-9a-fA-F]{3,6}\b|dark:(bg|text|border)-" <your files>` finds nothing,
   except in email HTML.
2. Loading, empty and error states exist.
3. Long names, no poster and an empty list still look right.
4. Light and dark, Arabic and English, phone and desktop screenshots, all looked at:
   `node tests/ui-preview/shoot.mjs --routes <routes> --viewports phone,desktop --locales ar,en --themes light,dark`.
   A new page needs a line in `tests/ui-preview/entry.jsx`.
5. `pnpm run typecheck`, `pnpm run lint` and `pnpm test` pass.

## 8. Names that changed

For a branch started before December 2026:

| Old | New |
| --- | --- |
| `door-green`, `door-ochre`, `door-madder`, `door-indigo` and the tones | `green`, `yellow`, `red`, `blue`, same `-soft` and `-ink` endings |
| `door-umber`, tone `umber` | `ink-3`, tone `gray` |
| `sunk`, `mortar`, `rule`, `adobe` | `surface-2`, `surface-3`, `line`, `line-strong` |
| `Door`, `DoorPanel` | `StateCard`, `CardPanel` |
| `Plate`, `Mark`, `Tarma`, `Courses`, `Mortar` | `IconTile`, `StateDot`, `StepDots`, `PartsBar`, `CellGrid` |
| Button variants `ochre`, `green`, `indigo` / `madder` | `default` / `danger` |
| `components/najdi.tsx` | `components/gdg.tsx` |
