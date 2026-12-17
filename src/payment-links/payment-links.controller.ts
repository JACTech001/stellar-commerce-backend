import {
  BadRequestException,
  ConflictException,
  Controller,
  Get,
  GoneException,
  NotFoundException,
  Param,
  Post,
  Body,
  ServiceUnavailableException,
  UnprocessableEntityException,
  Req,
  UseGuards,
} from "@nestjs/common";
import { DatabaseService } from "../database/database.service";
import { CreatePaymentLinkDto } from "./dto/create-payment-link.dto";
import { VerifyPaymentDto } from "./dto/verify-payment.dto";
import { MerchantApiKeyGuard, MerchantRequest } from "../auth/merchant-api-key.guard";
import { PublicPaymentRateLimitGuard } from "../auth/public-payment-rate-limit.guard";

type PaymentLinkRow = {
  id: string;
  status: "PENDING" | "PAID" | "EXPIRED" | "CANCELLED";
  amount: string;
  asset_code: string;
  asset_issuer: string | null;
  merchant_address: string;
  description: string | null;
  network: string;
  expires_at: Date | string | null;
  transaction_hash: string | null;
  verified_at: Date | string | null;
  created_at: Date | string;
  updated_at: Date | string;
};

type HorizonOperation = {
  type?: string;
  to?: string;
  amount?: string;
  asset_type?: string;
  asset_code?: string;
  asset_issuer?: string;
  destination_amount?: string;
  destination_asset_type?: string;
  destination_asset_code?: string;
  destination_asset_issuer?: string;
};

function normalizedAmount(value: string): string {
  const [whole, fraction = ""] = value.split(".");
  return whole.replace(/^0+(?=\d)/, "") + (fraction.replace(/0+$/, "") ? "." + fraction.replace(/0+$/, "") : "");
}

function publicLink(row: PaymentLinkRow) {
  return {
    id: row.id,
    status: row.status,
    amount: row.amount,
    assetCode: row.asset_code,
    assetIssuer: row.asset_issuer,
    merchantAddress: row.merchant_address,
    description: row.description,
    network: row.network,
    expiresAt: row.expires_at,
    transactionHash: row.transaction_hash,
    verifiedAt: row.verified_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

@Controller("payment-links")
export class PaymentLinksController {
  constructor(private readonly database: DatabaseService) {}

  @Get()
  @UseGuards(MerchantApiKeyGuard)
  async list(@Req() request: MerchantRequest) {
    await this.database.sqlClient`
      UPDATE payment_links SET status = 'EXPIRED', updated_at = NOW()
      WHERE merchant_id = ${request.merchant.id}::uuid AND status = 'PENDING'
        AND expires_at IS NOT NULL AND expires_at <= NOW()
    `;
    const rows = await this.database.sqlClient`
      SELECT * FROM payment_links WHERE merchant_id = ${request.merchant.id}::uuid
      ORDER BY created_at DESC LIMIT 100
    ` as unknown as PaymentLinkRow[];
    return { paymentLinks: rows.map(publicLink) };
  }

  @Post()
  @UseGuards(MerchantApiKeyGuard)
  async create(@Body() dto: CreatePaymentLinkDto, @Req() request: MerchantRequest) {
    const amount = normalizedAmount(dto.amount);
    if (amount === "0") throw new BadRequestException("amount must be greater than zero");
    if (dto.assetCode === "XLM" && dto.assetIssuer) {
      throw new BadRequestException("Native XLM must not include an asset issuer");
    }
    if (dto.assetCode !== "XLM" && !dto.assetIssuer) {
      throw new BadRequestException("An issuer is required for issued Stellar assets");
    }
    const network = process.env.STELLAR_NETWORK ?? "testnet";
    if (network !== "testnet" && network !== "public") {
      throw new ServiceUnavailableException("Unsupported server Stellar network configuration");
    }
    if (dto.expiresAt) {
      const expiry = new Date(dto.expiresAt);
      const now = Date.now();
      if (expiry.getTime() <= now || expiry.getTime() > now + 30 * 24 * 60 * 60 * 1000) {
        throw new BadRequestException("expiresAt must be within the next 30 days");
      }
    }

    const rows = await this.database.sqlClient`
      INSERT INTO payment_links (merchant_id, amount, asset_code, asset_issuer, merchant_address, description, network, expires_at)
      VALUES (${request.merchant.id}::uuid, ${amount}, ${dto.assetCode}, ${dto.assetIssuer ?? null}, ${request.merchant.stellarAddress}, ${dto.description ?? null}, ${network}, ${dto.expiresAt ? new Date(dto.expiresAt) : null})
      RETURNING *
    ` as unknown as PaymentLinkRow[];
    return { paymentLink: publicLink(rows[0]) };
  }

  @Get(":id")
  @UseGuards(PublicPaymentRateLimitGuard)
  async get(@Param("id") id: string) {
    if (!/^[0-9a-fA-F-]{36}$/.test(id)) throw new NotFoundException("Payment link not found");
    await this.database.sqlClient`
      UPDATE payment_links SET status = 'EXPIRED', updated_at = NOW()
      WHERE id = ${id}::uuid AND status = 'PENDING' AND expires_at IS NOT NULL AND expires_at <= NOW()
    `;
    const rows = await this.database.sqlClient`SELECT * FROM payment_links WHERE id = ${id}::uuid LIMIT 1` as unknown as PaymentLinkRow[];
    if (!rows.length) throw new NotFoundException("Payment link not found");
    return { paymentLink: publicLink(rows[0]) };
  }

  @Post(":id/verify")
  @UseGuards(PublicPaymentRateLimitGuard)
  async verify(@Param("id") id: string, @Body() dto: VerifyPaymentDto) {
    if (!/^[0-9a-fA-F-]{36}$/.test(id)) throw new NotFoundException("Payment link not found");
    const links = await this.database.sqlClient`SELECT * FROM payment_links WHERE id = ${id}::uuid LIMIT 1` as unknown as PaymentLinkRow[];
    if (!links.length) throw new NotFoundException("Payment link not found");
    const link = links[0];
    if (link.status === "PAID") {
      if (link.transaction_hash?.toLowerCase() === dto.transactionHash.toLowerCase()) return { paymentLink: publicLink(link), alreadyVerified: true };
      throw new ConflictException("This payment link has already been paid");
    }
    if (link.status !== "PENDING") throw new ConflictException("This payment link is not awaiting payment");
    if (link.expires_at && new Date(link.expires_at).getTime() <= Date.now()) {
      await this.database.sqlClient`UPDATE payment_links SET status = 'EXPIRED', updated_at = NOW() WHERE id = ${id}::uuid AND status = 'PENDING'`;
      throw new GoneException("Payment link has expired");
    }

    const horizon = (process.env.HORIZON_URL ?? (link.network === "testnet" ? "https://horizon-testnet.stellar.org" : "https://horizon.stellar.org")).replace(/\/$/, "");
    let transaction: { successful?: boolean };
    let operations: HorizonOperation[];
    try {
      const txResponse = await fetch(`${horizon}/transactions/${dto.transactionHash}`, { signal: AbortSignal.timeout(8000) });
      if (txResponse.status === 404) throw new UnprocessableEntityException("Transaction was not found on the configured Stellar network");
      if (!txResponse.ok) throw new Error("Horizon transaction lookup failed");
      transaction = await txResponse.json() as { successful?: boolean };
      if (!transaction.successful) throw new UnprocessableEntityException("Stellar transaction did not succeed");
      const opResponse = await fetch(`${horizon}/transactions/${dto.transactionHash}/operations?limit=200&order=asc`, { signal: AbortSignal.timeout(8000) });
      if (!opResponse.ok) throw new Error("Horizon operation lookup failed");
      const body = await opResponse.json() as { _embedded?: { records?: HorizonOperation[] } };
      operations = body._embedded?.records ?? [];
    } catch (error) {
      if (error instanceof UnprocessableEntityException) throw error;
      throw new ServiceUnavailableException("Unable to verify with Stellar right now; retry shortly");
    }

    const matches = operations.some((operation) => {
      const isPathPayment = operation.type?.startsWith("path_payment");
      const assetType = isPathPayment ? operation.destination_asset_type : operation.asset_type;
      const assetCode = assetType === "native" ? "XLM" : (isPathPayment ? operation.destination_asset_code : operation.asset_code);
      const assetIssuer = assetType === "native" ? null : (isPathPayment ? operation.destination_asset_issuer : operation.asset_issuer);
      const amount = isPathPayment ? operation.destination_amount : operation.amount;
      return operation.to === link.merchant_address &&
        assetCode === link.asset_code &&
        (assetIssuer ?? null) === (link.asset_issuer ?? null) &&
        typeof amount === "string" &&
        normalizedAmount(amount) === normalizedAmount(link.amount);
    });
    if (!matches) throw new UnprocessableEntityException("Transaction does not contain the exact expected payment to this merchant");

    try {
      const updated = await this.database.sqlClient`
        UPDATE payment_links
        SET status = 'PAID', transaction_hash = ${dto.transactionHash.toLowerCase()}, verified_at = NOW(), updated_at = NOW()
        WHERE id = ${id}::uuid AND status = 'PENDING'
          AND (expires_at IS NULL OR expires_at > NOW()) AND transaction_hash IS NULL
        RETURNING *
      ` as unknown as PaymentLinkRow[];
      if (updated.length) return { paymentLink: publicLink(updated[0]), verified: true };
    } catch {
      throw new ConflictException("This Stellar transaction may already be claimed by another payment link");
    }
    const latest = await this.database.sqlClient`SELECT * FROM payment_links WHERE id = ${id}::uuid LIMIT 1` as unknown as PaymentLinkRow[];
    const latestLink = latest[0];
    if (latestLink?.status === "PAID" && latestLink.transaction_hash?.toLowerCase() === dto.transactionHash.toLowerCase()) {
      return { paymentLink: publicLink(latestLink), alreadyVerified: true };
    }
    throw new ConflictException("Payment link changed while verification was in progress");
  }
}
