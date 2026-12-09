// JapanOffer AI — Dashboard data router (one Vercel Serverless Function).
//
// Vercel Hobby allows at most 12 Serverless Functions per deployment; the
// project had 17 separate api/*.js files, so deployments started failing.
// The seven dashboard data endpoints below used to be seven files; their
// handlers now live verbatim in lib/handlers/ and this single function
// dispatches to them by the `route` query parameter.
//
// Old public URLs are unchanged — vercel.json rewrites each one here:
//   /api/dashboard          -> /api/data?route=dashboard
//   /api/news               -> /api/data?route=news
//   /api/econ               -> /api/data?route=econ
//   /api/goals              -> /api/data?route=goals
//   /api/briefing           -> /api/data?route=briefing
//   /api/ai-suggestions     -> /api/data?route=ai-suggestions
//   /api/learning-progress  -> /api/data?route=learning-progress
// (plus the same paths with a .js suffix, which billing.js used to fetch.)
//
// Behaviour is identical to the old standalone files: each handler keeps
// its own module state (in-memory caches, rate-limit buckets), its own
// response fields, error shapes and auth checks. This router only picks
// which handler runs; it never touches req/res itself.

import dashboardHandler from "../lib/handlers/dashboard.js";
import newsHandler from "../lib/handlers/news.js";
import econHandler from "../lib/handlers/econ.js";
import goalsHandler from "../lib/handlers/goals.js";
import briefingHandler from "../lib/handlers/briefing.js";
import aiSuggestionsHandler from "../lib/handlers/ai-suggestions.js";
import learningProgressHandler from "../lib/handlers/learning-progress.js";
import academyContentHandler from "../lib/handlers/academy-content.js";
import vaultCollectionHandler from "../lib/handlers/vault-collection.js";

import vionAdminHandler from "../lib/handlers/vion-admin.js";
import activationHandler from "../lib/handlers/vion-activation.js";
import orderClaimsHandler from "../lib/handlers/order-claims.js";
import uidClaimsHandler from "../lib/handlers/uid-claims.js";
import orderTrialHandler from "../lib/handlers/order-trial.js";

const ROUTES = {
  "vion-admin": vionAdminHandler,
  "vion-activation": activationHandler,
  "order-claims": orderClaimsHandler,
  "uid-claims": uidClaimsHandler,
  "order-trial": orderTrialHandler,
  dashboard: dashboardHandler,
  news: newsHandler,
  econ: econHandler,
  goals: goalsHandler,
  briefing: briefingHandler,
  "ai-suggestions": aiSuggestionsHandler,
  "learning-progress": learningProgressHandler,
  "academy-content": academyContentHandler,
  "vault-collection": vaultCollectionHandler,
};

export default async function handler(req, res) {
  const route = req.query && req.query.route;
  const fn = ROUTES[route];
  if (!fn) {
    return res.status(404).json({ error: "Unknown route." });
  }
  return fn(req, res);
}
