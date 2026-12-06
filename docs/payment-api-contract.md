# Payment API contract (initial design)

This document defines the first direct-payment API boundary. It is a design contract, not an implementation claim. Endpoints remain unavailable until the database, validation, Stellar verification, and tests are implemented.

## Scope

The first release supports **direct Stellar payments**. Soroban escrow is a separate feature and must not be represented by a normal payment-link status. The initial network is Stellar Testnet. Asset support is identified by code and issuer; do not assume every payment uses USDC.

## Resource: payment link

Proposed lifecycle:

- `PENDING`: created and awaiting a customer transaction.
- `PAID`: backend independently verified the exact expected payment on the configured network.
- `EXPIRED`: expiry passed without a verified payment.
- `CANCELLED`: merchant cancelled before a payment was verified.

A submitted transaction hash is only a verification request. It is never sufficient evidence to mark a link paid.

### Create

`POST /api/v1/payment-links`

Request fields:

- `amount`: positive decimal string, never a JavaScript floating-point number.
- `assetCode`: Stellar asset code.
- `assetIssuer`: issuer public key; required for issued assets. Native XLM is represented explicitly.
- `merchantAddress`: merchant Stellar public key.
- `description`: optional human-readable payment description.
- `expiresAt`: optional ISO-8601 timestamp; server validates allowed range.

The server generates an opaque, unguessable public identifier. The API must not accept or store private keys, secret seeds, or recovery phrases.

### Retrieve

`GET /api/v1/payment-links/:id`

Returns the public payment-link details and current server-calculated status. It must not expose internal database identifiers, credentials, or sensitive merchant account metadata.

### Verify a submitted transaction

`POST /api/v1/payment-links/:id/verify`

Request:

- `transactionHash`: Stellar transaction hash.

The backend must query the configured Stellar network itself and verify all of the following before transitioning to `PAID`:

1. The transaction exists and has successful final network status.
2. The transaction belongs to the configured network/passphrase.
3. A payment operation transfers the exact expected asset and amount to the expected merchant address.
4. The transaction has not already been claimed by another payment link.
5. The payment link is still eligible for payment under its expiry/cancellation rules.

The verifier must handle transaction lookup failures, pending/unknown results, failed transactions, wrong asset, wrong destination, wrong amount, and duplicate hashes distinctly. Do not treat a Horizon/RPC timeout as a failed payment; return a retryable verification state.

## Persistence and concurrency

Database persistence is required before these endpoints can be considered usable. Minimum records:

- Payment link: public ID, merchant address, asset identity, exact amount string/validated decimal representation, description, status, expiry, timestamps.
- Verification attempt: payment link reference, transaction hash, result category, network, timestamps.
- Unique transaction-hash constraint for successfully claimed payments.

Status transitions must be performed transactionally. Concurrent verification requests for the same transaction or link must not create duplicate successful payments. The database is an application record; Stellar remains the source of truth for on-chain execution.

## Security and operational requirements

- Validate all request bodies with DTOs and reject unknown fields.
- Apply rate limits to public lookup and verification routes before public launch.
- Avoid leaking whether arbitrary payment-link IDs exist where practical.
- Log request correlation IDs and verification outcomes, but never secrets.
- Use idempotency for link creation and verification submission.
- Configure network endpoints and network passphrase on the server; never accept a client-selected network for verification.
- Keep direct payments and escrow APIs, records, and state machines separate.

## Open decisions before implementation

1. Merchant authentication and authorization model.
2. Supported asset allowlist and asset precision policy.
3. Maximum payment-link lifetime and cancellation behavior after a transaction is submitted but before verification completes.
4. Whether merchant notifications/webhooks are in the first release.
5. Database provider and migration tooling.

No production payment guarantee, automatic refund, dispute handling, or escrow protection is implied by this contract.
