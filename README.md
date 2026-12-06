# Stellar Commerce Backend

NestJS API and service layer for Stellar Commerce Infrastructure.

## Current foundation

- NestJS 12 / TypeScript application.
- Global API prefix: `/api/v1`.
- Process health endpoint: `GET /api/v1/health`.
- Neon PostgreSQL connectivity check: `GET /api/v1/health/ready`.
- Initial payment-link persistence schema in `database/migrations`.
- Helmet security headers, strict DTO validation defaults and configurable CORS.
- Render-compatible Docker deployment.

## Local development

```bash
npm install
cp .env.example .env
# Set DATABASE_URL to a Neon connection string for the restricted application role.
npm run start:dev
```

## Database

See [docs/database.md](docs/database.md) for the Neon connection model, initial schema and payment-verification boundary. Apply the initial SQL migration to the existing Neon `neondb` database before relying on payment-link persistence.

## Render deployment

Create a Web Service from this repository using the included Dockerfile. Configure `FRONTEND_ORIGIN`, Stellar Testnet RPC/Horizon URLs and the restricted Neon application-role `DATABASE_URL` in the Render dashboard. Never commit secrets or use the database owner role for application runtime access.

## Security and scope

This foundation establishes database connectivity and the initial payment-link table only. It does not yet expose payment-link CRUD, verify Stellar transactions, sign transactions, or implement merchant authentication. The backend must independently verify Stellar transaction outcomes; a client-submitted hash is not proof of payment. Never store wallet secrets.
