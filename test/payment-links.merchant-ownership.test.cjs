const test = require("node:test");
const assert = require("node:assert/strict");
const { PaymentLinksController } = require("../dist/payment-links/payment-links.controller.js");

function paymentLinkRow(overrides = {}) {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    status: "PENDING",
    amount: "12.5",
    asset_code: "XLM",
    asset_issuer: null,
    merchant_address: "G".padEnd(56, "A"),
    description: "Test payment",
    network: "testnet",
    expires_at: null,
    transaction_hash: null,
    verified_at: null,
    created_at: new Date("2026-01-01T00:00:00Z"),
    updated_at: new Date("2026-01-01T00:00:00Z"),
    ...overrides,
  };
}

function makeRequest(id, stellarAddress) {
  return { merchant: { id, stellarAddress } };
}

test("creates a payment link for the authenticated merchant and uses its registered destination", async () => {
  const merchantId = "22222222-2222-4222-8222-222222222222";
  const merchantAddress = "G".padEnd(56, "B");
  let queryValues;
  const database = {
    sqlClient: async (strings, ...values) => {
      if (strings.join("").includes("INSERT INTO payment_links")) {
        queryValues = values;
        return [paymentLinkRow({ merchant_address: merchantAddress })];
      }
      throw new Error("Unexpected SQL query");
    },
  };
  const controller = new PaymentLinksController(database);
  const result = await controller.create(
    { amount: "12.5000", assetCode: "XLM", description: "Test payment" },
    makeRequest(merchantId, merchantAddress),
  );

  assert.equal(result.paymentLink.merchantAddress, merchantAddress);
  assert.equal(queryValues[0], merchantId);
  assert.equal(queryValues[4], merchantAddress);
  assert.equal(queryValues[1], "12.5");
});

test("lists only payment links belonging to the authenticated merchant", async () => {
  const merchantId = "33333333-3333-4333-8333-333333333333";
  const merchantAddress = "G".padEnd(56, "C");
  const calls = [];
  const database = {
    sqlClient: async (strings, ...values) => {
      calls.push({ sql: strings.join(" "), values });
      if (strings.join("").includes("SELECT * FROM payment_links")) {
        return [paymentLinkRow({ merchant_address: merchantAddress })];
      }
      return [];
    },
  };
  const controller = new PaymentLinksController(database);
  const result = await controller.list(makeRequest(merchantId, merchantAddress));

  const select = calls.find((call) => call.sql.includes("SELECT * FROM payment_links"));
  assert.deepEqual(select.values, [merchantId]);
  assert.equal(result.paymentLinks.length, 1);
  assert.equal(result.paymentLinks[0].merchantAddress, merchantAddress);
});

test("rejects a zero-value payment link before writing to the database", async () => {
  let writes = 0;
  const database = {
    sqlClient: async (strings) => {
      if (strings.join("").includes("INSERT INTO payment_links")) writes += 1;
      return [];
    },
  };
  const controller = new PaymentLinksController(database);

  await assert.rejects(
    () => controller.create(
      { amount: "0.000", assetCode: "XLM" },
      makeRequest("44444444-4444-4444-8444-444444444444", "G".padEnd(56, "D")),
    ),
    /amount must be greater than zero/,
  );
  assert.equal(writes, 0);
});
