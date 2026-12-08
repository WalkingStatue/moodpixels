# Publish Android preview OTA updates from GitHub Actions

Move JavaScript bundling onto the GitHub runner that already prepares each preview release. Today that runner dispatches an EAS Workflow and waits while Expo allocates a second machine. Publishing directly with EAS CLI removes that queue. Expo still hosts the updates, so an installed preview APK can receive them through its existing channel.

## Implementation

1. **Use the existing release decision.** In the [release workflow](../.github/workflows/release.yml), select the direct publisher when semantic-release has created a preview release and change detection has classified it as OTA-compatible. Bundle the commit identified by the release tag. Keep the native APK and production publishing paths as they are during the preview rollout.
2. **Reproduce the preview environment.** Reuse the runner's Node installation, locked dependencies and existing `EXPO_TOKEN`. Carry over `APP_VARIANT=production`, `APP_UPDATE_CHANNEL=preview` and `ANDROID_VERSION_CODE=1` from the [preview job](../.eas/workflows/update-preview.yml). Check which Expo preview environment variables the bundle uses and expose the same values to runtime verification and publishing.
3. **Verify compatibility before upload.** Use the [baseline finder](../scripts/find-ota-baseline.js) to locate the last delivered preview APK. Retain the APK checksum and channel checks, then pass its embedded fingerprint as `EXPECTED_OTA_RUNTIME` to `node scripts/ota-runtime-guard.js verify`. Stop if the baseline is ambiguous or the fingerprints differ. Investigate a mismatch before deciding whether the release needs a new APK.
4. **Publish and record the result.** Set `RELEASE_TAG` to the tag created by semantic-release and run the command below on the GitHub runner. Capture the returned update group ID. After a successful publish, attach the existing `moodpixels-ota-completed.json` receipt with its schema version, release tag, channel, baseline tag and runtime. Record the group ID and elapsed time in the GitHub job summary. [EAS CLI reference](https://docs.expo.dev/eas/cli/#eas-update)

   ```sh
   eas update --platform android --channel preview --environment preview \
     --message "$RELEASE_TAG" --non-interactive --json
   ```

## Rollout and acceptance

- On the feature PR, export an Android preview bundle without publishing. Update the [workflow regression tests](../scripts/__tests__/detect-change-type.test.cjs) to cover the direct publisher, including a runtime mismatch that blocks upload and a native change that selects the APK path.
- Promote through PRs from `feature/*` to `dev` to `preview`. Use the first JS-only release with an observable app change for the device check.
- Confirm the Expo update group targets Android and the expected preview runtime, and that the release receipt points to the delivered APK. On a phone already running that APK, accept the update and verify the visible change after reload.
- Compare merge-to-publication time with a previous EAS-hosted preview OTA. Record bundling and upload time separately so the team can see where the remaining delay occurs.

## Recovery

Keep the current EAS preview workflow available during rollout. If GitHub fails before publishing, the same release can use that workflow with the same runtime check. If the upload result is unclear or receipt creation fails, first check Expo for an update group matching the release, channel and runtime. Restore the receipt for a confirmed publication. Retry publishing only after confirming no matching update was published. To restore the old path for future previews, revert the publisher change through the usual promotion PRs.
