@AGENTS.md

# MoodPixels

A local-first "year in pixels" mood tracker. Each day is a colored cell in a
31×12 grid; tapping a day logs one or more moods (+ an optional note). There is
**no backend** — all data lives in on-device SQLite. Stats show mood frequency,
logging streaks, and a per-month summary.

## Stack
- **Expo SDK 57**, React Native 0.86, React 19, expo-router (file-based routing, typed routes).
- **NativeWind v4** (Tailwind classes) for styling; **Reanimated 4** + gesture-handler for animation.
- **Drizzle ORM** over **expo-sqlite**, with `useLiveQuery` for reactive reads.
- Charts: hand-rolled (`components/MoodFrequencyChart.tsx`) over `react-native-svg`.
  `react-native-gifted-charts` was replaced — its `horizontal` BarChart never reports
  its true height — and is now an unused dependency (see TODO.md H1).

## Architecture
- `app/` — routes. Tabs: `(tabs)/index.tsx` (grid), `(tabs)/stats.tsx`, `(tabs)/settings/*`.
  Modal route `app/day/[date].tsx` is the mood-entry sheet.
- `db/` — `schema.ts` (Drizzle tables), `db.ts` (**opened with `{ enableChangeListener: true }`**
  so `useLiveQuery` updates live), `migrations/`. Migrations run in `app/_layout.tsx`, which
  also seeds default moods and handles biometric app-lock.
- `components/` — the shared UI library (see Design system).
- `lib/` — pure logic, unit-tested and free of `db`/React imports where possible:
  `theme.ts` (palette, `useThemeColors()`, `deriveAccent`), `themeStore.ts` (the
  authoritative colour scheme + accent), `color.ts` (contrast + HSL helpers),
  `streaks.ts`, `grid.ts` (calendar geometry), `backup.ts` (import validation),
  `appLock.ts`, `reminder.ts`, `daySelection.ts`.

Data model:
- `moodDefinitions { id, label, colorHex, icon (legacy, always ''), emotion (MoodFace
  name), sortOrder, isDefault, isArchived, isUserModified }` — `isUserModified` marks a
  BUILT-IN the user has edited or archived, so `syncDefaultMoods()` stops overwriting it.
- `dayEntries { date PK, note, timestamps }`
- `dayEntryMoods { dayEntryDate, moodId, loggedOrder }` — `loggedOrder` is the user's
  priority: 0 is the day's primary mood and drives the grid cell's diagonal split.

## Design system (Modern minimal, light + dark)
- **Tokens** are semantic CSS variables referenced in `tailwind.config.js` as
  `bg-surface`, `text-textMuted`, `border-border`, `text-accent`, etc.
- **The tokens are injected at runtime**, not resolved from the stylesheet.
  `ThemeVarsRoot` (components/AppearanceProvider.tsx) applies them via NativeWind's
  `vars()` from `themeCssVars(scheme, accentBase)`; `global.css` carries only the LIGHT
  values, as a first-paint default. Do not add a `.dark:root` block or a
  `prefers-color-scheme` query — a second mechanism resolves on NativeWind's colour
  scheme rather than ours and the two disagree mid-transition (TODO.md D7).
- **Scheme**: Settings offers Follow system / Light / Dark (`darkMode: 'class'`). Always
  read it with `useResolvedScheme()`, never NativeWind's `useColorScheme()` — see
  `lib/themeStore.ts` for why the latter cannot be trusted.
- **Accent** is derived from the user's profile face, hue only, with lightness clamped
  per scheme for contrast (`deriveAccent` in lib/theme.ts).
- Use **semantic classes only** — never hardcode hex or use raw `gray-*`/`blue-*`.
- For code that needs color *values* (charts, tab bar, StatusBar), use `useThemeColors()`
  from `lib/theme.ts`. It is the source for both JS and CSS; `__tests__/theme.test.ts`
  asserts `global.css` agrees with it.
- **Mood `colorHex` is data, not theme** — never token-swap it. Overlay text on a mood color
  via `preferredTextOn()` (not `getReadableTextColor`, whose threshold is wrong — TODO.md D6).
- Build screens from `components/`: `ScreenContainer` (safe-area, no `mt-8` hacks),
  `ScreenHeader`, `Card`, `ListRow`, `Button` (never raw RN `<Button>`), `IconSymbol`
  (Feather set), `MoodPill`/`Chip`, `FAB`, `StatTile`, `EmptyState`, `LoadingState`, `Toggle`.
  Feedback via `useToast()` (not `Alert`, except blocking destructive confirms).

## Branching & CI/CD
- Branches: `main` (prod) ← `staging` ← `preview` ← `dev` ← `feature/*`.
- **PULL REQUESTS ONLY**: **NEVER use direct `git merge`** or push directly to environment branches (`dev`, `preview`, `staging`, `main`). All promotions and merges must use GitHub PRs (`gh pr create` and `gh pr merge --merge`).
- **GitHub Actions** = orchestration brain, **EAS Workflows** = build/update hands.

### CI (`.github/workflows/ci.yml`)
- Runs on PRs + pushes to `dev`, `preview`, `staging`, `main`.
- TypeScript typecheck + Jest. Free, no EAS quota used.

### Release (`.github/workflows/release.yml`)
- Triggers on push to `main` or `preview` (+ manual dispatch).
- **Step 1**: `semantic-release` analyzes conventional commits → bumps `expo.version`
  in `app.json` + `package.json` → creates git tag + GitHub release + CHANGELOG.
- **Step 2**: `detect-change-type.js` diffs the release tag vs previous tag to classify
  changes as native-affecting or JS-only.
- **Step 3**: Triggers the appropriate EAS Workflow:
  - **Native** → `eas workflow:run .eas/workflows/build-*.yml` (new binary)
  - **JS-only** → `eas workflow:run .eas/workflows/update-*.yml` (OTA update)

### What triggers a new build vs an OTA update
- `runtimeVersion.policy: "fingerprint"` — the runtime version is a hash of the native
  project state (via `@expo/fingerprint`), so it changes only when native code does.
  It was `appVersion`, which tied the runtime to `expo.version`; since semantic-release
  bumps that on EVERY release, every OTA update was published under a runtime version no
  installed build had, and could never be delivered.
- **New build required**: any change to `app.json` plugins/ios/android fields, new native
  dependency, changes under `ios/` or `android/` — i.e. anything that moves the
  fingerprint. Version bumps alone no longer force a build.
- **OTA update**: pure JS/TS/asset changes, which now keep the same runtime version and
  therefore actually reach installed builds.

### Secrets
- `EXPO_TOKEN`: EAS robot token — lets GitHub Actions run `eas workflow:run`.
- `GITHUB_TOKEN`: auto-provided — used by semantic-release for tags/releases.

### Conventional Commits
- Enforced via `commitlint` + `husky` commit-msg hook.
- `fix:` → patch, `feat:` → minor, `BREAKING CHANGE:` / `!` → major.
- `chore:`, `docs:`, `style:`, `refactor:`, `test:` → no release.

### EAS Workflows (`.eas/workflows/`)
- `build-dev.yml` — dev client (manual `workflow_dispatch` only; build dev locally to preserve cloud quota)
- `build-preview.yml` — internal preview APK
- `build-staging.yml` — release candidate (triggered on push to `staging`)
- `deploy-production.yml` — production build from `main`
- `update-preview.yml` — OTA update to preview channel
- `update-production.yml` — OTA update to production channel
- All profiles are `distribution: internal` (no Play Store account).

## Commands
- `npm test` — Jest. `npx tsc --noEmit` — typecheck. `npm run lint`.
- `npx expo start --dev-client` — dev server (JS changes hot-reload wirelessly).
- `npx expo run:android` — build + install the dev client (needed only when **native** deps change).
- `npx expo run:android --variant release` — standalone release APK (runs offline, no Metro).
- `gh release upload <tag> <path_to_apk>` — attach a locally built APK to a GitHub release.
- `npm run release:check` — dry-run release and check change classification (native vs JS/OTA).
- `npm run release:preview` — manual release targeting preview channel/profile.
- `npm run release:production` — manual release targeting production channel/profile.

## Environment gotchas (Windows local Android builds)
- **Use JDK 17, not 25** — JDK 25 breaks the CMake/native step. `JAVA_HOME` points at the
  Gradle-managed Temurin 17 under `~/.gradle/jdks/`.
- **Gradle downloads need IPv4** — `GRADLE_OPTS=-Djava.net.preferIPv4Stack=true` (services.gradle.org
  times out over IPv6 on this network).
- **`npm install` needs `legacy-peer-deps`** (React 19 vs testing-library) — set in `.npmrc`.
- Dev builds load JS from Metro (need laptop + same Wi-Fi); **preview/release builds are standalone**.
