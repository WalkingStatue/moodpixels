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
- **Signed shareable APK:** Run the **Android APK** GitHub Actions workflow with the `preview` channel. It uses GitHub Actions minutes, not EAS Build quota.
- **Local preview release:** `npx expo run:android --variant release` — the app is configured to request Android OTA updates from the `preview` channel, so this works when EAS build quota is unavailable.

The GitHub Android build needs four repository secrets from the Android upload keystore: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, and `ANDROID_KEY_PASSWORD`. Reuse the existing EAS key so APKs can update the installed EAS-signed app. The workflow keeps its APK artifact for one day to stay within GitHub Free's 500 MB artifact allowance.

Preview APK builds also distribute to Firebase App Distribution. Add `FIREBASE_SERVICE_ACCOUNT_BASE64` (a base64-encoded Firebase App Distribution Admin service-account JSON key), `FIREBASE_APP_ID`, and `FIREBASE_TESTER_GROUPS` (for example, `preview-testers`) as repository secrets. The Firebase key is decoded only on the GitHub runner and removed after upload.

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
  - **Native-affecting** → Triggers the GitHub Actions Android APK workflow. It uses the existing Android signing key stored as GitHub secrets and distributes preview APKs to Firebase App Distribution.
  - **JS/Asset-only** → Triggers EAS Update workflow to publish an Android-only OTA update without reinstalling. iOS updates are disabled until iOS is supported.
  - **Release back-sync** → Opens `feature/release-sync-v<version>` → `dev` using `gh pr create`. The branch preserves the release tag's history and adds an empty chore commit so the release's `[skip ci]` does not suppress PR CI. Existing PRs are reused only when their base and exact head match; changed branches, duplicate PRs, closed/draft PRs, and conflicts require manual attention. No branch is force-pushed.
  - The sync runs even after an EAS failure and on no-release reruns. It uses `gh pr merge --merge --match-head-commit` only when the PR is mergeable, reviews allow it, and CI has passed. Pending/absent checks leave the PR open with a link in the job summary. After CI passes, rerun **Release** on the original release branch, or merge that PR with `gh pr merge <number> --merge`. Do not squash or rebase release syncs.
  - Set `RELEASE_SYNC_TOKEN` to a repository-scoped App/PAT token with contents and pull-request write permissions. This lets the release workflow create sync PRs without granting repository-wide PR approval power to every GitHub Actions workflow. This does not enable repository auto-merge; a pending PR still needs a rerun or a manual PR merge after checks pass.

Release script regression checks: `node --test scripts/__tests__/*.test.cjs`.

See `CLAUDE.md` and `AGENTS.md` for full architecture notes.

