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
Expo SDK 58 · React Native 0.88 · expo-router · NativeWind v4 · Reanimated 4 ·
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
- **Run the developer app:** `npx expo run:android` builds `com.walkingstatuesteam.moodpixels.dev`, which can sit beside the production app.
- **Signed preview/production APK:** Run the **Android APK** GitHub Actions workflow. It is the only supported producer of the production package, so every install is signed by the same release key.

The GitHub Android build needs four repository secrets from the Android upload keystore: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, and `ANDROID_KEY_PASSWORD`. Add `ANDROID_SIGNING_CERT_SHA256` with that key's SHA-256 certificate fingerprint, and the audited `ANDROID_VERSION_CODE_BASE` repository variable. Reuse the existing EAS key so APKs can update the installed EAS-signed app. The workflow verifies the package, version code, signature, and file checksum before Firebase distribution, then attaches the APK and build-identity JSON to the GitHub release.

Preview APK builds also distribute to Firebase App Distribution. Add `FIREBASE_SERVICE_ACCOUNT_BASE64` (a base64-encoded Firebase App Distribution Admin service-account JSON key), `FIREBASE_APP_ID`, and `FIREBASE_TESTER_GROUPS` (for example, `preview-testers`) as repository secrets. The Firebase key is decoded only on the GitHub runner and removed after upload.

Preview Android builds can also offer opt-in release notifications through Firebase Cloud Messaging. Set the `FIREBASE_ANDROID_CONFIG_BASE64` Actions secret to the Base64-encoded Firebase Android configuration for `com.walkingstatuesteam.moodpixels`. Set `FCM_SENDER_BASE64` to the Base64-encoded JSON key for a sender in the same Firebase project with the Firebase Cloud Messaging API Admin role. Enable the FCM HTTP v1 API for that project. The release job sends an alert after a signed preview APK is attached or a preview OTA is published.

Configure the Android file before building the first preview APK with notifications. For the manual EAS OTA fallback, supply the same client configuration as the preview environment's `MOODPIXELS_GOOGLE_SERVICES_FILE` secret file. Release testers can enable **Settings → Update notifications** after installing that APK. [Android Firebase configuration](https://firebase.google.com/docs/android/setup) · [FCM server authorization](https://firebase.google.com/docs/cloud-messaging/send/v1-api)

For a Play upload candidate, manually run **Android APK** with an immutable candidate commit/tag, the intended channel, and `build_bundle=true`. This uses the existing Gradle/signing lane without EAS cloud build quota and produces a separate `moodpixels-android-aab` artifact. Bundle validation checks package, version code, target API and upload certificate; the identity file records the actual checked-out commit and checksum. There is no automatic Play submission. Play Console setup, Play App Signing continuity, internal/closed tests and approval remain separate gates; see [release readiness](docs/release-readiness.md).

App Lock now protects Android screenshots and recent-app previews as well as biometric access. This adds `expo-screen-capture` and requires a new native build; rebuild local development clients with `npx expo run:android`. Verify grid image sharing and saving on that build with App Lock enabled.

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
  - **JS-only** → Publishes an Android OTA using EAS CLI on the GitHub runner for preview, or the EAS Update workflow for production. Bundled asset and dependency-resolution changes conservatively require a binary. iOS updates are disabled until iOS is supported.
  - **Release back-sync** → Opens `feature/release-sync-v<version>` → `dev` using `gh pr create`. The branch preserves the release tag's history and adds an empty chore commit so the release's `[skip ci]` does not suppress PR CI. Existing PRs are reused only when their base and exact head match; changed branches, duplicate PRs, closed/draft PRs, and conflicts require manual attention. No branch is force-pushed.
  - The sync runs even after an EAS failure and on no-release reruns. A rerun resolves the newest matching release tag on the release branch, never the pre-release workflow checkout. The release job waits for PR CI, then uses `gh pr merge --merge --match-head-commit` only when the PR is mergeable, reviews allow it, and every check has passed. CI failures and conflicts leave the PR open for review. Do not squash or rebase release syncs.
  - Set `RELEASE_SYNC_TOKEN` to a repository-scoped App/PAT token with contents and pull-request write permissions. This lets the release workflow create and merge validated sync PRs without granting every GitHub Actions workflow repository-wide PR approval power.

Release script regression checks: `node --test scripts/__tests__/*.test.cjs`.

See `CLAUDE.md` and `AGENTS.md` for full architecture notes.

