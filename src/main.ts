import "reflect-metadata";
import { ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import helmet from "helmet";
import { AppModule } from "./app.module";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix("api/v1");
  // Render terminates TLS at its proxy; trust the single platform proxy for client IP rate limits.
  app.getHttpAdapter().getInstance().set("trust proxy", 1);
  app.use(helmet());
  app.enableCors({
    origin: process.env.FRONTEND_ORIGIN?.split(",").map((value) => value.trim()) ?? [],
    credentials: true,
  });
  app.useGlobalPipes(new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }));

  const port = Number(process.env.PORT ?? 4000);
  await app.listen(port, "0.0.0.0");
}
void bootstrap();
