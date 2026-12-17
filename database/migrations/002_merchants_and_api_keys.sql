-- Merchant identity and hashed API credentials.
CREATE TABLE IF NOT EXISTS merchants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  display_name VARCHAR(120) NOT NULL,
  stellar_address VARCHAR(56) NOT NULL
    CHECK (stellar_address ~ '^G[A-Z2-7]{55}$'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS merchant_api_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id UUID NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
  key_hash CHAR(64) NOT NULL UNIQUE
    CHECK (key_hash ~ '^[0-9a-f]{64}$'),
  key_prefix VARCHAR(20) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at TIMESTAMPTZ
);

ALTER TABLE payment_links
  ADD COLUMN IF NOT EXISTS merchant_id UUID REFERENCES merchants(id);

CREATE INDEX IF NOT EXISTS payment_links_merchant_id_created_at_idx
  ON payment_links (merchant_id, created_at DESC);

CREATE INDEX IF NOT EXISTS merchant_api_keys_active_merchant_idx
  ON merchant_api_keys (merchant_id)
  WHERE revoked_at IS NULL;
