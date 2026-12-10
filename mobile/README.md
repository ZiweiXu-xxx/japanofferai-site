# VION mobile — 0.4 development preview

React Native / Expo native iOS and Android app. Work is isolated on the vion-mobile-mvp branch. Production has not been changed.

## Run and verify
From mobile/, use Node 22, npm install, npx expo install --check, npx expo-doctor, npx expo export --platform android and npx expo export --platform ios. Commit a generated lockfile before release. The new GitHub workflow .github/workflows/vion-mobile-checks.yml is configured to check both bundles. A workflow result has not been observed. Local container network cannot resolve GitHub, so no local installation, bundling or physical-device test has been completed.

Default API base is the existing production VION website. Internal builds can set EXPO_PUBLIC_VION_API_BASE to a trusted VION HTTPS preview deployment; never configure an untrusted host because authenticated API requests carry bearer tokens. The new authenticated mode=membership in lib/handlers/vion-activation.js is on this branch and must be deployed before the app can read actual Free/Pro status. Existing course status is separate from membership status. Do not use a service-role key in the app.

## Implemented source
- Editorial responsive homepage, five-tab navigation, shared dark palette and existing product imagery.
- Existing Supabase account email/password sign-in/sign-up, token refresh and OS-protected chunked session storage; logout.
- Full 3000 expression library through the existing server entitlement gate; vocabulary, grammar, search, translation self-test, bookmarks and mastery writes with revision-checked cloud sync.
- Published video catalogue via its existing public RLS policy; short-lived signed video URLs with original access checks, native video controls.
- Native MP3 playback via authorized sentence audio endpoint; explicitly label AI vs human source. Existing server on-demand generation only when the learner requests audio.
- Native career search, stock quote charts using real closing-price series, public news and daily briefing, account-specific digital collection, product concept gallery.
- Other workspace/creative/career tools remain clearly labelled browser entries; no native implementation claimed.
- Existing store products are concepts and not available for checkout. No fake job, stock quote, collection or payment data.

## Verified resource inventory (2026-12-10)
Read-only database inspection: 154 academy chunks, 3000 expressions, 7 published video resources and 24 ready sentence-audio records. This is inventory verification, not end-to-end app testing. The stock dashboard backend currently returns stocks only; no cryptocurrency quotes are fabricated. The existing video catalogue RLS permits published videos only to public callers.

## Release blockers
Native iOS/Android bundles and devices not yet verified; lockfile absent; membership status endpoint not deployed; production access and network tests required. Confirm signup email flow and secure storage on actual devices, add native password recovery and account deletion, release-ready privacy disclosures, store billing and server receipt validation, Android store and China filing requirements, and migrate remaining workspace functions to native. Do not enable paid membership before payment and entitlement review. Do not bypass course access or store review rules.
