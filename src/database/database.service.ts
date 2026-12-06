import { Injectable } from "@nestjs/common";
import { neon } from "@neondatabase/serverless";

@Injectable()
export class DatabaseService {
  private readonly sql: ReturnType<typeof neon> | null;

  constructor() {
    const connectionString = process.env.DATABASE_URL;
    this.sql = connectionString ? neon(connectionString) : null;
  }

  get sqlClient(): ReturnType<typeof neon> {
    if (!this.sql) throw new Error("DATABASE_URL is not configured");
    return this.sql;
  }

  async checkConnection(): Promise<void> {
    if (!this.sql) {
      throw new Error("DATABASE_URL is not configured");
    }

    await this.sql`SELECT 1 AS connected`;
  }
}
