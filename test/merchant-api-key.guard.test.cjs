const test = require("node:test");
const assert = require("node:assert/strict");
const { createHash, randomBytes } = require("node:crypto");
const { UnauthorizedException } = require("@nestjs/common");
const { MerchantApiKeyGuard } = require("../dist/auth/merchant-api-key.guard.js");

function makeContext(authorization) {
  const request = { headers: authorization ? { authorization } : {} };
  return { request, context: { switchToHttp: () => ({ getRequest: () => request }) } };
}

test("rejects requests without a bearer API key", async () => {
  const guard = new MerchantApiKeyGuard({});
  const { context } = makeContext();
  await assert.rejects(() => guard.canActivate(context), UnauthorizedException);
});

test("rejects malformed API keys before querying the database", async () => {
  let queried = false;
  const database = { sqlClient: async () => { queried = true; return []; } };
  const guard = new MerchantApiKeyGuard(database);
  const { context } = makeContext("Bearer not-a-merchant-key");
  await assert.rejects(() => guard.canActivate(context), UnauthorizedException);
  assert.equal(queried, false);
});

test("authenticates a key by SHA-256 hash and attaches merchant identity", async () => {
  const apiKey = "sc_live_" + randomBytes(32).toString("base64url");
  const expectedHash = createHash("sha256").update(apiKey).digest("hex");
  let receivedValues;
  const database = {
    sqlClient: async (_strings, ...values) => {
      receivedValues = values;
      return [{ merchant_id: "merchant-123", stellar_address: "G".padEnd(56, "A") }];
    },
  };
  const guard = new MerchantApiKeyGuard(database);
  const { context, request } = makeContext("Bearer " + apiKey);
  assert.equal(await guard.canActivate(context), true);
  assert.deepEqual(receivedValues, [expectedHash]);
  assert.deepEqual(request.merchant, { id: "merchant-123", stellarAddress: "G".padEnd(56, "A") });
});

test("rejects unknown or revoked keys", async () => {
  const apiKey = "sc_live_" + randomBytes(32).toString("base64url");
  const database = { sqlClient: async () => [] };
  const guard = new MerchantApiKeyGuard(database);
  const { context } = makeContext("Bearer " + apiKey);
  await assert.rejects(() => guard.canActivate(context), UnauthorizedException);
});
