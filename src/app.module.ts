import { Module } from "@nestjs/common";
import { DatabaseModule } from "./database/database.module";
import { HealthController } from "./health/health.controller";
import { PaymentLinksController } from "./payment-links/payment-links.controller";

@Module({
  imports: [DatabaseModule],
  controllers: [HealthController, PaymentLinksController],
  providers: [],
})
export class AppModule {}
