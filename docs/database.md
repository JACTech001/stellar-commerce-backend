# Database foundation

Stellar Commerce uses the existing Neon PostgreSQL project. The NestJS service connects with `DATABASE_URL`, configured only in the hosting environment. Use the restricted `stellar_commerce_app` role for application runtime access; never use or commit an owner connection string.

## Connectivity

- `GET /api/v1/health` reports whether the HTTP process is responding.
- `GET /api/v1/health/ready` runs a lightweight `SELECT 1` against Neon and returns HTTP 503 if the database is not configured or unavailable.
- Neither endpoint exposes connection details or database errors.

## Initial schema

Apply `database/migrations/001_initial_payment_links.sql` to the project's `neondb` database. It creates the `payment_links` table with exact decimal storage, asset identity, merchant destination, lifecycle status, expiry, and a unique transaction-hash claim.

The migration is additive and uses `IF NOT EXISTS` for the table and indexes. It does not delete or rewrite existing data.

## Payment verification boundary

A payment link record is application state, not proof of settlement. A future verification service must independently query the configured Stellar network and validate transaction success, destination, asset, exact amount, network, expiry, and duplicate transaction use before setting a link to `PAID`. The unique transaction-hash index is a database-level duplicate-claim guard.

Amounts must remain decimal strings at API boundaries. Do not convert payment amounts to JavaScript floating-point numbers. Do not store wallet private keys or recovery phrases.

## Local setup

1. Copy `.env.example` to `.env`.
2. Set `DATABASE_URL` to a Neon connection string for the restricted application role.
3. Install dependencies and run the API.
4. Check `/api/v1/health/ready` to confirm database connectivity.

This foundation does not yet expose payment-link CRUD or transaction-verification endpoints.
