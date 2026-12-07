# VION Academy rollout — 2026-12-07

## Production
The owner's approved 20-sentence sample is live on /learn via three project-level rewrites, routing version 78cb0e46-9b73-4daf-8a4a-eed275d52af3. The original English classroom remains unchanged and linked. Git preview routes can be shadowed; /academy is a separate alias for testing the actual new Git page.

## Supabase
The active JapanOffer project now has the applied migration 20261207034441_vion_academy_isolated_private_content_progress_identity (recorded in this branch). Four new server-only RLS tables: vion_academy_content, vion_academy_progress, vion_product_identity, vion_academy_entitlements. No changes to existing tables. Content seeded from the owner-provided handover, 154 chunks: manifest, 150 days / 3000 unique sequential sentences, 789 vocabulary entries, 188 patterns, 44 grammar entries. No full course content or credentials are committed. Anonymous and authenticated direct SELECT grants are revoked; service_role reads the content. Do not alter the old learning_progress table.

## New implementation
- API academy-content validates the actual Supabase access token, refuses anonymous auth, loads the private course from database, and checks entitlement in production unless an explicit signed-in-free rollout flag is set.
- Preview uses VERCEL_ENV=preview with configured server credentials. Keep Vercel Authentication enabled; do not share the protected preview publicly. Production is off until VION_ACADEMY_ENABLE_ENTITLED_FULL or VION_ACADEMY_ENABLE_SIGNED_IN_FULL is explicitly enabled.
- Separate account-scoped local progress. New cloud progress uses revision-checked PATCH or insert; conflicting revisions return 409. Old progress can be manually imported read-only. Manual cloud read/save; no background overwrite.
- Identity and entitlement tables exist; no issued serials, activation codes, redemption endpoint, or paid launch yet.

## Release gates
1. Verify /academy Git preview, API status, authentication rejection, full course retrieval with an actual authorized test account, account isolation, cloud save/load and conflict behavior. Verify preview auth and environment. Never request passwords or tokens in chat.
2. Do not remove temporary live routes until a verified Git production build replaces them. After approved merge and successful deployment, stage removal of only the three Academy routes, test staged alias and promote; rollback if necessary.
3. Verify user-visible login, content and network from mainland China. Overseas HTTP 200 is not evidence of mainland access.
4. Before paid launch, implement entitlement issuance and atomic one-time redemption, rate limiting, operational and support policies. No fake serials or launch claims.

No changes to brand home, collector edition, Me, finance, payment, or original classroom. Coordinate overlapping changes with Muse; PR #45 remains draft until release gates are met.
