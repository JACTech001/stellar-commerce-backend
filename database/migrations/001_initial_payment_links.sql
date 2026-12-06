-- Stellar Commerce initial payment-link persistence schema.
-- Amounts are stored as NUMERIC to avoid floating-point rounding.
CREATE TABLE IF NOT EXISTS payment_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  status VARCHAR(16) NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'PAID', 'EXPIRED', 'CANCELLED')),
  amount NUMERIC(30, 7) NOT NULL CHECK (amount > 0),
  asset_code VARCHAR(12) NOT NULL,
  asset_issuer VARCHAR(56),
  merchant_address VARCHAR(56) NOT NULL,
  description VARCHAR(500),
  network VARCHAR(16) NOT NULL DEFAULT 'testnet'
    CHECK (network IN ('testnet', 'public')),
  expires_at TIMESTAMPTZ,
  transaction_hash VARCHAR(64),
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT payment_links_transaction_hash_format
    CHECK (transaction_hash IS NULL OR transaction_hash ~ '^[0-9a-fA-F]{64}$')
);

CREATE UNIQUE INDEX IF NOT EXISTS payment_links_transaction_hash_unique
  ON payment_links (transaction_hash)
  WHERE transaction_hash IS NOT NULL;

CREATE INDEX IF NOT EXISTS payment_links_status_created_at_idx
  ON payment_links (status, created_at DESC);

CREATE INDEX IF NOT EXISTS payment_links_merchant_created_at_idx
  ON payment_links (merchant_address, created_at DESC);

CREATE INDEX IF NOT EXISTS payment_links_expiry_pending_idx
  ON payment_links (expires_at)
  WHERE status = 'PENDING' AND expires_at IS NOT NULL;
