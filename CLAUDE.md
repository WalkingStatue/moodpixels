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
- Charts: `react-native-gifted-charts` (needs `react-native-svg` + `expo-linear-gradient` peers).

## Architecture
- `app/` — routes. Tabs: `(tabs)/index.tsx` (grid), `(tabs)/stats.tsx`, `(tabs)/settings/*`.
  Modal route `app/day/[date].tsx` is the mood-entry sheet.
- `db/` — `schema.ts` (Drizzle tables), `db.ts` (**opened with `{ enableChangeListener: true }`**
  so `useLiveQuery` updates live), `migrations/`. Migrations run in `app/_layout.tsx`, which
  also seeds default moods and handles biometric app-lock.
- `components/` — the shared UI library (see Design system).
- `lib/` — `theme.ts` (JS color palette + `useThemeColors()`), `color.ts`
  (`getReadableTextColor` for contrast), `streaks.ts` (pure streak logic, unit-tested).

Data model: `moodDefinitions { id, label, colorHex, icon (emoji), sortOrder, isDefault,
isArchived }`, `dayEntries { date PK, note, timestamps }`, `dayEntryMoods { dayEntryDate,
moodId, loggedOrder }`.

## Design system (Modern minimal, light + dark)
- **Tokens** are semantic CSS variables in `global/global.css` (`:root` = light,
  `@media (prefers-color-scheme: dark)` = dark), referenced in `tailwind.config.js` as
  `bg-surface`, `text-textMuted`, `border-border`, `text-accent`, etc. Dark mode follows the
  **system** (NativeWind `darkMode: 'media'`) — no manual toggle.
- Use **semantic classes only** — never hardcode hex or use raw `gray-*`/`blue-*`.
- For code that needs color *values* (charts, tab bar, StatusBar), use `useThemeColors()`
  from `lib/theme.ts` (kept in sync with `global.css`).
- **Mood `colorHex` is data, not theme** — never token-swap it. Overlay text on a mood color
  via `getReadableTextColor()`.
- Build screens from `components/`: `ScreenContainer` (safe-area, no `mt-8` hacks),
  `ScreenHeader`, `Card`, `ListRow`, `Button` (never raw RN `<Button>`), `IconSymbol`
  (Feather set), `MoodPill`/`Chip`, `FAB`, `StatTile`, `EmptyState`, `LoadingState`, `Toggle`.
  Feedback via `useToast()` (not `Alert`, except blocking destructive confirms).

## Branching & CI/CD
- Branches: `main` (prod) ← `staging` ← `preview` ← `dev` ← `feature/*`. PR features into `dev`.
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
- `runtimeVersion.policy: "appVersion"` ties runtime version to `expo.version`.
- **New build required**: any change to `app.json` plugins/ios/android fields, new native
  dependency, changes under `ios/` or `android/`, any semver major/minor bump that changes
  the runtime version.
- **OTA update**: pure JS/TS/asset changes that don't affect native code or runtime version.

### Secrets
- `EXPO_TOKEN`: EAS robot token — lets GitHub Actions run `eas workflow:run`.
- `GITHUB_TOKEN`: auto-provided — used by semantic-release for tags/releases.

### Conventional Commits
- Enforced via `commitlint` + `husky` commit-msg hook.
- `fix:` → patch, `feat:` → minor, `BREAKING CHANGE:` / `!` → major.
- `chore:`, `docs:`, `style:`, `refactor:`, `test:` → no release.

### EAS Workflows (`.eas/workflows/`)
- `build-dev.yml` — dev client (triggered on push to `dev`)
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
