import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { createHash } from "node:crypto";
import type { Request } from "express";
import { DatabaseService } from "../database/database.service";

export type MerchantIdentity = {
  id: string;
  stellarAddress: string;
};

export type MerchantRequest = Request & {
  merchant: MerchantIdentity;
};

type MerchantRow = {
  merchant_id: string;
  stellar_address: string;
};

@Injectable()
export class MerchantApiKeyGuard implements CanActivate {
  constructor(private readonly database: DatabaseService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<MerchantRequest>();
    const authorization = request.headers.authorization;
    const match = authorization?.match(/^Bearer (sc_live_[A-Za-z0-9_-]{43})$/);
    if (!match) throw new UnauthorizedException("A valid merchant API key is required");

    const keyHash = createHash("sha256").update(match[1]).digest("hex");
    const rows = await this.database.sqlClient`
      SELECT m.id AS merchant_id, m.stellar_address
      FROM merchant_api_keys k
      INNER JOIN merchants m ON m.id = k.merchant_id
      WHERE k.key_hash = ${keyHash}
        AND k.revoked_at IS NULL
      LIMIT 1
    ` as unknown as MerchantRow[];

    if (!rows.length) throw new UnauthorizedException("A valid merchant API key is required");
    request.merchant = {
      id: rows[0].merchant_id,
      stellarAddress: rows[0].stellar_address,
    };
    return true;
  }
}
