# MoodPixels 🎨

A local-first **"year in pixels"** mood tracker built with Expo. Each day is a
colored cell in a 12-month grid — tap a day to log how you felt (one or more
moods + a short note) and watch your year fill in. Everything lives on your
device; there is no account and no server.

## Features
- **Pixel grid** — your whole year at a glance, one color per day.
- **Multiple moods per day** with a note, fully customizable (color, face, label).
  The order you pick them in decides which paints the day.
- **Insights** — mood frequency chart, current/longest logging streaks, month summaries.
- **Daily reminder**, **biometric app lock**, and **JSON backup / restore**.
- **Light & dark** themes — follow your system, or pin one. The accent follows the
  profile face you pick.
- 100% offline — local SQLite storage.

## Tech
Expo SDK 57 · React Native 0.86 · expo-router · NativeWind v4 · Reanimated 4 ·
Drizzle ORM + expo-sqlite (`useLiveQuery`) · react-native-svg.

## Getting started
```bash
npm install            # uses .npmrc (legacy-peer-deps) for React 19 peers
npx expo start --dev-client
```
MoodPixels uses native modules (SQLite, biometrics, notifications), so it runs in a
**development build**, not Expo Go.

- **Run on a device (build the dev client):** `npx expo run:android`
- **Day-to-day:** `npx expo start --dev-client` — JS/UI edits hot-reload over Wi-Fi.
- **Standalone app (no laptop needed):** `npx expo run:android --variant release`
- **Cloud build:** `npx eas-cli build --profile preview --platform android`

## Project layout
```
app/              expo-router routes (tabs: grid, stats, settings; day/[date] modal)
components/       shared UI library (Button, Card, ListRow, ScreenHeader, …)
lib/              theme tokens, color helpers, streak logic
db/               Drizzle schema, client, migrations
```

## Scripts
| Command | Description |
|---|---|
| `npm test` | Jest unit tests |
| `npx tsc --noEmit` | TypeScript typecheck |
| `npm run lint` | Expo lint |
| `npm run release:check` | Dry-run release & native vs JS change classification |
| `npm run release:preview` | Manual release flow targeting `preview` channel |
| `npm run release:production` | Manual release flow targeting `production` channel |

## Release & Versioning
- **Commit Format**: Commits must follow [Conventional Commits](https://www.conventionalcommits.org/) (e.g. `feat:`, `fix:`, `feat!:`). Enforced via `commitlint` and `husky`.
- **Branch Flow**: `feature/*` → `dev` → `preview` → `staging` → `main`.
- **Automated Releases**: Pushes to `preview` and `main` trigger `semantic-release` on GitHub Actions:
  - Detects semver bumps automatically (`fix:` → patch, `feat:` → minor, `BREAKING CHANGE:` → major).
  - Determines if changes affect native code (`app.json` plugins/native configs, native dependencies, `ios/`/`android/` directories).
  - **Native-affecting** → Triggers EAS Build workflow to generate an installable APK.
  - **JS/Asset-only** → Triggers EAS Update workflow to publish an OTA update without reinstalling.

See `CLAUDE.md` and `AGENTS.md` for full architecture notes.

