# GDG Qassim Admin: design

A guide for anyone, human or agent, building UI here. A new page should look like it was always part of
the console.

Admin, the Website and the iOS app share **one GDG look**: a cool, almost white ground, white cards,
heavy Arabic headings, near-black pill buttons, one yellow pill for where you are, and Google's colours.
Admin is the quiet member of the family. It's a work tool, so it is denser and has almost no decoration.

**The code is the source of truth.** Tokens are in `app/globals.css` and come from the iOS app
(`gdg-app/src/theme/tokens.ts`). Shared pieces are in `components/najdi.tsx`,
`components/status-badge.tsx`, `components/page-header.tsx`, `components/app-shell.tsx` and
`components/ui/`. If this file and the code disagree, fix the one that is wrong.

> **Rolling out.** This look replaced "Mud & Doors" in December 2026, page by page. Until the last page
> is done you'll meet old names (`door-ochre`, `sunk`, `Tarma`, `Plate`). They point at the new colours.
> Don't use them in new code; §8 says what to use instead.

---

## 1. Colour

| Token | Use |
| --- | --- |
| `bg-background` | The page |
| `bg-card` | Cards, bars, fields |
| `bg-surface-2`, `bg-surface-3` | Hover and quiet fills, tracks |
| `text-foreground`, `text-ink-2`, `text-ink-3` | Titles, body, captions |
| `border-line`, `border-line-strong` | Dividers, outline buttons |
| `border-input` | Field edges only: they need 3:1 contrast |
| `bg-primary` | The main button: near-black in light, near-white in dark |
| `var(--pill)` + `text-pill-ink` | The yellow gradient: the page you're on, or a count waiting for you |

**Colour is a state.** Nothing is coloured because it looks nice.

| Colour | Means | Examples |
| --- | --- | --- |
| **green** | done, open | published, registration open, a switch that's on |
| **yellow** | waiting on someone, usually the reader | your turn, a held date |
| **red** | sent back, overdue, failed, closed, or live right now | a returned request, a closed day, delete, "live now" |
| **blue** | with a team, upcoming, informational | in review, a booked day, links |
| grey | no state, a draft, or finished | a member, a setting, an ended or cancelled event |

Each has a fill (`bg-green`), a tinted ground (`bg-green-soft`) and a text colour for that ground
(`text-green-ink`). Use soft and ink together. Yellow is never text on white.

- A status gets its colour in `components/status-badge.tsx` and nowhere else. For a new kind of status,
  add a map there and show it with `StatePill`.
- Department colours identify a department. They aren't a state.
- Dark mode works by itself if you use tokens. Never write a hex value or a `dark:` colour.

## 2. Type

- **Tajawal** draws Arabic and **Google Sans** draws Latin letters and digits. Both files are in
  `public/fonts`. Google Sans has Arabic letters of its own, so its `unicode-range` in `globals.css`
  must stay Latin only. Without that, all Arabic text silently changes font.
- Page title 26px at weight 800. Section title 17px at 800. Row title 15px at 700. Body 14 to 15px.
  Caption 13px. Nothing under 12px, except the counter on a tab bar icon.
- Rank by weight before size. No all-caps and no label above a heading.
- **Number columns** use `.tabular` and line up on the right in both languages, so units sit under units.
- **Dates and numbers** go through `lib/format.ts` (`useFormatters()`, `useTimeAgo()`,
  `intlLocale()`): the reader's language, Western digits, Gregorian calendar. Never a bare
  `toLocaleString()`, `en-US` or `ar-SA`, or date-fns `format` for display.
- **Mixed directions.** Wrap names, titles and places in `<bdi>`. Use `dir="auto"` only on an element
  that holds nothing else. In a translated sentence, wrap the value with `isolate()`.

## 3. Shape, depth, motion

- Cards and panels `rounded-xl` (20px), large feature cards 28px, fields `rounded-lg` (12px), small
  posters 9px. Buttons, chips, counters and tabs are full pills.
- **Cards have a one-pixel line and no shadow.** Only things that float have one: `--shadow-float` for
  menus, sticky bars and the tab bar, `--shadow-lift` for something being dragged.
- Cards never sit inside cards.
- Motion is 140ms for colour and 240ms for movement, and shows a change of state. Respect
  `prefers-reduced-motion`.
- Icons are Lucide, 16 to 20px, 2px stroke. Icons that point somewhere flip in Arabic
  (`rtl:-scale-x-100`). No emoji.
- **Art never sits behind text.** The ribbon appears only on the "waiting on you" card, in a strip of its
  own.

## 4. Building a page

- Open with `PageHeader`: title, then the page's one main action.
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
- One column. The list comes before secondary numbers.
- Long tasks get a sticky action bar. Nothing depends on hover, and pages never scroll sideways.
- Inputs get the right `type`, `inputMode` and `enterKeyHint`, and stay 16px so iOS doesn't zoom.

## 6. Always

- **Arabic first.** Logical properties only (`ms`, `pe`, `start`, `text-start`).
- **Every string** goes through `next-intl`, in both `messages/en.json` and `messages/ar.json`, with
  plurals for counts. The console speaks the club's Najdi Arabic (`وش`, `الحين`); keep that voice.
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

## 8. Old names

| Old | New |
| --- | --- |
| `door-green`, `door-ochre`, `door-madder`, `door-indigo` | `green`, `yellow`, `red`, `blue`, same `-soft` and `-ink` endings |
| `door-umber` | `ink-3` (text) or `surface-2` (ground) |
| `sunk`, `mortar`, `rule`, `adobe` | `surface-2`, `surface-3`, `line`, `line-strong` |
| `Door`, `DoorPanel` | The dark "waiting on you" card. The names stay until every page is done; they already draw the new look |
| `Tarma`, `Courses` | Step dots |
| `Plate` | A poster, a department tile, or a plain round-cornered icon tile |
| `Mark` (a square) | A round dot |
| Reem Kufi, Thmanyah Sans | Nothing to do: every text already uses the new fonts |
