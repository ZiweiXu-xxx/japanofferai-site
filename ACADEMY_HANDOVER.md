# VION Academy rollout — 2026-12-07

The owner approved the Academy visual design. The current public /learn page is a 20-sentence sample served via three Vercel project-level rewrites, routing version 78cb0e46-9b73-4daf-8a4a-eed275d52af3. The existing full English classroom remains unchanged and linked from the sample.

## This branch
- learn.html: same-origin sample and course interface, local progress and import/export.
- Shared navigation points to /learn; site-lang.js increments navigation cache version.
- api/data.js dispatches academy-content without increasing the serverless function count.
- academy-content verifies Supabase access tokens and reads only the caller's old progress via RLS. Full content is disabled by default. No new database schema or progress writes.
- The full 3000-sentence private course JSON is deliberately NOT committed to this public repository.

## Remaining rollout gates
1. Confirm the owner's private Supabase Storage bucket vion-academy-private and object academy-course.json are not accessible to anonymous/public clients. Never put complete course data or credentials in this repo.
2. Explicitly enable VION_ACADEMY_ENABLE_SIGNED_IN_FULL only in preview after private content setup; this grants access to signed-in users, not paid entitlement. Before paid launch implement entitlement checks and scoped content delivery. No release of full course until authorized and verified.
3. Verify actual auth/session storage, course loading, all 3000 IDs, old progress import and failure states. Cloud progress is read-only; full bidirectional sync not implemented. Do not overwrite existing learning_progress.
4. Vercel project routes currently shadow /learn, /site-lang.js and /assets/js/platform-nav.js, including Git preview. HTTP 200 on these paths alone does not prove the Git version is served. Test the Git page on an isolated non-shadowed test path or isolated preview project before merge. Do not remove active routes before a verified Git production build contains the working replacement.
5. After approved merge and production verification, stage removal of only the three Academy temporary routes (keep any other routes); test staged route preview and then publish. Roll back if necessary. Record the production commit and routing version.
6. Test from mainland China on real networks, including login and complete course loading. Do not claim accessibility from overseas HTTP tests.

No changes to brand home, collector edition, Me, finance, payment or original English production deployment. Coordinate branch work with Muse. Do not merge this branch until rollout checks are complete.
