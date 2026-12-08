# Expo HAS CHANGED

Read the exact versioned docs at https://docs.expo.dev/versions/v58.0.0/ before writing any code.

# Pull Requests & Promotion Policy

- **ALWAYS use GitHub Pull Requests (`gh`)**: NEVER perform direct `git merge` or push directly into environment branches (`dev`, `preview`, `staging`, `main`).
- All promotions must follow: `feature/*` → `dev` → `preview` → `staging` → `main` via PRs (`gh pr create` and `gh pr merge --merge`).

# Release Pipeline Architecture

GitHub Actions handles orchestration (semantic-release, change detection).
GitHub Actions builds signed Android APKs and publishes preview OTAs directly using EAS CLI. Production OTAs use EAS Workflows.

- `semantic-release` manages `expo.version` in `app.json` — do NOT manually edit this field.
- `runtimeVersion` uses the `fingerprint` policy — the runtime version tracks NATIVE
  project state, not `expo.version`. Do not switch it back to `appVersion`: semantic-release
  bumps `expo.version` on every release, which would change the runtime version every time
  and make OTA updates undeliverable to already-installed builds.
- Native-affecting changes require a new native build. JS-only changes ship as OTA updates.
- Conventional commits are enforced. Use `fix:`, `feat:`, `feat!:`, `BREAKING CHANGE:` etc.
- Do NOT add `[skip ci]` to commits unless intentional — it will skip the release pipeline.

# Local Builds & Cloud Quotas

- `build-dev.yml` on EAS is set to manual `workflow_dispatch` only to preserve EAS build quota. Build dev clients locally using `npx expo run:android`.
- When EAS cloud build quota is exhausted, build APKs locally and upload to the GitHub release using `gh release upload <tag> <path_to_apk>`.
