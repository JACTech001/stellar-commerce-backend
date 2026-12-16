import { Module } from "@nestjs/common";
import { DatabaseModule } from "./database/database.module";
import { HealthController } from "./health/health.controller";
import { PaymentLinksController } from "./payment-links/payment-links.controller";
import { MerchantApiKeyGuard } from "./auth/merchant-api-key.guard";

@Module({
  imports: [DatabaseModule],
  controllers: [HealthController, PaymentLinksController],
  providers: [MerchantApiKeyGuard],
})
export class AppModule {}
