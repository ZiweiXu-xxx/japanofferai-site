// Separate from the legacy GBP career report billing catalog.
// This plan must never be routed to the old Premium credit webhook.
export const PRO_MAX = Object.freeze({
  key: "pro_max",
  name: "VION PRO MAX",
  currency: "usd",
  unitAmount: 2990,
  interval: "month",
  priceEnvVar: "STRIPE_PRICE_PRO_MAX",
});
