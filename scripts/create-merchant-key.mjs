import { randomBytes, createHash } from "node:crypto";
import { neon } from "@neondatabase/serverless";

const [displayName, stellarAddress] = process.argv.slice(2);
if (!displayName || !stellarAddress || !/^G[A-Z2-7]{55}$/.test(stellarAddress)) {
  console.error("Usage: npm run merchant:create -- \"Merchant name\" G...STELLAR_PUBLIC_ADDRESS");
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is required.");
  process.exit(1);
}

const apiKey = `sc_live_${randomBytes(32).toString("base64url")}`;
const keyHash = createHash("sha256").update(apiKey).digest("hex");
const sql = neon(process.env.DATABASE_URL);
const rows = await sql`
  INSERT INTO merchants (display_name, stellar_address)
  VALUES (${displayName}, ${stellarAddress})
  RETURNING id
`;
await sql`
  INSERT INTO merchant_api_keys (merchant_id, key_hash, key_prefix)
  VALUES (${rows[0].id}, ${keyHash}, ${apiKey.slice(0, 16)})
`;
console.log("Merchant created. Copy this API key now; it will not be shown again:");
console.log(apiKey);
