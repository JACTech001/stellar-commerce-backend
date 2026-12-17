# Stellar Commerce Backend

NestJS API for merchant payment links and independent Stellar transaction verification.

## Implemented API

All endpoints use the /api/v1 prefix.

| Endpoint | Access | Purpose |
| --- | --- | --- |
| GET /health | Public | Process health |
| GET /health/ready | Public | Neon database readiness |
| POST /payment-links | Merchant API key | Create a payment link for the authenticated merchant |
| GET /payment-links | Merchant API key | List the authenticated merchant's links |
| GET /payment-links/:id | Public, rate limited | Retrieve customer checkout details |
| POST /payment-links/:id/verify | Public, rate limited | Independently verify a submitted Stellar transaction hash |

Merchant creation and listing derive the destination address and ownership from the API key. Customer checkout lookup and verification remain public by opaque payment-link ID.

## Setup

1. Run npm install.
2. Copy .env.example to .env and configure DATABASE_URL.
3. Apply database/migrations/001_initial_payment_links.sql.
4. Apply database/migrations/002_merchants_and_api_keys.sql.
5. Apply database/migrations/003_public_api_rate_limits.sql.
6. Run npm run start:dev.

## Provision a merchant

After setting DATABASE_URL and applying all migrations, run:

    npm run merchant:create -- "Merchant display name" G...STELLAR_PUBLIC_ADDRESS

The command creates a merchant and a random sc_live_ API key, stores only its SHA-256 hash, and prints the raw key once. Save it in a secret manager; it cannot be retrieved later. Revoke a key by setting revoked_at = NOW() on its merchant_api_keys row.

Send the key as Authorization: Bearer sc_live_... for merchant endpoints. Never expose it in a public browser bundle; the merchant dashboard must call the API through a trusted server-side session or proxy.

## Public endpoint rate limits

Public payment-link lookup is limited to 60 requests per IP per minute. Transaction verification is limited to 10 requests per IP per minute. Counters are stored in Neon and incremented atomically, so limits are shared across backend instances. The API trusts one reverse-proxy hop for client IP resolution; review this setting if the service's proxy topology changes.

Rate-limit storage fails closed: if Neon cannot enforce the limit, the endpoint returns service unavailable rather than bypassing protection. Apply migration 003 before deploying this code. The api_rate_limits table should have old windows periodically purged (for example, retain one day) as part of database maintenance.

## Verification boundary

A submitted transaction hash is not proof of payment. The API independently queries the Horizon endpoint selected by the link's stored Stellar network, checks transaction success, and matches a payment operation against the expected destination, asset, issuer, and exact amount. A unique transaction-hash index and conditional updates prevent one hash from being claimed by multiple links.

## Tests

Run npm run typecheck and npm test. Tests cover merchant API-key validation, merchant payment-link ownership boundaries, and shared public rate-limit behavior.

Before production, add database-backed integration tests for concurrent ownership/verification behavior, expiry races, duplicate transaction claims, and the full Horizon verification matrix.

## Deployment and security

Configure DATABASE_URL, FRONTEND_ORIGIN, STELLAR_NETWORK, and the appropriate Horizon URL in the deployment environment. Do not commit secrets or store wallet seed phrases. This API is experimental and has not undergone an independent security audit.
