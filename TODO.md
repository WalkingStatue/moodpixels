# MoodPixels — Improvement Backlog

Findings from the 2026-09-03 full-project review. Everything here targets the
`dev` branch only: work happens on `feature/*`, PRs into `dev`, and **nothing is
promoted to `preview` / `staging` / `main`** until this backlog is explicitly
signed off. Pushing to `preview` or `main` triggers `semantic-release` and a real
build, so promotion is a deliberate act, never a side effect.

## How to work this list

- One `feature/*` branch per phase (or per item, if it's large).
- Conventional commits — `fix:` for the Bugs phase, `feat:` for QoL/Features,
  `chore:` / `docs:` / `test:` for Hygiene. `commitlint` enforces this.
- `npx tsc --noEmit && npm test` must be green before a PR into `dev`.
- Check items off here in the same commit that implements them.

## Status key

`[ ]` not started · `[~]` in progress · `[x]` done · `[?]` needs a decision

---

# Phase 1 — Bugs

Correctness first. All five are small, and two of them are silent data-integrity
problems.

## [x] B1 · Future days can be logged

`app/(tabs)/index.tsx:282,337,404` — week/month/year all pass `openDay(date)` to
`GridCell` unconditionally. `isFuture` changes the styling but nothing blocks the
tap, so any future date opens the entry sheet and saves. Only the *day* scope
guards it, via `PeriodSelector`'s `nextDisabled`.

**Fix** — make `GridCell` refuse the press when `isFuture`, so the rule lives in
one place instead of at three call sites.
**Done when** — tapping a future cell in any scope does nothing; today and past
cells still open the sheet.
**Landed** — `GridCell` takes `disabled={isFuture}`. Covered by
`__tests__/gridCell.test.tsx`, which also required pointing jest at
`react-native-worklets/jest/resolver.js` so anything importing `PressableScale`
(i.e. most component tests) can mount at all.

## [x] B2 · Backup import can write orphan rows

`app/(tabs)/settings/backup.tsx:76` inserts `dayEntryMoods` with
`onConflictDoNothing` and never checks that `moodId` resolves to a real mood.
`db/db.ts` never enables foreign keys, and expo-sqlite defaults them **off**, so
a partial or hand-edited backup writes rows pointing at nothing. The grid's
`leftJoin` then `continue`s past the missing label — the day vanishes from the
grid entirely rather than erroring. Silent data loss.

**Fix** — `PRAGMA foreign_keys = ON` and `PRAGMA journal_mode = WAL` in
`db/db.ts`; validate the backup payload before the transaction (shape,
`YYYY-MM-DD` date format, every `moodId` present in `data.moods`); report how
many rows were skipped instead of swallowing them.
**Done when** — importing a backup whose `entryMoods` reference an absent mood
fails loudly with a useful message and commits nothing.
**Landed** — `PRAGMA foreign_keys = ON` + `journal_mode = WAL` in `db/db.ts`;
validation extracted to `lib/backup.ts` (pure, no `db` import) and covered by 20
cases in `__tests__/backup.test.ts`, including an export → import round trip.
Export now writes a dated filename and a `version` field, and a v1 file with no
version still imports.

**Follow-ups this opened, neither blocking:**
- Installs that already ran a broken import may hold orphan rows. Foreign keys
  are only checked on write, so nothing breaks, but a one-off
  `PRAGMA foreign_key_check` sweep on launch would surface them. Worth doing
  before F5 touches backups again.
- Future Drizzle migrations that rebuild a table now run under enforced foreign
  keys. Watch the first one that does.

## [x] B3 · App lock fires on return from share sheet / file picker

`app/_layout.tsx:99` re-locks on every `background → active` transition.
`Sharing.shareAsync` (grid share, backup export) and `DocumentPicker` both
background the app, so exporting a backup costs a biometric prompt on the way
back — the lock punishes the user for using the app.

**Fix** — a module-level "external flow in progress" suppression flag that the
share/picker call sites set, plus a short grace window (~20s) so a quick app
switch doesn't re-prompt. Guard against the re-entrant case where the
`AppState` handler fires while `authenticate()` is still pending.
**Done when** — export/import/share round-trips don't re-prompt; a genuine
return after the grace window does.
**Landed** — `lib/appLock.ts` owns the policy: `runExternalFlow()` wraps the
three calls that hand control to another app (grid share, backup export, backup
import), and `relockDecision()` is a pure function covered by
`__tests__/appLock.test.ts`. `app/_layout.tsx` now distinguishes `background`
from `inactive` — the latter is the app-switcher preview and the biometric
prompt itself, which never counted as leaving — and guards re-entrant prompts
with an in-flight flag. `APP_LOCK_KEY` is defined once instead of in two files.
A 20s grace window covers glancing at a notification; the app-lock screen says
so rather than promising a prompt on every return.

**Still device-only verification** — the grace window and the share round trip
both need a real build to confirm; the unit tests cover the decision, not the
`AppState` sequence Android actually emits.

## [x] B4 · Daily reminder is never re-verified

`app/(tabs)/settings/reminder.tsx` schedules once and trusts AsyncStorage
forever. If the OS drops the schedule (reboot on some OEMs, force-stop, app
update) or the user revokes notification permission in system settings, the
toggle still reads "Scheduled for 9:00 PM" and nothing ever fires.

**Fix** — on launch, when `enabled` is set, check `getPermissionsAsync()` and
`getAllScheduledNotificationsAsync()`; re-schedule if the schedule is gone, or
flip the stored flag off if permission was revoked.
**Done when** — revoking permission in OS settings turns the toggle off on next
launch; clearing scheduled notifications re-schedules silently.
**Landed** — `lib/reminder.ts` owns storage, formatting and scheduling;
`reconcileReminder()` runs from `app/_layout.tsx` on launch and is covered by
`__tests__/reminder.test.ts`. Scheduling is also keyed on a stable
`REMINDER_ID` instead of calling `cancelAllScheduledNotificationsAsync()`,
which was only ever correct while the reminder was the app's sole
notification. The screen now disables its controls while a write is in flight
and reports failures instead of assuming success.

## [x] B5 · Reminder notification doesn't deep-link

No `addNotificationResponseReceivedListener` exists. Tapping the nudge opens the
grid, not the entry sheet — the one thing the nudge is asking for.
`scheme: "moodpixels"` and `expo-linking` are already configured and unused.

**Fix** — attach `data: { date: <today> }` when scheduling, and route the
response to `/day/<date>`. Handle the cold-start case
(`getLastNotificationResponseAsync`) as well as the warm one.
**Done when** — tapping the reminder lands on today's entry sheet from both a
cold and a warm start.
**Landed** — `Notifications.useLastNotificationResponse()` in
`app/_layout.tsx` covers cold and warm starts in one, so there is no separate
listener and no race with `getLastNotificationResponseAsync`. Gated on `ready`
and `isAuthenticated` so a tap cannot navigate past the lock screen, and
de-duplicated by notification identifier.

The date is read at TAP time, not stored in the notification payload: the
trigger repeats daily, so a date captured when it was scheduled would be stale
from the second firing onwards.

**Still device-only verification** — cold-start routing needs a real build.

---

# Phase 2 — Quality of life

The core loop is "open the sheet, pick moods, close". Items Q1–Q4 are that loop.

## [x] Q1 · Day sheet scrolls 27 moods, every single day

`app/day/[date].tsx` renders every active mood in a two-column grid. With all 27
emotions seeded this is the app's most-used screen and its slowest interaction.

**Fix** — a pinned "Recent" / "Most used" section above the full list, from the
same usage counts already computed in `app/(tabs)/settings/moods/index.tsx`.
A search field is the fallback if the pinned row proves too small a win.
**Done when** — a returning user can log a typical day without scrolling.
**Landed** — a pinned "Your usual" row of the 6 most-used moods, ordered by use
then by most recent day logged, so a new favourite climbs rather than sitting
behind a mood abandoned months ago. Same `MoodPill` in both places, so
selecting in one updates the other.

## [x] Q2 · Mood order is invisible and unfixable

Selection order is the priority that drives the grid cell's diagonal split
(`lib/diagonal.ts`), and `loggedOrder === 0` is what Insights treats as the day's
primary mood — but nothing in the UI shows it. Reordering means deselecting
everything and starting over.

**Fix** — a small order index on each selected pill, and long-press to promote a
mood to primary.
**Done when** — the primary mood is legible at a glance and can be changed
without clearing the selection.
**Landed** — selected pills carry a 1-based order badge (#1 filled, the rest
outlined) and a long-press promotes a mood to primary. The rules live in
`lib/daySelection.ts` as pure functions — `promoteToPrimary` deliberately
returns the SAME array on a no-op so the caller neither re-renders nor toasts
for nothing — covered by `__tests__/daySelection.test.ts`, including that a
promotion never loses or duplicates a mood. A hint line appears once more than
one mood is selected.

## [x] Q3 · Note cap of 100 chars; note-only days rejected

`app/day/[date].tsx:175` caps the note at 100 characters, and `:70` refuses to
save when no mood is selected. Both are arbitrary for a journal — some days the
note *is* the entry.

**Fix** — raise the cap to 500; allow saving with a note and no mood. The grid
already renders a note-only day as an empty cell, and the Notes list on the grid
screen already surfaces it.
**Done when** — a 500-char note-only day saves, appears in the Notes list, and
doesn't break streaks or Insights.
**Landed** — cap raised to 500, the input grew to match, and the save gate is
now "a mood OR a note". The note is trimmed before storage, and the
`day_entry_moods` insert is skipped entirely when no mood is selected rather
than being handed an empty array.

## [x] Q4 · No unsaved-changes guard

Type a note, swipe the modal down, it's gone with no warning.

**Fix** — track dirty state and confirm on dismiss (the X button and the modal's
swipe-down both).
**Done when** — dismissing with unsaved edits asks first; a clean sheet closes
immediately.
**Landed** — the sheet snapshots what was on disk when it opened and compares
against it. Mood ORDER counts as a change, not just the set, since reordering
changes which mood paints the grid cell. Both the X button and Cancel route
through the same guard.

**Gap** — this catches the buttons, not an Android back gesture or a swipe-down
on the modal, which dismiss the route without passing through `close()`. Needs
`usePreventRemove` from expo-router; left out for now because it wants a device
to verify.

## [x] Q5 · Week starts Sunday, hardcoded

`lib/grid.ts:82` — `startOfWeek` subtracts `getDay()`, which is Sunday-first.
Monday-first is the convention across most of the world.

**Fix** — a "First day of week" setting; thread it through `startOfWeek`,
`weekDates`, `monthStartOffset`, and the `WEEKDAY_INITIALS` header row.
**Done when** — switching to Monday shifts the week strip and the month
calendar's leading offset together, with no off-by-one in the header.
**Landed** — `startOfWeek`, `weekDates`, `monthStartOffset` and the new
`weekdayInitials` all take a `WeekStart`, defaulting to Sunday so nothing
changes for existing users until they choose. Threaded through the grid screen
AND `DayPickerSheet`, so the two calendars can't disagree. `lib/weekStart.ts`
stores it; `useWeekStart()` re-reads on focus.

Covered by `__tests__/grid.test.ts`, including the case a naive `getDay()`
subtraction gets wrong: Sunday in a Monday-first week is six days BACK, not one
forward. There is also a property test that the month offset always puts the 1st
in the column `startOfWeek` would.

## [x] Q6 · Year-grid cells are ~10px with no `hitSlop`

12 months × 31 rows means `yearGridCellSize` returns roughly 10px on a phone —
far below any reasonable touch target, and `GridCell` sets no `hitSlop`.

**Fix** — `hitSlop` proportional to how far the cell falls short of ~44px.
**Done when** — year-grid cells are reliably tappable without zooming.
**Landed** — `GridCell` extends `hitSlop` symmetrically up to a 44px target.
Neighbouring cells' slop overlaps, and the responder system awards the touch to
the nearest — still a large improvement on a near-miss hitting nothing.

## [x] Q7 · Accessibility is effectively absent

One `accessibilityLabel` across all of `app/` and `components/`. Grid cells
announce nothing at all to a screen reader.

**Fix** — `accessibilityRole` + a composed `accessibilityLabel` on `GridCell`
("3 Nov: Happy, Calm" / "3 Nov: nothing logged"), `MoodPill` (with selected
state), and the icon-only `PressableScale` buttons. This also makes the grid
testable, which Phase 4 wants.
**Done when** — a screen reader can navigate the grid and the entry sheet.
**Partly landed** — `describeDay()` in `lib/grid.ts` composes the spoken label
("Today: Happy, Calm", "Thursday 3 Sep, nothing logged", "Wednesday 30 Sep, not
yet"), and every `GridCell` now carries it plus `accessibilityRole` and
`accessibilityState`. Weekday and month are spelled out because initials and
3-letter abbreviations are read aloud as nonsense. The reminder screen's
icon-only steppers are labelled too.

`MoodPill` now announces as a checkbox with its selected state and its position
("Happy, selected, main mood"), with a hint about the long-press, and the note
field and the sheet's close button are labelled.

**Still to do** — the icon-only edit/archive/restore buttons on the Manage moods
rows. Small and isolated; folded into H-phase cleanup.

## [x] Q8 · `ProfileCard name="You"` is a hardcoded placeholder

`app/(tabs)/settings/index.tsx` — the "since" line is real data, the name isn't.

**Decided** — editable name.
**Landed** — `lib/profile.ts` (normalise, store, fall back) plus a
`/settings/profile` editor reached by tapping the profile card. A blank name
clears storage rather than saving whitespace, so the card falls back to "You"
instead of showing an empty line. Whitespace is collapsed, since a pasted name
can carry newlines that would reflow the card. Settings re-reads on focus.

## [x] Q9 · OTA updates are invisible to the user

`expo-updates` is a dependency and is never called. The release pipeline pushes
OTA updates that download on launch and apply on the *next* launch, so users sit
one restart behind with no explanation.

**Fix** — a "Check for updates" row under Settings → About, and a toast plus
reload prompt when an update is staged.
**Done when** — a user can pull an update on demand and see when one is ready.
**Landed** — a "Check for updates" row under Settings → About: checks, fetches,
then offers a restart rather than silently leaving the update for the next cold
start. No-ops with an explanation in dev builds and wherever
`Updates.isEnabled` is false, since Metro serves the bundle there and every
call throws.

## [x] Q10 · Light/dark override

`CLAUDE.md` deliberately specified system-only, and `tailwind.config.js` used
`darkMode: 'media'`.

**Decided** — offer Follow system / Light / Dark.
**Landed** — `darkMode: 'class'`, and the dark tokens in `global/global.css`
moved from `@media (prefers-color-scheme: dark)` to `.dark:root`. A media query
there would have overridden the user's explicit choice, which is the whole
point of the feature. `AppearanceProvider` pushes the preference into
NativeWind via `setColorScheme` (NativeWind does not persist it, so
AsyncStorage mirrors it) and the splash screen is held until it has been
applied — otherwise a dark-pinned install flashes light on every cold start.
New `/settings/appearance` screen, which also hosts Q5's week-start choice.

`useThemeColors()` needed no change: it reads NativeWind's resolved scheme,
which now reflects the preference. It deliberately does NOT read the appearance
context, so it cannot throw outside the provider.

**Docs still to update** — `CLAUDE.md` states dark mode follows the system with
no manual toggle, and that `darkMode: 'media'`. Both are now wrong. Folded into
H2.

---

# Device-test findings (2026-09-03)

Found by running Phase 2 on a device. Both were mine.

## [x] D1 · Dark to light left the text near-white until reload

Light to dark worked, which is why it survived review. The tell was that the
background switched immediately (it comes from `useThemeColors()`, i.e. React
state) while the text did not (`--text`, i.e. a CSS variable) — leaving
near-white text on an already-light background.

**Cause** — with the dark tokens under `.dark:root`, NativeWind re-resolves
them when that rule STARTS applying but not when it stops. The cascade cannot
be the mechanism for a scheme change.

**Fix** — `ThemeVarsRoot` injects the tokens with NativeWind's `vars()` from
React state, so they re-resolve in both directions. `lib/theme.ts` is now the
single source: `themeCssVars()` derives the `R G B` triplets from the same hex
palette the charts and tab bar already use. The stylesheet keeps its `:root` /
`.dark:root` blocks as the first-paint default — belt and braces, the way
`Screen` already handles safe area.

Mounted ABOVE `ToastProvider`, because the toast renders as a sibling of the
screens and tokens scoped further down would never reach it.

`__tests__/theme.test.ts` now reads `global.css` off disk and asserts it agrees
with the JS palette, token for token, replacing the "keep these in sync"
comment that had been carrying that guarantee.

## [x] D2 · Reminder +/- buttons overlapped

Three steppers side by side could not fit two 36px buttons plus a title-size
value on a narrow screen.

**Fix** — each stepper is a column (plus, value, minus). Also puts each button
on its own line of travel, so a repeated tap cannot drift onto the neighbouring
stepper. Buttons went to 40px, and the card gained a "Reminder at 9:00 PM"
confirmation line.

## [x] D3 · Change the mood from the header

The avatar on the Settings profile card was hardcoded to `calm`, sitting next
to a name Q8 had just made editable — the card was still half placeholder.

**Decided** — the Settings profile card (not the grid header or the day sheet).
**Landed** — `/settings/profile` becomes a profile editor rather than a name
editor: the same 27-face wrap grid the mood editor uses, with a live preview and
the emotion's name under it. No colour is stored with the choice, because
`MoodFace` falls back to the emotion's own palette colour — storing one would
let a face and its grid cell disagree about what "calm" looks like.

An unrecognised stored emotion falls back to the default rather than rendering
a face with no configuration, which matters the first time an emotion is
renamed or removed. The screen and the picker rows are labelled for a screen
reader (`radio` role with selected state).

## [x] D4 · Seed reverted the user's edits to built-in moods

Raised as a question — "if someone has overridden our default colors they don't
change, right?" — and the answer was no.

`app/(tabs)/settings/moods/[id].tsx` updated a built-in's label / colour / face
but recorded nothing about the edit and left `isDefault` true.
`syncDefaultMoods()` then wrote `colorHex: moodColors[emotion]` over every
matched default row on each `SEED_VERSION` bump, and un-archived any the user
had archived. So shipping a palette change would silently revert their work.

User-CREATED moods (`isDefault = 0`) were never at risk — the seed skips those
deliberately. It was only the 27 built-ins.

**Fix** — `is_user_modified` on `mood_definitions` (migration `0002`), set by
the mood editor and by the archive toggle. `syncDefaultMoods()` then changes
only `sortOrder` on a modified row, and no longer archives a stale default the
user had renamed — it is theirs now, and archiving it would look like the app
deleted their mood.

`backfillUserModifiedFlags()` handles installs predating the column, where the
edit is unrecorded and the next bump would still eat it. Two unambiguous
signals: a colour that is not `moodColors[emotion]` (the seed is deterministic,
so any difference is the user's), and an archived row the seed would
un-archive. Labels are deliberately not compared — a default row may
legitimately still carry an alias the seed is entitled to rename. Runs before
the version check, so an install already at the current version is not skipped.

The flag also rides along in backups (format v3), or an export → import round
trip would hand a recoloured built-in back unprotected and undo the guard.

Rules extracted to `db/seedRules.ts` — pure, no `db` or `uuid` import — and
covered by `__tests__/seed.test.ts`, the same split as `lib/backup.ts`.

**Known limit** — the backfill cannot detect a built-in that was only RENAMED
(no colour change, not archived), since a rename is indistinguishable from an
alias the seed should fix. Such a row gets renamed once on the next bump and is
protected from then on.

## [x] D5 · The app's accent follows the profile face

Asked as "if I change the mood in the header the whole theme colour changes —
is that a very big change?" It was not, because D1 had just routed all twenty
tokens through `themeCssVars()`; a commit earlier it would have been.

**Landed** — `deriveAccent(moodHex, scheme)` builds `accent`, `accentSoft`,
`accentContrast`, `badgeBg` and `badgeText` from the chosen face's mood colour.
Neutrals, `danger` and `success` are untouched: a red that is not red stops
reading as a warning.

Only the HUE is taken. A mood's raw hex is chosen to look good as a filled grid
cell, not behind a label — pale ones (yellow, light cyan) would give unreadable
buttons — so lightness is forced per scheme (28 light, 68 dark) with a
saturation floor so a washed-out mood still reads as a colour rather than grey.
Those numbers were measured, not guessed: `__tests__/accent.test.ts` asserts
all 27 moods clear WCAG AA (4.5:1) on their own label, against the surface
behind them, and for the badge on its tint — reporting every failure at once so
retuning has the worst case to hand.

The avatar moved into `AppearanceProvider` so a change repaints every screen on
the same render. `lib/accent.ts` holds it in a module-level store rather than
context, because `lib/theme.ts` has to read it and a context would close the
`lib` -> `components` loop into a cycle. `useThemeColors()` therefore keeps
working in any component and still cannot throw outside a provider.

Picking a face applies and persists immediately — that is what makes the
repaint live — so Cancel restores the face the screen opened with.

## [x] D7 · Dark to light STILL broken after D1 — cards went full white

D1's `vars()` injection was the right mechanism but I fed it the wrong value,
so the bug survived: cards resolved to light while the text on them stayed at
its near-white dark value, which reads as a blank white card.

**Cause** — found by reading react-native-css-interop 4.2.6 rather than
guessing a second time. `colorScheme.set()` never updates NativeWind's own
observable outside `NODE_ENV === 'test'`; it calls
`Appearance.setColorScheme()` and waits for the OS to echo the change back
through a listener additionally gated on `AppState.currentState === 'active'`.
When that echo does not arrive, `useColorScheme()` keeps reporting the previous
scheme. D1 derived its `scheme` from exactly that value, so it computed dark
variables and applied them faithfully.

Worse, there were then TWO mechanisms: the stylesheet's `.dark:root` resolved
on NativeWind's scheme, the injected variables on ours. Half of each theme.

**Fix — one authoritative scheme:**
- `lib/themeStore.ts` (was `lib/accent.ts`) holds `{ scheme, accentBase }`.
  `AppearanceProvider` derives the scheme from its OWN `preference` state plus
  its own `Appearance` listener, and publishes it. Correct on the render the
  preference changes, in both directions.
- `useResolvedScheme()` in `lib/theme.ts` reads the store, falling back to
  NativeWind only outside the provider. Every consumer now uses it —
  `useThemeColors`, `Card`, `MoodPill`, `Segmented`, and the StatusBar, which
  could otherwise show inverted icons.
- The `.dark:root` block is GONE. `global.css` keeps the light tokens purely as
  a first-paint default; `__tests__/theme.test.ts` now asserts no second
  mechanism exists rather than asserting the dark block matches.

Element-level variables were verified to win, not assumed: `native-interop.js`
merges `Object.assign({}, inherited, own)`.

**Lesson for the rest of this file** — two attempts at this were spent
reasoning about a runtime I cannot observe. Read the dependency's source
first.

## [x] D9 · Grouped setting cards rendered empty on device

The Theme and Calendar cards on Appearance showed nothing: the rows still
contributed their height, but no label, sublabel or tinted icon tile was
visible. Same `Card` + `ListRow` pattern is on Settings, App lock and Reminder.

Rendering the identical composition under jest yields all six strings, and the
interop *wraps* rather than replaces a `vars()` element
(`children: createElement(component, props)` in render-component.js), so
neither the tree nor `ThemeVarsRoot` is at fault. It is Android style
resolution.

**First fix attempted** — removed `overflow-hidden` from the four grouped
cards. It was vestigial: `ListRow` paints no background and the `last` row
drops its divider, so nothing ever reaches the corner radius to clip. Paired
with `rounded-card` on Android it is a known way to lose children, and it is
the only thing these cards had that the working ones did not. `GridCell` and
`SummaryRow` keep theirs — they clip real SVG bands and an accent bar.

**Confirmed on device.** `overflow-hidden` was the cause. Rows render on
Appearance, and the same pattern on Settings / App lock / Reminder is fixed
with it.

### What the probe also revealed: variable-driven styles settle one render late

The `debugClassName` dump, across five renders while toggling the theme:

| render | `variables` | resolved `backgroundColor` |
|---|---|---|
| 1 | dark | dark — settled |
| 2 | light | **dark** — lagging |
| 3 | light | light — corrected |
| 4 | dark | **light** — lagging |
| 5 | dark | dark — corrected |

So on the render where the variables change, the style still carries the
PREVIOUS scheme's values, and a second render corrects it. That is the whole
class of bug D1 and D7 chased: correctness depends on every interop consumer
getting that second render. They do — `VariableContext` re-renders its
consumers — which is why the theme is now right in both directions.

**The rule this implies:** do not memoize an interop component in a way that
can skip the corrective render (`React.memo` with a comparator that ignores
context, or hoisting a styled element out of the render). Anything that skips
it keeps stale colours, which is exactly how "light cards with dark-mode text"
happened. Worth remembering before optimising any themed component.

The residual cost is a single frame of the previous colour on toggle — ~16ms,
not worth chasing.

### Footgun worth remembering

`react-native-css-interop`'s `debugClassName` testID hook is only safe on a
CHILDLESS element with no React elements in its props. Its debug replacer does
`if ("get" in value && typeof value.get === "function") return value.get()` —
it invokes `.get()` on anything it meets while serialising. Put it on a
`ListRow` (which takes `trailing={<IconSymbol/>}`) and serialisation walks into
React internals, calls a getter, and throws "Couldn't find a navigation
context" from a component that has nothing to do with navigation. Cost one
round trip.

## [ ] D10 · `accentSoft` reads grey rather than a pale tint

Visible in the device run and confirmed by the probe: with a maroon face, light
mode resolved `--accent-soft: 230 215 213` (#E6D7D5) — a warm grey, not a pale
pink. `--badge-bg` is the same value.

**Cause** — `deriveAccent` builds the soft tint as
`mixColors(background, accent, 0.14)`, and `accent` has already been darkened
to L=28 for contrast. Mixing 14% of a DARK colour into a light background
desaturates rather than tints.

**Fix** — derive the tint from the mood's ORIGINAL hex at high lightness
(roughly `withLightness(base, 92, 30)` for light, low lightness for dark)
rather than from the darkened accent. `deriveAccent` already receives the base,
so it is a couple of lines.

Contrast is unaffected — `__tests__/accent.test.ts` asserts badge text against
this tint and still passes — so this is appearance only. It does need the
contrast assertions re-run across all 27 moods after the change, and a device
look, since it is purely a visual judgement.

## [ ] D6 · `getReadableTextColor` switches at the wrong threshold

Found while measuring D5. It picks black or white by testing relative
luminance `> 0.5`, but the true crossover is ~0.179: contrast against white is
`1.05 / (L + 0.05)` and against black `(L + 0.05) / 0.05`, equal at `L ≈
0.179`. Every colour between the two gets white text where black would read
better — on a mid-tone that is a 1.9:1 label instead of 5.9:1.

`preferredTextOn()` in `lib/color.ts` does it correctly and is what D5 uses.
`getReadableTextColor` was deliberately left alone: `MoodFace` derives its
feature strokes from it, so changing the threshold changes how existing faces
look.

**Fix** — switch `MoodFace` to `preferredTextOn` and delete
`getReadableTextColor`, as one deliberate visual change reviewed on a device.
Not urgent, but it is a real contrast bug on mid-tone moods.

## [x] D8 · OTA updates could never be delivered

Surfaced by a question about how semantic-release versions a batch of commits.
It bumps once for the whole batch, taking the highest type — but checking that
exposed a contradiction in the pipeline.

`app.json` had `runtimeVersion: { policy: "appVersion" }`. The SDK 57 docs:
"The `appVersion` policy will increment the runtime version whenever the app
version is incremented", and an update is only accepted by a build with a
MATCHING runtime version. semantic-release bumps `expo.version` on every
release, so every release changed the runtime version — meaning every OTA
update was published for a runtime no installed build had.

`scripts/detect-change-type.js` only flags native when the `runtimeVersion`
KEY changes and deliberately ignores the version-bump artifact, so a JS-only
release was classified `is_native=false` and routed to
`.eas/workflows/update-*.yml`, publishing an update nobody could receive. The
docs' own advice for `appVersion` — "avoid incrementing app version for JS-only
changes" — is precisely what semantic-release makes impossible.

**Fix** — `policy: "fingerprint"`. The runtime version is a hash of native
project state via `@expo/fingerprint` (already installed transitively, so no
new dependency), so it moves only when native code does. JS-only releases keep
their runtime version and their OTA updates actually land.

**Expect one build after this ships.** Changing the `runtimeVersion` key is
itself a native change — `detect-change-type.js` classifies it correctly — and
that build establishes the new fingerprint runtime. Installed `appVersion`
builds cannot be reached by OTA either way, so they need the new binary
regardless.

---

# Phase 3 — Features

## [x] F1 · Mood valence — the chart that's currently impossible

Moods are an unordered set today, so there is no way to say a month went better
than the last. Adding a `valence` integer (−2..+2) to `moodDefinitions` unlocks a
mood-over-time line chart, best/worst week, and month-over-month deltas.
`db/defaultMoods.ts` is already ordered as an emotional arc, so seeding valence
is mostly mechanical — bump `SEED_VERSION` and backfill in `syncDefaultMoods`.

**Landed** — `valence` on `mood_definitions` (migration `0003`), every built-in
scored -2..+2 in `db/defaultMoods.ts`, and `SEED_VERSION` 4. `lib/valence.ts`
holds the arithmetic; `ValenceTrendChart` draws the month.

Decisions worth knowing:
- A day's score is the MEAN of its moods, not its primary alone. "Happy,
  Anxious" is a genuinely mixed day, and taking the first would discard the
  qualification the user deliberately added. A sum would make logging more
  moods look like a better day.
- A note-only day scores `null`, not 0, and is skipped. A day someone only
  wrote about is not a statement about how it went.
- `delta` is `null` rather than 0 when either month is empty — "no change" and
  "we cannot say" must not render the same.
- The trend line splits into runs of CONSECUTIVE days. A library that joins the
  dots across a three-day gap draws a mood nobody recorded.
- Valence is backfilled independently of `isUserModified` (D4), but only while
  still 0. Skipping modified rows would leave a user's recoloured "Happy"
  neutral forever — counted everywhere, invisible in every trend.
- The mood editor exposes it, so a custom mood can join the trend, and picking
  a face proposes that emotion's valence.

## [x] F2 · Insights are thin and scope-inconsistent

`app/(tabs)/stats.tsx` is month-scoped except "Mood frequency", which is
all-time. Worth adding: mood by weekday, logging-consistency percentage, and
mood co-occurrence ("Anxious usually shows up with Exhausted").

**Landed** — all three, plus the month-over-month delta from F1. Derivations
live in `lib/insights.ts`, pure and taking plain rows, so every number on the
screen is tested without a database (23 cases).

Decisions worth knowing:
- Consistency counts only ELAPSED days: on the 3rd, 2 of 2 is 100%, not 6%. A
  future day is not a day you failed to log.
- A weekday never logged averages `null` and draws as an empty track, not a
  zero-height bar — "no data" is not "neutral".
- Co-occurrence counts each unordered pair once per day and ignores pairs seen
  only once; one coincidence is not a pattern.
- "Mood frequency" keeps its all-time scope but now SAYS so, which was the
  actual inconsistency.

## [x] F3 · Notes aren't searchable

Notes are stored and at most 10 per period are surfaced. There's no way to find
a specific day you wrote about. A search screen over `dayEntries.note` is small.

**Landed** — `/notes` modal, reached from a "Search all" link beside the grid's
Notes heading. Rules in `lib/noteSearch.ts` (20 cases).

Decisions worth knowing:
- A note matches on its text OR on any mood logged that day, so "anxious"
  finds the days you FELT it, not only the days you wrote the word.
- Match offsets are into the ORIGINAL string so the caller can slice it for
  highlighting. If lowercasing changes the string's length — `İ` becomes two
  code units in JS — matching bails out instead, because a highlight on the
  wrong characters is worse than none.
- Matched runs are tinted, not bolded: the note is set in Inter Regular and
  swapping weight mid-line reflows the paragraph.

## [x] F4 · Share output is a bare screenshot

`captureRef` grabs the period view with no title, year, or legend, and
`expo-media-library` is installed but unused, so there's no save-to-gallery.

**Landed** — a caption band (period + day count + "MoodPixels") is rendered
INTO the capture and nowhere else: the screen already has a header, and a
second permanent title on it would be clutter. Two animation frames are awaited
before capturing, one for React to commit the band and one for the native side
to lay it out — capturing sooner catches the view without it.

Save-to-gallery uses `expo-media-library`, with permission requested at the
point of use rather than on launch: a mood journal has no business asking for
photo access until you press Save. A permanently-refused permission
(`canAskAgain` false) reports that instead of silently doing nothing.

`ScreenHeader` gained `secondaryAction`, and `Action` now separates the visible
`label` from the spoken `a11yLabel` so an icon-only button is never silent.

**Note** — this adds the `expo-media-library` config plugin, a native change.
It costs no extra build: D8's `runtimeVersion` change already requires one.

## [~] F5 · Encrypted / prompted backup

`app/(tabs)/settings/app-lock.tsx` honestly warns that a device backup can still
contain the data, while export writes plaintext JSON. `expo-crypto` is already a
dependency. Optional passphrase on export, plus a periodic "back up your data"
nudge.

**The nudge is landed.** `lib/backupReminder.ts` plus a card on the backup
screen: it prompts when there is no backup and enough to lose, or when the last
one is over 30 days old. Rules:
- Silent below 7 logged days - someone three days in has nothing to lose, and a
  prompt just reads as noise.
- Silent if the clock moved backwards; a wrong nag is worse than a late one.
- The timestamp is written after the share sheet closes. `Sharing.shareAsync`
  cannot report whether the file was actually saved, so this records "you were
  given the chance" - the most the API supports, and better than nagging
  someone who has just exported.
- The screen now states plainly that the file is unencrypted.

**Encryption is NOT landed, deliberately.** `expo-crypto` in SDK 57 does have
real AES-GCM (`aesEncryptAsync`, `AESEncryptionKey`, `AESSealedData`), so no
new dependency is needed for the cipher. What it lacks is a **key derivation
function**, and passphrase to key is the security-critical half. Options:

1. Add a vetted PBKDF2 / scrypt / argon2 implementation. Pure JS so
   OTA-friendly, but a dependency choice with security implications (iteration
   counts, maintenance) that deserves a deliberate decision.
2. Generate a random AES-256 key and hold it in `expo-secure-store`. No
   passphrase, no KDF - but then a backup only restores on the device holding
   the key, which destroys the "move it to another device" purpose the export
   exists for.

Option 2 is wrong for this feature; option 1 needs a decision. What must NOT
happen is iterating SHA-256 by hand and calling it key derivation, which is the
only thing achievable with what is currently installed.

---

# Phase 4 — Hygiene

## [x] H1 · Remove dead dependencies

Unreferenced anywhere in `app/`, `components/`, `lib/`, `db/`, `scripts/`:
`@expo/ui`, `@gorhom/bottom-sheet`, `expo-glass-effect`, `expo-symbols`,
`expo-web-browser`, `expo-device`, and `react-native-gifted-charts` +
`expo-linear-gradient` (replaced by the hand-rolled `MoodFrequencyChart`).
`expo-image` appears only as an `app.json` plugin.

Keep `expo-crypto`, `expo-media-library`, `expo-linking`, `expo-updates` — F5,
F4, B5, and Q9 need them.

**Landed** — removed `@expo/ui`, `@gorhom/bottom-sheet`, `expo-glass-effect`,
`expo-symbols`, `expo-web-browser`, `expo-device`, `react-native-gifted-charts`
and `expo-linear-gradient`. The last two went together: the chart library was
replaced by the hand-rolled `MoodFrequencyChart`, and the gradient package was
only its peer.

`expo-crypto`, `expo-media-library`, `expo-linking` and `expo-updates` were
kept and are now all actually called (F5, F4, B5, Q9 respectively).

Native change, so it needs a build - batched with D8 and F4, which already
required one.

## [x] H2 · Docs claim a chart library that's no longer used

`CLAUDE.md`, `README.md`, and the comment at `lib/theme.ts:5` all still credit
`react-native-gifted-charts`. `README.md` also advertises per-mood emoji, but
`moodDefinitions.icon` is now always `''` — faces replaced it.

**Landed** alongside D8, since the release-pipeline docs had to change anyway.
Corrected: the chart library, the emoji claim, the data model (now documents
`emotion`, `isUserModified` and what `loggedOrder` means), the `lib/` inventory,
`darkMode: 'media'`, the token mechanism, and the `getReadableTextColor`
recommendation. Added the rules D7 cost us: never add a stylesheet dark block,
always read the scheme via `useResolvedScheme()`.

## [x] H3 · CI never runs the linter — and the linter is not installed

`npm run lint` exists; `.github/workflows/ci.yml` runs typecheck and tests only.

Worse than it looked: running `npm run lint` fails with `Cannot find module
'eslint'`. `expo lint` responds by writing `eslint` + `eslint-config-expo` into
`package.json` and generating an `eslint.config.js`, then still failing because
nothing is installed. So this script has never once run. Discovered while
verifying Phase 1; the stray edits were reverted rather than folded into a
bugfix commit.

**Landed.** Installed `eslint` + `eslint-config-expo`, committed the generated
flat config, added the CI step. The first real run reported 12 problems, all
now resolved or justified:

- 7 warnings fixed: duplicate imports, two unused values, and a `useMemo`
  dependency that was a fresh `[]` on every render.
- 2 errors in `PressableScale` suppressed as genuine false positives.
  `react-hooks/immutability` does not model Reanimated shared values, which
  exist to be assigned outside the render cycle - that is the documented API,
  not a mutation of React state.
- 3 errors in `PeriodPickers` suppressed with justification, tracked as H6.

## [ ] H6 · `PeriodPickers` resets sheet state from an effect

Three `react-hooks/set-state-in-effect` errors, suppressed in H3 rather than
refactored. All three are the same shape: reset the sheet's internal navigation
when it opens, so reopening does not resume wherever you last browsed.

The rule is right in principle. The idiomatic fix is to remount the sheet body
with a `key`, so its `useState` initialisers - which already derive from the
same props - run again and the effects become unnecessary. But these sheets
stay mounted while hidden in order to animate, so that is a structural change
wanting device verification.

It is a performance concern (cascading renders on open), not a correctness one,
which is why it was not worth a blind refactor of working UI.

## [x] H4 · Test gaps in pure, breakable code

`lib/grid.ts` (`addDays`, `startOfWeek`, `monthStartOffset` across DST and
month/year boundaries) and `lib/color.ts` (`getReadableTextColor` contrast) are
pure and untested. A backup export → import round-trip test would have caught B2.

**Landed** — all three, spread across the phases that needed them:
- `lib/grid.ts` in `__tests__/grid.test.ts` (Q5), including DST, month and year
  boundaries, and a property test that the month offset always puts the 1st in
  the column `startOfWeek` would.
- `lib/backup.ts` in `__tests__/backup.test.ts` (B2), including the export →
  import round trip and every format version.
- `lib/color.ts` in `__tests__/color.test.ts`, including that a garbage hex
  falls back to black rather than producing NaN channels that would propagate
  silently into every derived colour. One test documents the mid-tone flaw in
  `getReadableTextColor` rather than asserting it is right — see D6.

Test count over the whole effort: 29 → 337.

## [x] H5 · No error boundary

`app/_layout.tsx` handles migration failure only. Any render throw white-screens
the app with no recovery path.

**Landed** — `components/ErrorBoundary.tsx`, mounted OUTSIDE every provider: a
boundary inside them cannot catch an error thrown by one, which is exactly the
case that white-screens the app.

It uses the raw `palette` and plain styles rather than `useThemeColors()` and
Tailwind classes, on purpose: it has to render when the tree below it is
broken, and the theme comes from a provider inside that tree, so reaching for
it risks the fallback throwing too - which shows the user nothing at all.

The copy says the data is safe, because when a journal's screen goes blank the
natural assumption is that it is gone.
