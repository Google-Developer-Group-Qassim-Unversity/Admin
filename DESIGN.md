# GDG Qassim Admin: design

A guide for anyone, human or agent, building UI here. A new page should look like it was always part of
the console.

The console belongs to the same club as the Website and the iOS app, and it looks like the club's own
posters: flat colour, big plain shapes, one confident typeface, lots of white. The life comes from those
and from the events themselves, never from effects.

**The code is the source of truth.** Tokens are in `app/globals.css`. Shared pieces are in
`components/flood-card.tsx`, `components/event-action.tsx`, `components/shapes.tsx`, `components/journey.tsx`,
`components/event-line.tsx`, `components/gdg.tsx`, `components/list-card.tsx`, `components/status-badge.tsx`,
`components/page-header.tsx`, `components/app-shell.tsx` and `components/ui/`. If this file and the code
disagree, fix the one that is wrong.

## 0. Four ideas

1. **Blocks.** What asks for something is a flat block in the colour of its state (`FloodCard`). Everything
   else is white with thin lines. A page has one block, or none when nothing is asked. Only home, and the
   "your turn" list on the events page, may have more.
2. **One line, a circle for every real step.** Twelve steps from the first form to the last certificate, in
   three chapters: الطلب (details, design brief, logistics brief, sending), تجهيز الفرق والنشر (Design then
   Media on one track, Logistics on the other, meeting at publishing) and الفعالية وبعدها (applicants,
   attendance, points, wrap-up). The chapter that matters is open, as circles on one
   thick bar like the logo's; the others shrink to a short bar a step. It sits straight on the block, never in
   boxes of its own. A step's colour says whose turn it is, and an outline says which one you are looking at. Every action moves it. Its
   state comes from `lib/journey.ts` and is drawn by `event-line.tsx` (`EventLine` on an event, `RowLine` in a
   list). Don't invent another progress display, and don't say beside the line what it already says.
3. **The club's shapes.** The logo's bars, the arch, the ring and the four-pointed star, each on one solid
   Google colour (`ShapeTile`). They stand where a picture is missing, and a department always gets the same one.
4. **A page starts with what the person came to do.** Setup, history and totals come after it.

---

## 1. Colour

| Token | Use |
| --- | --- |
| `bg-background` | The page: white, or navy at night |
| `bg-card`, `.panel` | Cards and fields, set apart by a thin line |
| `bg-surface-2`, `bg-surface-3` | Hover, quiet fills, tracks |
| `text-foreground`, `text-ink-2`, `text-ink-3` | Titles, body, captions |
| `border-line`, `border-line-strong` | Dividers, outline buttons |
| `border-input` | Field edges only: they need 3:1 contrast |
| `bg-primary` | The main button: black in light, white in dark |
| `bg-yellow` + `text-pill-ink` | A count that waits for you |

**Colour is a state.** Nothing is coloured because the page looks empty.

| Colour | Means | Examples |
| --- | --- | --- |
| **yellow** | your turn | a request to finish, applicants to answer |
| **red** | late, returned or failed | a hold running out, emails that didn't arrive, delete |
| **blue** | with someone else, or information | a request with Design, the current semester, links, the page you're on |
| **green** | live now, or finished | an event that is on, registration open, everyone confirmed |
| neutral | no state | a member, a setting |

Each has a fill (`bg-green`), a tinted ground (`bg-green-soft`) and a text colour for that ground
(`text-green-ink`). Use soft and ink together.

- **Flat means flat.** No gradients, glows, shines, blurs, coloured shadows or washes, on anything. If a page
  feels bland, give it a better picture, a bigger title or a clearer order, not an effect.
- **Never brown, never mud.** Yellow text is ink in light and gold on navy in dark, never a darkened or
  dimmed yellow. At night a yellow block is a lighter navy, and the yellow is in its line and its button.
- **Inside a `FloodCard` every token already adapts** (`text-ink-2`, a `Button`, `bg-surface-2`), in both
  themes. Nothing inside it sets a colour of its own.
- `--under` is the ground something sits on. Use it for the gap around overlapping parts.
- Dark mode works by itself if you use tokens. Never write a hex value or a `dark:` colour outside
  `globals.css`, except in the drawings.
- A status gets its colour in `components/status-badge.tsx` and nowhere else. For a new kind of status,
  add a map there and show it with `StatePill`.
- Department colours identify a department. They aren't a state.

## 2. Type

- **IBM Plex Sans Arabic** draws both scripts, as it does on the club's posters. The files are in
  `public/fonts`. Its heaviest weight is 700, so `font-extrabold` and `font-black` look the same as `font-bold`.
- Page title 27px. An event's name 40px, 24px on a phone. Block title 22 to 30px. Section title 19 to 21px. Row
  title 15 to 18px. Body 15 to 16px. Caption 13px. Nothing under 12px, except English stage names on a phone
  and the counter on a tab bar icon.
- Signed numbers (`+20`) sit in `dir="ltr"`.
- A cut line (`truncate`, `line-clamp`) needs room under it for the dots of a final ي; `globals.css` gives it.
  Don't set a tighter line height on one.
- Rank by size and order. No all-caps and no label above a heading.
- **Number columns** use `.tabular` and line up on the right in both languages, so units sit under units.
- **Dates and numbers** go through `lib/format.ts` (`useFormatters()`, `useTimeAgo()`,
  `intlLocale()`): the reader's language, Western digits, Gregorian calendar. Never a bare
  `toLocaleString()`, `en-US` or `ar-SA`, or date-fns `format` for display.
- **Mixed directions.** Wrap names, titles and places in `<bdi>`. Use `dir="auto"` only on an element
  that holds nothing else. In a translated sentence, wrap the value with `isolate()`.

## 3. Shape, depth, motion

- Blocks `rounded-4xl` (28px), cards and panels `rounded-xl` (20px), buttons, fields and menu entries
  `rounded-lg` (12px). Only counters, status chips, filter pills and the bars of the line are fully round.
- Nothing on the page casts a shadow. Only what floats over it does (`--shadow-float`: menus, dialogs, the
  phone's tab bar).
- Cards never sit inside cards.
- Motion is 140ms for colour and 240ms for movement, and shows a change of state. Respect
  `prefers-reduced-motion`.
- Icons are Lucide, 16 to 20px, 2px stroke. Icons that point somewhere flip in Arabic
  (`rtl:-scale-x-100`). No emoji.
- **Art never sits behind text, and never decorates a corner.** A shape is a tile with its own frame. `ShapeRow`
  (all four) is for rare moments: nothing left to do, nothing found, a page that isn't there, the attendance
  screen. No faces and no mascots: the club has real ones, drawn by hand.

## 4. Building a page

- Open with `PageHeader`: title, then the page's one main action. A subtitle only when the title can't say it.
- **Lists.** A table inside a card from 1000px up when there are four or more columns to compare.
  Below that, the same records become rows. Rows lead with a poster, a department tile or an avatar.
- **States.** Every list has four: loading (`RowsSkeleton`, never a lone spinner), empty (`EmptyLine`:
  what would be here, and the action that fills it), error (`Alert` with a retry), and content.
- **Hints are for what people would get wrong.** Don't write a rule under a field all the time. Let the control
  hold it: an option that can't be chosen is disabled, and the reason shows only then.
- **Forms.** A task with many fields is a page with `FormActions`. A short one is a `Dialog` or `Sheet`,
  which becomes a bottom sheet on phones. Labels sit above fields. Errors sit under the field and say
  what's needed.
- **One main button per area.** The rest are `outline` or `ghost`. A button that opens a picker inside a
  form is `variant="field"`, so it looks like the fields around it. Deleting asks first, with
  `AlertDialog`.
- **Posters** always sit in a 4:5 frame. An upload with another shape is shown whole on the
  department's colour, never cropped; in the grid of finished events the department's shape fills the room it
  leaves (`large`). With no upload, the department's `ShapeTile` stands in.
- **An event's pages** put what the event waits for in its header, with `EventAction`, so the state and the
  button that changes it are one thing.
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
| `FeatureCard`, `LoopArt`, `Ribbon` | `EventAction` or `FloodCard`; the drawings are gone |
| `--e1`, `--e2`, `--card-light`, `--pill`, `.event-sky` | Nothing: surfaces are flat |
