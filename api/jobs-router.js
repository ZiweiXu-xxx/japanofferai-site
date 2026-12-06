// JapanOffer AI — Jobs router (one Vercel Serverless Function).
//
// Vercel Hobby allows at most 12 Serverless Functions per deployment; the
// project had 17 separate api/*.js files, so deployments started failing.
// The three jobs endpoints below used to be three files; their handlers
// now live verbatim in lib/handlers/ (converted from CommonJS to ESM so
// they share one module system) and this single function dispatches to
// them by the `route` query parameter.
//
// Old public URLs are unchanged — vercel.json rewrites each one here:
//   /api/jobs               -> /api/jobs-router?route=jobs
//   /api/search-real-jobs   -> /api/jobs-router?route=search-real-jobs
//   /api/import-public-jobs -> /api/jobs-router?route=import-public-jobs
// (plus the same paths with a .js suffix.)
//
// Behaviour is identical to the old standalone files: each handler keeps
// its own module state, response fields, error shapes and auth checks.
// This router only picks which handler runs; it never touches req/res
// itself. The daily cron (/api/cron-import-jobs, a separate function)
// still calls /api/import-public-jobs and /api/briefing by public URL,
// which the rewrites resolve to this router and the data router.

import jobsHandler from "../lib/handlers/jobs.js";
import searchRealJobsHandler from "../lib/handlers/search-real-jobs.js";
import importPublicJobsHandler from "../lib/handlers/import-public-jobs.js";

const ROUTES = {
  jobs: jobsHandler,
  "search-real-jobs": searchRealJobsHandler,
  "import-public-jobs": importPublicJobsHandler,
};

export default async function handler(req, res) {
  const route = req.query && req.query.route;
  const fn = ROUTES[route];
  if (!fn) {
    return res.status(404).json({ error: "Unknown route." });
  }
  return fn(req, res);
}
