// JapanOffer AI — Billing router (one Vercel Serverless Function).
//
// Vercel Hobby allows at most 12 Serverless Functions per deployment; the
// project had 17 separate api/*.js files, so deployments started failing.
// The four Stripe billing endpoints below used to be four files; their
// handlers now live verbatim in lib/handlers/ and this single function
// dispatches to them by the `route` query parameter.
//
// Old public URLs are unchanged — vercel.json rewrites each one here:
//   /api/create-checkout     -> /api/billing?route=create-checkout
//   /api/cancel-subscription -> /api/billing?route=cancel-subscription
//   /api/credits             -> /api/billing?route=credits
//   /api/pricing             -> /api/billing?route=pricing
// (plus the same paths with a .js suffix, which billing.js fetches.)
//
// Behaviour is identical to the old standalone files: each handler keeps
// its own module state, response fields, error shapes and auth checks —
// including the live-Stripe-key guard in create-checkout and
// cancel-subscription. This router only picks which handler runs; it never
// touches req/res itself.
//
// NOTE: /api/stripe-webhook stays a separate function on purpose — Stripe's
// webhook URL points at it, and changing that would need a Stripe Dashboard
// change. It is not routed through here.

import createCheckoutHandler from "../lib/handlers/create-checkout.js";
import cancelSubscriptionHandler from "../lib/handlers/cancel-subscription.js";
import creditsHandler from "../lib/handlers/credits.js";
import pricingHandler from "../lib/handlers/pricing.js";

import walletTest from "../lib/handlers/vion-wallet-test.js";
const ROUTES = {
  "wallet-test": walletTest,
  "create-checkout": createCheckoutHandler,
  "cancel-subscription": cancelSubscriptionHandler,
  credits: creditsHandler,
  pricing: pricingHandler,
};

export default async function handler(req, res) {
  const route = req.query && req.query.route;
  const fn = ROUTES[route];
  if (!fn) {
    return res.status(404).json({ error: "Unknown route." });
  }
  return fn(req, res);
}
