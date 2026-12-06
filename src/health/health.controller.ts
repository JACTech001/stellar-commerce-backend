import { Controller, Get } from "@nestjs/common";

@Controller("health")
export class HealthController {
  @Get()
  getHealth() {
    return {
      status: "ok",
      service: "stellar-commerce-backend",
      network: process.env.STELLAR_NETWORK ?? "testnet",
      timestamp: new Date().toISOString(),
    };
  }
}
