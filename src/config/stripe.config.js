// src/config/stripe.config.js
const Stripe = require("stripe");
const stripeSecretKey = process.env.STRIPE_SECRET_KEY;

if (!stripeSecretKey) {
  console.warn(
    "⚠️ STRIPE_SECRET_KEY is not set. Stripe payment routes will be unavailable.",
  );
}

const stripe = stripeSecretKey
  ? new Stripe(stripeSecretKey, {
      apiVersion: "2023-08-16",
      maxNetworkRetries: 3,
    })
  : null;

module.exports = stripe;
