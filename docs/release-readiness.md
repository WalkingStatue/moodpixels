# MoodPixels release readiness

Status checked on 3 October 2026 against dev at d64b786 and the changes on feature/remaining-release-readiness. This is the execution checklist for the September 26 research and release plan. A code fix is not evidence that a physical-device or store gate has passed.

## Already implemented before this work

- Save and clear use synchronous Drizzle transactions with synchronous statements.
- Restore uses the same transaction contract and imports new dates only, preserving existing days and mood definitions. This avoids destructive replacement and mixed mood joins.
- New encrypted exports use envelope v2 with independent keys, mandatory authentication and authenticated security metadata. Legacy v1 import remains supported; its headers were not authenticated by the old format.
- Native configuration, lockfile and removed/unknown dependency changes require a binary. CI and native builds use Node 22. Fingerprint runtime policy remains enabled; semantic-release owns app versioning.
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
