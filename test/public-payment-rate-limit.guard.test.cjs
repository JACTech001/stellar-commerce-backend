const test = require("node:test");
const assert = require("node:assert/strict");
const { TooManyRequestsException, ServiceUnavailableException } = require("@nestjs/common");
const { PublicPaymentRateLimitGuard } = require("../dist/auth/public-payment-rate-limit.guard.js");

function makeContext(method = "GET", ip = "203.0.113.10") {
  const request = { method, ip, socket: { remoteAddress: "127.0.0.1" } };
  return {
    request,
    context: { switchToHttp: () => ({ getRequest: () => request }) },
  };
}

test("allows a public lookup within the shared database-backed limit", async () => {
  let values;
  const database = {
    sqlClient: async (_strings, ...args) => {
      values = args;
      return [{ request_count: 1 }];
    },
  };
  const guard = new PublicPaymentRateLimitGuard(database);
  const { context } = makeContext("GET");
  assert.equal(await guard.canActivate(context), true);
  assert.equal(values[1], 60);
  assert.match(values[0], /^[0-9a-f]{64}$/);
  assert.notEqual(values[0], "203.0.113.10");
});

test("uses a stricter limit for payment verification", async () => {
  let values;
  const database = {
    sqlClient: async (_strings, ...args) => {
      values = args;
      return [{ request_count: 1 }];
    },
  };
  const guard = new PublicPaymentRateLimitGuard(database);
  const { context } = makeContext("POST");
  assert.equal(await guard.canActivate(context), true);
  assert.equal(values[1], 10);
});

test("rejects requests after the configured limit is reached", async () => {
  const database = { sqlClient: async () => [] };
  const guard = new PublicPaymentRateLimitGuard(database);
  const { context } = makeContext("POST");
  await assert.rejects(() => guard.canActivate(context), TooManyRequestsException);
});

test("fails closed when the shared rate-limit store is unavailable", async () => {
  const database = { sqlClient: async () => { throw new Error("database unavailable"); } };
  const guard = new PublicPaymentRateLimitGuard(database);
  const { context } = makeContext("GET");
  await assert.rejects(() => guard.canActivate(context), ServiceUnavailableException);
});
