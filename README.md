# Testimonial CMS

![CI](https://github.com/No-Country-simulation/verita-cms/actions/workflows/ci.yml/badge.svg)

Plataforma SaaS multi-tenant para recopilar, moderar, analizar y distribuir testimonios de clientes desde un único panel de control y una API pública versionada.

## Funcionalidades principales
- Gestión multi-tenant de testimonios con ciclo de moderación (`draft → pending → approved → published | rejected`), categorías, etiquetas y ranking por scoring.
- Captura pública por tenant, API REST pública autenticada con API keys (`ak_`) y tracking de vistas/clicks.
- Webhooks confiables con Transactional Outbox en PostgreSQL, reintentos con backoff, firma HMAC-SHA-256 y protección SSRF.
- Módulo de Business Intelligence con data warehouse PostgreSQL separado, ETL horario y analítica estadística opcional.
- Módulo de facturación SaaS preparado para Stripe (USD) y Mercado Pago (ARS), deshabilitado por defecto hasta activar credenciales externas.

## Stack
Backend: NestJS 11 + Prisma 6.5 · Frontend: Next.js 15 (App Router) + React 18 + Tailwind CSS 4.3 · Datos: PostgreSQL 18 + Redis 7 · Runtime: Node.js 24.21 LTS (`npm@11.19.0`)

## Inicio rápido
Requisitos: Node.js `24.21.0`, npm `11.19.0` y Docker Compose.

```bash
git clone https://github.com/No-Country-simulation/verita-cms.git
cd verita-cms
npm ci

cp .env.example .env
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
```

Definí un `JWT_SECRET` de al menos 32 caracteres en `.env` y `apps/api/.env`, y levantá los servicios locales:

```bash
docker compose up -d postgres redis
npm run db:generate --workspace @testimonial-cms/api
npm run db:migrate --workspace @testimonial-cms/api
npm run db:seed --workspace @testimonial-cms/api
npm run dev
```

- Panel web: `http://localhost:3000` (registro inicial en `/admin/register`)
- API REST: `http://localhost:4000/api/v1` (`GET /health/live` y `GET /health/ready`)

También podés levantar el stack completo en contenedores con `docker compose up -d`.

## Documentación
- [Requisitos del producto (PRD)](docs/prd.md)
- [Roles y permisos](docs/roles.md)
- [Reglas de negocio](docs/business_rules.md)
- [Arquitectura (SAD)](docs/sad.md)
- [Modelo de datos](docs/data_model.md)
- [Decisiones de arquitectura (ADR)](docs/adr/)
- [Estrategia de testing](docs/testing.md)
- [Roadmap](docs/roadmap.md)
- [Cómo contribuir](CONTRIBUTING.md)
- [Historial de cambios](CHANGELOG.md)

## Estado
En desarrollo — versión `0.1.0` (proyecto educativo; despliegue productivo y sandbox externo de pagos pendientes).

## Licencia
MIT — ver [LICENSE](LICENSE)
