# Payment API contract

This document describes the implemented first release of direct Stellar payment links. Soroban escrow remains a separate on-chain product and is not represented by a normal payment-link status.

## Endpoints

- POST /api/v1/payment-links — authenticated merchant creates a link.
- GET /api/v1/payment-links — authenticated merchant lists only their own links.
- GET /api/v1/payment-links/:id — customer retrieves public checkout details (rate limited).
- POST /api/v1/payment-links/:id/verify — customer submits a transaction hash for independent backend verification (rate limited).

Merchant endpoints require Authorization: Bearer sc_live_.... The server resolves merchant identity and destination Stellar address from the hashed API key record. The client cannot supply a merchant ID or destination address.

## Public endpoint rate limits

- GET /payment-links/:id: 60 requests per client IP per fixed one-minute window.
- POST /payment-links/:id/verify: 10 requests per client IP per fixed one-minute window.

Limits use atomic upserts in Neon, so multiple backend instances share the same counters. The client IP is hashed before it is stored. If the rate-limit store is unavailable, requests fail closed with HTTP 503. Apply database/migrations/003_public_api_rate_limits.sql before deploying this code. Retain rate-limit rows for no longer than operationally necessary; periodic cleanup of windows older than 24 hours is recommended.

## Create request

- amount: positive decimal string, up to seven fractional digits.
- assetCode: Stellar asset code.
- assetIssuer: required for issued assets and omitted for native XLM.
- description: optional, up to 500 characters.
- expiresAt: optional ISO-8601 timestamp, no more than 30 days ahead.

The server generates the public identifier and stores the merchant identity and destination.

## Verification

The transaction hash is a verification request, not proof of payment. The backend queries the Horizon endpoint configured for the link's stored network and requires a successful transaction with a payment operation matching the exact destination, asset code, issuer, and amount. A conditional status update and unique transaction-hash index protect against duplicate claims and concurrent requests.

## Remaining production hardening

- Add database-backed integration tests for ownership isolation, transaction replay, and expiry/verification races.
- Add explicit network-passphrase verification and a documented supported-asset policy.
- Add a merchant key rotation/revocation endpoint and audit trail.
- Add idempotency keys and merchant webhooks.
- Obtain independent security review before handling production funds.

A Horizon timeout is treated as retryable service unavailability, not as a failed payment. The backend does not sign transactions or hold wallet secrets.
