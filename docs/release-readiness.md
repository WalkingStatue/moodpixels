# MoodPixels release readiness

Status checked on 3 October 2026 against dev at d64b786 and the changes on feature/remaining-release-readiness. This is the execution checklist for the September 26 research and release plan. A code fix is not evidence that a physical-device or store gate has passed.

## Android emulator verification — 3 October 2026

Base native build: dev commit a3f852c (PR #60 merged), MoodPixels Dev
`com.walkingstatuesteam.moodpixels.dev`, version `0.2.0-preview.17`, versionCode 1,
minSdk 24 / targetSdk 36. Device: Medium_Phone, Google sdk_gphone64_x86_64,
Android 16 / API 36. APK debug certificate SHA-256:
`fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c`.
Embedded runtime: `08715445914bd62fa35166e5fafba2055b0a18e2`.
Follow-up startup and backup fixes were loaded through Metro from
`feature/android-emulator-verification`, not installed as a signed production update.
Only fictional journal data was used. Native builds were stopped before running
the emulator; Metro used two workers and IPv4 localhost only.

- Passed: save Excited + Happy on 2026-10-03; save a note-only day on 2026-10-02;
  both entries survive an app restart. Insights shows 2 logs, a 2-day streak and
  2/3 days logged; note-only days do not enter mood rankings.
- Passed: deep links for 2026-10-04 and 2026-02-30 show “This day cannot be opened”.
- Passed: installed package has no READ_EXTERNAL_STORAGE, READ_MEDIA_* or
  ACCESS_MEDIA_LOCATION request; gallery export creates an image in DCIM.
- Passed: Android document-picker restore preview reports 2 new days and 1
  overlap. Cancelling changes no rows. Confirming adds a note-only day and an
  archived custom mood/day while preserving the overlapping original day.
- Passed: a temporary SQLite trigger aborting the second new restore day causes
  the actual UI import transaction to fail. All mood, day and join rows match
  the pre-import snapshot exactly. The trigger was removed before normal restore.
  This is one native failure position, NOT the complete save/clear/restore matrix.
- Passed: denying notification permission leaves reminders off; granting it
  schedules exactly one daily reminder at 21:00. After external permission
  revocation and a full cold start, the saved setting is off and schedule empty.
- Passed: with no enrolled biometrics, lock enabling leaves the journal open.
  After enrolling an emulator-only fingerprint, cancelling enable does not enable
  the lock, successful simulated authentication enables it, and its setting
  persists. Enabled screenshots are black; a short background trip is within
  grace, a 22-second trip prompts again, cancellation shows App Locked, and
  disabling restores normal screenshots. Physical biometric/recent-app preview,
  external-flow and production-cold-start checks remain outstanding.
- Found/fixed: an unlocked startup could reject screen-privacy cleanup when the
  Android activity disappeared, leaving authChecked unset. Startup now reports
  cleanup failure and completes only when lock is explicitly off; unreadable or
  enabled lock policy fails closed. Six regression cases cover the policy.
- Found/fixed in code: synchronous PBKDF2 took 22,438 ms for a tiny encrypted
  backup in this emulator. UI export/import now await noble-hashes 2.4.0's
  yielding PBKDF2-SHA256 path, preserving 100,000 iterations, independent keys,
  AES/HMAC envelope v2 and legacy v1 compatibility. Cross-reader, Unicode,
  wrong-password, tampered-header and timer-yield tests pass. Native remeasurement
  and full encrypted file-picker round-trip must be recorded before closure.
- Automated verification: 27 Jest suites / 374 tests, TypeScript and lint passed.
- Paused at the user's request before the encrypted picker round-trip: the
  Android keyboard obscures the backup passphrase modal. A trial height-based
  keyboard-avoidance change did not fix it and was reverted. This UI issue and
  native post-fix encryption timing remain open; preview promotion is not a
  claim that those checks passed.

These results do not close any two-physical-device, old-signed-install upgrade,
Play Console, production-signing, full rollback-matrix, accessibility or
lower-end performance gate below. The new dependency also changes fingerprint
inputs: use the existing conservative native-build release path before shipping,
even though the library itself has no native module.

## Already implemented before this work

- Save and clear use synchronous Drizzle transactions with synchronous statements.
- Restore uses the same transaction contract and imports new dates only, preserving existing days and mood definitions. This avoids destructive replacement and mixed mood joins.
- New encrypted exports use envelope v2 with independent keys, mandatory authentication and authenticated security metadata. Legacy v1 import remains supported; its headers were not authenticated by the old format.
- Native configuration, lockfile and removed/unknown dependency changes require a binary. CI and native builds use Node 26 LTS. Fingerprint runtime policy remains enabled; semantic-release owns app versioning.
- Notification channels are configured. Response deduplication uses delivery time rather than only the repeating request identifier.
- Privacy information exists in Settings and public website source exists under website/.
- The live public site is maintained in the separate WalkingStatue/moodpixels-site repository. Its GitHub Pages custom domain and enforced HTTPS were verified; /privacy/, /terms/ and /support/ each returned HTTP 200 on 3 October 2026.
- GitHub run 36307903058 built and verified the preview APK and distributed it to Firebase. The subsequent GitHub release attachment failed; successful Firebase distribution does not prove device acceptance.

## Implemented in this feature branch

- Reject malformed, array and future day deep links before mounting journal queries. Revalidate before save/clear. Unknown mood IDs fail atomically; previously selected archived moods remain preservable.
- Count note-only entries in monthly logs and consistency. Exclude them from mood scores and mood rankings.
- Label the floating log button for screen readers.
- Say “Last export attempted” and explain that closing a share sheet does not confirm saving. Check file bytes before reading and parsing; show a restore preview even without overlaps. Restore is explicitly additive, with existing days/mood definitions preserved.
- Reject non-hex, non-block-aligned and oversized encrypted ciphertext before key derivation.
- Add public privacy/terms links and support email in Settings, plus the distinction between biometric access and database encryption.
- Remove broad photo, video, audio and media-location read permissions from native configuration. Gallery export requests only write access; confirm actual generated manifest and older Android gallery behavior on the candidate binary.
- Use expo-screen-capture to protect Android screenshots and recent-app snapshots when App Lock is enabled. This requires a new binary and physical-device verification.
- Compare ancestor release tags on the same channel at the exact released commit. Unknown history/diff/config errors require a native build. Assets, dependency resolution and native config changes are conservative binary triggers.
- Fix release attachment uploads by supplying the repository explicitly. Record the actual checked-out commit in APK identity metadata.
- Add an opt-in manual signed AAB build to the existing Gradle lane. Validate bundle structure, package, version code, API target and upload certificate. Keep the automatic APK/Firebase behavior and avoid EAS cloud quota use.
- Scope mobile Jest to __tests__/ so it does not consume the separate website's Playwright suite.

## Incomplete before wider distribution

Local verification: 25 Jest suites / 363 tests passed; 45 release-script tests passed; TypeScript, lint and Expo config inspection passed. Native manifest introspection includes explicit removal directives for all blocked media-read permissions. No native build, AAB validation against a real built artifact, or physical-device acceptance is claimed for this branch.

- [ ] Merge the feature PR into dev after CI. Promote only through PRs: dev → preview → staging → main. Do not skip device gates to promote a candidate.
- [ ] Build and install the new native binary; an OTA alone cannot install expo-screen-capture.
- [ ] Complete the device matrix below on two physical Android devices, including a lower-end device.
- [x] Verify privacy, terms and support URLs resolve over HTTPS on moodpixels.dhruvsaija.in. The separate untracked moodpixels-site/ project was preserved.
- [ ] Verify the support mailbox receives messages and replies; no test email was sent.
- [ ] Audit the generated release manifest and actual network/permission behavior, including update requests, media saving and OS backup/transfer behavior.
- [ ] Recover or replace the expired September 27 Actions APK artifact if needed. The attachment fix prevents future failures; it cannot recreate an expired artifact. Check existing Firebase access before rebuilding.

## Device evidence required

For each case, record the candidate commit, versionCode, runtime, signer, Android version, device model, steps, expected result and observed result. Use fictional journal data. Never uninstall a real journal to diagnose an upgrade failure.

- [ ] Upgrade an older signed install without clearing data; confirm notes, mood order, customizations and settings survive migration.
- [ ] Inject a failure after every save/clear mutation and after the second and final restore row using a test-only native harness. Query SQLite after failure and after reopening; every prior row, note and mood order must be intact.
- [ ] Plain and encrypted backup round-trip to a second device, including legacy formats, note-only entries, archived/custom moods, overlapping dates and incorrect passphrases. Confirm additive restore leaves existing days untouched.
- [ ] Cancel export and import; confirm wording makes no saved-backup claim and cancelling restore changes no rows.
- [ ] App Lock enabled/disabled, cold start, failed biometric prompt, grace interval, recent-app previews, external file picker/share return and lock setting persistence. Confirm snapshots are hidden when enabled and image sharing/gallery saving still work.
- [ ] Notification permission granted, denied, later revoked, reboot and repeated reminder taps on separate deliveries. Each tap should open the current day once.
- [ ] TalkBack, large text, color-independent mood identification and grid navigation.
- [ ] Profile grid, stats and note search with 1, 5 and 10 years of fictional entries on the lower-end device. Record latency and memory before deciding on query/pagination changes.

## Play release incomplete

Dhruv confirmed on 3 October 2026 that no Play Console account exists yet. No Play upload, signing enrollment, internal/closed test or production access has been completed.

- [ ] Create and verify the Play Console account and app; confirm account type and applicable testing requirement.
- [ ] Confirm launch countries and support capacity.
- [ ] Decide Play App Signing and upload-key continuity using the existing certificate. Test the actual Firebase-to-Play upgrade path; provide verified export/restore steps if certificate differences require reinstalling.
- [ ] Produce and process the exact signed candidate AAB in Play internal testing; inspect pre-launch reports and increasing versionCode.
- [ ] Complete Data safety, Health apps, content rating, target audience, ads status, app access and privacy/support metadata against the actual binary.
- [ ] Create truthful listing screenshots with fictional data: year grid, mixed moods, note search, insights, verified backups and customization. Listing copy from the research plan is proposed, not published.
- [ ] Complete account-specific closed testing and production-access approval. Firebase testers do not count as Play opt-ins.
- [ ] Launch the free core in selected countries only after all release gates pass.

## Product and monetization work after reliability gates

- [ ] Observe first-run usability with ten target testers and record whether eight save unaided within 60 seconds. Report counts as well as percentages.
- [ ] Observe voluntary reuse in two cohorts, including D7 returns and logging on three distinct days in week one. Use consented observation or optional local summaries, without collecting journal content.
- [ ] Recruit visual-journaling users and maintain a privacy-safe support/incident log. Add real screenshots and a tested beta/store destination to the public product page.
- [ ] Interview 12–15 retained users after at least seven days. Validate two tangible new Plus benefits and launch-market price points. Existing faces, customization, insights, basic sharing and backup remain free.
- [ ] Build the selected Plus benefits only after the interviews. Theme collections and print/PDF layouts are candidates, not approved scope. Widgets, activity tags and cloud sync remain deferred proposals.
- [ ] Select and disclose a Play Billing integration; build a new binary and verify completed/pending/cancelled purchases, acknowledgement, reinstall/restore, refunds, offline entitlement and interrupted checkout before charging.
- [ ] Refresh competitor reviews, regional checkout prices and store requirements before submission. No recurring research automation or analytics collection is enabled by this checklist.

Pause distribution for confirmed lost/corrupt history, broken restore/signing continuity or sensitive-data exposure. Pause charging for broken entitlement restore or misleading charge presentation. Keep build/device evidence without private journal content.
