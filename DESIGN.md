# GDG Qassim Admin: design

A guide for anyone, human or agent, building UI here. A new page should look like it was always part of
the console.

**See it before you read it.** `/components` shows every shared part in every state. It opens in development
and on staging (admin-dev.gdg-q.com/components), never in production.

**The code is the source of truth.** Tokens are in `app/globals.css`, parts are in `components/ui/` and
`components/`. If this file and the code disagree, fix the one that is wrong.

## 0. The feeling

The console belongs to a student club: friendly, sure of itself, a little playful. A pale blue canvas, white
cards, heavy Arabic headings, Google's four colours for what matters, and the club's own drawings where there
is room to smile.

**How much is enough.** This look has been pushed to both ends before. Once every surface shone and every
corner was round, and it was tiring. Once everything was flat and square, and it was dead. So:

- Most of a page is quiet: white cards, ink text, one thin line between things. That is what lets the one
  painted card and one drawing be fun.
- A soft gradient or shadow is fine when you'd only notice it if it were gone. If you see the effect before
  the content, turn it down.
- If a page feels dead, look at its order, its title and its pictures first. Then give it one moment: a line that
  draws itself, the faces, a number that stands out. One, not five.
- When something is wrong, fix that thing. Don't swing the whole look the other way.

Three ideas hold it together:

1. **A page starts with what the person came to do.** Setup, history and totals come after it.
2. **One painted card a page.** `FloodCard` is the thing that asks for something, in the colour of its state.
   Only home and the "your turn" list on events may have more. A page with nothing to ask has none.
3. **One line for an event.** Every event walks the same steps, from the first form to the last certificate.
   `lib/journey.ts` knows where it is, `event-line.tsx` draws it: three loops, and the one you open rolls out
   into its steps (`EventLine` on the event's pages, `RowLine` in a list). `lib/loops.ts` holds the shapes. Don't
   invent another progress display, and don't say beside the line what it already says.

---

## 1. The parts

Pages are built from these. One job has one part. If a part is nearly right, improve the part, for
everyone; don't make a second one beside it.

| Job | Part | When |
| --- | --- | --- |
| Do something | `Button` | One `default` an area; the rest `outline` or `ghost`. `destructive` opens a deletion, `danger` confirms it. `loading` while it works |
| Do something, no room for words | `IconButton` | Only for icons people know. Its `label` shows on hover and on focus |
| Look at one system from another side | `Tabs`, `LinkTabs` | Views of the same thing: my department, the requests, the whole log. `LinkTabs` when each view has an address |
| Filter the same data | `Toggle` | "My department / whole club", or a small setting with up to five short choices. `stack` when they are too long for a phone's line |
| Pick one from a known list | `Select` | More choices than fit on a line. `label` names a filter inside the field |
| Pick one by typing | `Combobox` | More than about ten choices, or people already know what they want |
| Say yes or no | `Checkbox`, `Switch` | A checkbox waits for the form's button, a switch works at once. Never the browser's own checkbox or radio |
| Pick a member | `MemberPicker` | `multiple` for more than one. Never another list of members |
| List who gets a message | `RecipientRows` | Members from the picker, and people typed in who have no account |
| Type something | `Input`, `Textarea` | The label above, the error under the field |
| Narrow a list by typing | `SearchField`; `FilterBar` with selects | Above the list it narrows |
| Pick a day or an hour | `DateField`, `TimeSelect` | Never the browser's own date or time input. `PickerField` + `Calendar` when picking is more than one day |
| Say what state a thing is in | `Chip`; `StatePill` for a status | Read, never pressed |
| Say how many | `Count` | Yellow (`mine`) only when they wait for the reader |
| Hold content | `Card` | `flush` for rows, `link` when the card is the way in, `lit` at the head of a page about one thing |
| Ask for something | `FloodCard` | Once a page |
| Compare many things | `Table` | `TableRow onOpen` opens from anywhere in the row; `TableRowTitle` is its name; `TableSort` sorts |
| List a few things that open | `LIST_ROW` in a flush `Card` | `OPENS_ROW` on the name when the row has links or buttons of its own |
| Totals | `Stats` | Above the list or beside it, never inside the table they count |
| Something to read or fill beside the page | `Sheet` | A department, a send, an applicant. It comes from the right in both languages. Its buttons go in `SheetFooter`, which stays at the bottom |
| A question or a short form | `Dialog` | |
| Confirm a deletion | `AlertDialog` | |
| Confirm a change that takes effect at once | `ConfirmChange` | Its button carries the verb: "revoke", not "confirm". `danger` when it takes something from someone |
| Actions that don't fit | `DropdownMenu` | |
| An address people take away | `CopyLink` | Its text can be selected; copy, QR and open are inside it |
| Nothing here | `EmptyState` | `page` or `row` with the faces, `line` for a small part or a search that found nothing |
| On its way | `Skeleton`, `RowsSkeleton` | In the shape of what is coming. `Spinner` only where there is no shape to hold |
| Something went wrong | `Alert` with a retry | |
| A person | `MemberAvatar` | |
| A page | `Page` | The width every list and dashboard shares, and the space between its parts. A page that is only read or filled in may be narrower |
| The head of a page | `PageHeader` | |

**Neither tabs nor a toggle ever changes what a click somewhere else does.** If two actions are possible, they
are two buttons.

**Every part answers.** Hover, press, keyboard focus, selected, disabled and loading all look different, the
cursor says what can be pressed, and text that could be copied can be selected. Hover, focus, field and menu
styles are shared in `components/ui/styles.ts`; change them there. A new part, or a new state of one, goes on
`/components` in the same PR.

## 2. The frame

- **The sidebar** is its own place: a deeper ground and a clear edge. The yellow pill is the page you're on.
- **The top bar** holds only what is the same everywhere: search, notifications, language, theme and account.
- **A page's title and its actions live on the page**, in `PageHeader`: title at the start, the main action at the
  far end. `description` is for what someone would get wrong without it.
- An action sits with the thing it acts on. One that acts on a row is in the row or in what the row opens.

## 3. Words

A caption stays only if someone would make a mistake without it. Before adding one, try a better title, a
disabled choice with its reason, or nothing.

- **Every string** goes through `next-intl`, in both `messages/en.json` and `messages/ar.json`, with
  plurals for counts. Labels are plain; sentences are the club's Najdi Arabic (`تبي`, `الحين`).
- **One word for one thing.** It is a فعالية at every stage, never a طلب or a مسار. People who sign up are
  المتقدمين. A held day is محجوز لك لين. Points per person are نقاط كل حاضر.
- **Say what the person can do, not how it's built.** No environment variables, table names or codes.
- **Only real data.** Show what an endpoint returns or what follows from it. No invented totals.
- Toasts confirm what just happened in one line. If the button itself can say it (`CopyLink`), skip the toast.

## 4. Colour

**Colour is a state.**

| Colour | Means | Examples |
| --- | --- | --- |
| **yellow** | your turn | a request to finish, applicants to answer |
| **red** | late, returned or failed | a hold running out, emails that didn't arrive, delete |
| **blue** | with someone else, or information | a request with Design, the current semester, links |
| **green** | live now, or finished | an event that is on, registration open, everyone confirmed |
| neutral | no state | a member, a setting |

Each has a fill (`bg-green`), a tinted ground (`bg-green-soft`) and a text colour for that ground
(`text-green-ink`). Use soft and ink together.

| Token | Use |
| --- | --- |
| `bg-background` | The canvas |
| `bg-card` | Cards and fields |
| `bg-surface-2`, `bg-surface-3` | Hover, quiet fills |
| `bg-rail` | The empty part of a bar or a slider |
| `text-foreground`, `text-ink-2`, `text-ink-3` | Titles, body, captions |
| `border-line`, `border-line-strong` | Dividers, outline buttons |
| `border-input` | Field edges only: they need 3:1 contrast |
| `bg-primary` | Ink: black in light, white in dark |

- **Yellow never turns brown.** Yellow text is ink in light, and bright gold on graphite in dark. Never dim a
  yellow, gold, orange or bronze into a ground, and never lay a translucent one over a dark ground.
- **Inside a `FloodCard` every token already adapts**, in both themes. Nothing inside it sets a colour of its own.
- **Night is the iOS app's dark**: a neutral near-black, graphite cards, and colour only where it means something.
  The values are the app's (`gdg-app` `src/theme/tokens.ts`) except yellow's and bronze's grounds, which are brown
  there. So a yellow chip, a department's icon and a missing poster all sit on graphite and keep only their own
  bright colour. A whole block in blue is `bg-blue-wash`, not `bg-blue-soft`: large and dark, it reads as navy.
  Nothing glows, and painted cards are a shade deeper so white text reads.
- Night works by itself if you use tokens. No hex value or `dark:` colour outside `globals.css`, except in the
  drawings.
- A status gets its colour in `components/status-badge.tsx` and nowhere else.
- A poster may lend its colour to its event. Department colours identify a department. Neither is a state.

## 5. Type and shape

- **Tajawal** draws Arabic and **Google Sans** draws Latin letters and digits (`public/fonts`). Google Sans has
  Arabic letters of its own, so its `unicode-range` in `globals.css` must stay Latin only, or all Arabic text
  silently changes font.
- Rank by weight, then size. Page and painted-card titles are 900, section titles 800, row titles 700. Body is
  15 to 16px, captions 13px, nothing under 12px except the counter on a tab bar icon.
- A cut line (`truncate`, `line-clamp`) needs room for the dots of a final ي; `globals.css` gives it. A cut line
  that holds a name also takes `cut-name`.
- **Number columns** use `.tabular` and line up on the right in both languages. Signed numbers (`+20`) sit in
  `dir="ltr"`.
- **Dates and numbers** go through `lib/format.ts` (`useFormatters()`, `useTimeAgo()`, `intlLocale()`): the
  reader's language, Western digits, Gregorian calendar. Never a bare `toLocaleString()`, `en-US`, `ar-SA` or
  date-fns `format` for display.
- **Mixed directions.** Wrap names, titles and places in `<bdi>`. Use `dir="auto"` only on an element that holds
  nothing else. In a translated sentence, wrap the value with `isolate()`.
- Corners are soft: `rounded-md` a small control, `rounded-lg` a button or a field, `rounded-xl` a card,
  `rounded-4xl` a painted card or a window. Full pills are for chips and counters.
- Shadows are the canvas's blue, darker, and small on the page. On black they vanish, so in dark it is the thin line
  that gives a card its edge. `--shadow-float` is for what floats over it.
- Cards don't sit inside cards. A quieter area inside one is `bg-surface-2`.
- Icons are Lucide, 16 to 20px. Icons that point somewhere flip in Arabic (`rtl:-scale-x-100`). No emoji.

## 6. Motion and drawings

The model is the points page: the line on the yellow card draws itself once, and then it's still. Small, only
when something first shows or changes, and never in the way.

- **A line that draws itself**: `animate-ribbon` on a path, `animate-bar` on a bar that compares.
- **The event's line** draws itself up to where the event is, and rolls a loop open when you go to it.
- **A mark that slides to its new place**: `useGlide`, under tabs and toggles.

Reach for these before writing another. Hover and press take about 150ms. Everything stops under
`prefers-reduced-motion`.

The club's drawings are in `components/flood-card.tsx`. The loop (`LoopArt`) belongs to the large yellow card.
The four faces (`Faces`) belong to moments: all done, nothing on, not found. Text stays readable over any of
them. An event's header takes a soft light from its own poster
(`usePosterHue`); without a poster, or with a grey one, it stays the page's blue. In dark it is always
graphite: there a blue poster's light is navy and a warm one's is brown. A missing poster is a pale shape (`Ghost`), so nobody takes it for a real one. Posters sit in a 4:5 frame
and are shown whole.

## 7. Building a page

- **Lists.** A table from 1000px up when there are four or more columns to compare. Below that the same
  records become rows. A list that opens something opens from anywhere in the row.
- **Four states**: loading, empty, error, content. Look at the page with one row and with none, not only full.
- **Forms.** Many fields is a page with `FormActions`; fewer is a `Sheet`; two or three is a `Dialog`.
- **An event's pages** put what the event waits for in its header, with `EventAction`.
- **Phones.** Admins run the club from them, so every page works at 360px with a thumb. Targets are 44px
  (shared parts already grow on touch; `tap-area` for a small one). One column, the list before secondary
  numbers. Nothing depends on hover, nothing is hidden to save space, and pages never scroll sideways. Inputs get
  the right `type`, `inputMode` and `enterKeyHint`.
- **Arabic first, light first.** Those are the defaults and what most people see. Logical properties only
  (`ms`, `pe`, `start`, `text-start`). English and dark must work too.
- **Whole class names.** Tailwind reads source text, so map a tone to a full class string. Never build one like
  `` `bg-${tone}` ``.

## 8. Before you finish

1. `rg -n "toLocale|ar-SA|en-US|#[0-9a-fA-F]{3,6}\b|dark:(bg|text|border)-" <your files>` finds nothing, except in
   email HTML and drawings.
2. Hover and Tab through every control you touched. Each one answers.
3. Loading, empty and error states exist, and long names, no poster and an empty list still look right.
4. Screenshots looked at, Arabic and light first:
   `node tests/ui-preview/shoot.mjs --routes <routes> --viewports phone,desktop --locales ar,en --themes light,dark`.
   A new page needs a line in `tests/ui-preview/entry.jsx`.
5. `pnpm run typecheck`, `pnpm run lint` and `pnpm test` pass.

## 9. Names that changed

For a branch started before 30 December 2026:

| Old | New |
| --- | --- |
| `SegmentedControl`, `ToggleGroup`, pills | `Toggle` to filter, `Tabs` for views |
| `Button variant="field"` | `PickerField` |
| `EmptyLine`, `ShapeRow` | `EmptyState` |
| `ShapeTile`, `components/shapes.tsx` | `Faces`, `LoopArt` or `Ghost` |
| `.panel` | `Card` |
| A `div` with a `Search` icon and an `Input` | `SearchField` |
| `Loader2` in a button, or alone | `Button loading`, `Spinner` |
| `Badge` | `Chip` |
| `side={locale === "ar" ? "left" : "right"}` on a sheet | Nothing: the sheet decides |
| `MemberSelectDialog`, `MemberSearchDialog` | `MemberPicker` |
| `CellGrid` | `Stats` |
| `max-w-[1280px]` and its margins on a page | `Page` |
| Actions sent to the top bar | Actions in `PageHeader`, on the page |
