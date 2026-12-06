# Stellar Commerce Backend

NestJS API and service layer for Stellar Commerce Infrastructure.

## Current foundation
- NestJS 12 / TypeScript application.
- Global API prefix: `/api/v1`.
- Health endpoint: `GET /api/v1/health`.
- Helmet security headers, strict DTO validation defaults and configurable CORS.
- Render-compatible Dockerfile and environment template.

## Local development
```bash
npm install
cp .env.example .env
npm run start:dev
```

## Render deployment
Create a Web Service from this repository. Use Docker deployment with the included Dockerfile, or Node runtime with build command `npm install && npm run build` and start command `npm run start:prod`. Configure `FRONTEND_ORIGIN`, Stellar Testnet RPC/Horizon URLs and database credentials in the dashboard.

## Security and scope
This is an initial API foundation. It does not yet create or verify payments, sign transactions, connect to a database, or implement authentication. Those features must be added with tests before production use. The backend must independently verify Stellar transaction outcomes; a client-submitted hash is not proof of payment. Never store wallet secrets.
