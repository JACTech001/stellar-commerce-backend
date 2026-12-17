import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ServiceUnavailableException,
  TooManyRequestsException,
} from "@nestjs/common";
import { createHash } from "node:crypto";
import type { Request } from "express";
import { DatabaseService } from "../database/database.service";

@Injectable()
export class PublicPaymentRateLimitGuard implements CanActivate {
  constructor(private readonly database: DatabaseService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const route = request.method === "POST" ? "verify" : "lookup";
    const limit = route === "verify" ? 10 : 60;
    const clientIp = request.ip || request.socket.remoteAddress || "unknown";
    const bucketKey = createHash("sha256")
      .update(`public-payment:${route}:${clientIp}`)
      .digest("hex");

    try {
      const rows = await this.database.sqlClient`
        INSERT INTO api_rate_limits (bucket_key, window_started_at, request_count)
        VALUES (${bucketKey}, date_trunc('minute', NOW()), 1)
        ON CONFLICT (bucket_key, window_started_at)
        DO UPDATE SET request_count = api_rate_limits.request_count + 1
        WHERE api_rate_limits.request_count < ${limit}
        RETURNING request_count
      `;
      if (!rows.length) {
        throw new TooManyRequestsException("Too many requests; retry in the next minute");
      }
      return true;
    } catch (error) {
      if (error instanceof TooManyRequestsException) throw error;
      throw new ServiceUnavailableException("Request protection is temporarily unavailable");
    }
  }
}
