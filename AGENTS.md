# Expo HAS CHANGED

Read the exact versioned docs at https://docs.expo.dev/versions/v57.0.0/ before writing any code.

# Release Pipeline Architecture

GitHub Actions handles orchestration (semantic-release, change detection).
EAS Workflows handle Expo-specific jobs (builds, OTA updates).

- `semantic-release` manages `expo.version` in `app.json` — do NOT manually edit this field.
- `runtimeVersion` uses the `fingerprint` policy — the runtime version tracks NATIVE
  project state, not `expo.version`. Do not switch it back to `appVersion`: semantic-release
  bumps `expo.version` on every release, which would change the runtime version every time
  and make OTA updates undeliverable to already-installed builds.
- Native-affecting changes require a new EAS build. JS-only changes ship as OTA updates.
- Conventional commits are enforced. Use `fix:`, `feat:`, `feat!:`, `BREAKING CHANGE:` etc.
- Do NOT add `[skip ci]` to commits unless intentional — it will skip the release pipeline.
