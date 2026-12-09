<div align="center">

# Testimonial CMS

Plataforma SaaS multi-tenant para que empresas recopilen, moderen, analicen y distribuyan testimonios de clientes desde un panel de control y una API pública versionada.

[![CI](https://github.com/No-Country-simulation/verita-cms/actions/workflows/ci.yml/badge.svg)](https://github.com/No-Country-simulation/verita-cms/actions/workflows/ci.yml)

</div>

## Funcionalidades
- Gestión multi-tenant de testimonios con ciclo de moderación (`draft → pending → approved → published | rejected`), categorías, etiquetas y ranking por scoring.
- Captura pública por tenant (`/p/[slug]`), galería pública (`/t/[slug]`), API REST pública con API keys (`ak_`) y tracking de vistas/clicks.
- Webhooks confiables con Transactional Outbox en PostgreSQL, reintentos con backoff, firma HMAC-SHA-256 y protección SSRF.
- Módulo de Business Intelligence con data warehouse PostgreSQL separado, ETL horario y analítica estadística opcional.
- Módulo de facturación SaaS preparado para Stripe (USD) y Mercado Pago (ARS), deshabilitado por defecto hasta activar credenciales externas.

## Stack

| Capa | Tecnología |
| --- | --- |
| **Backend** | Node.js 24.21 LTS + NestJS 11 + Prisma 6.5 |
| **Frontend** | Next.js 15 (App Router) + React 18 + Tailwind CSS 4.3 |
| **Base de datos** | PostgreSQL 18 + Redis 7 |

## Requisitos
- Node.js `24.21.0` y npm `11.19.0`
- Docker Compose

## Inicio rápido

```bash
git clone https://github.com/No-Country-simulation/verita-cms.git
cd verita-cms
cp .env.example .env
docker compose up -d
```

La aplicación queda disponible en `http://localhost:3000` (y la API en `http://localhost:4000/api/v1`).

<details>
<summary>Instalación sin Docker para la app (solo PostgreSQL y Redis en contenedores)</summary>

```bash
npm ci
cp .env.example .env
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local

docker compose up -d postgres redis
npm run db:generate --workspace @testimonial-cms/api
npm run db:migrate --workspace @testimonial-cms/api
npm run db:seed --workspace @testimonial-cms/api
npm run dev
```

</details>

> [!IMPORTANT]
> Completá los valores de `.env` (incluido un `JWT_SECRET` de al menos 32 caracteres) antes de levantar el proyecto. Las variables están explicadas en `.env.example`, `apps/api/.env.example` y `apps/web/.env.example`.

## Comandos

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Levanta frontend (`:3000`) y API (`:4000/api/v1`) en desarrollo |
| `npm test` | Corre las suites de tests en API (Jest) y Web (Vitest) |
| `npm run lint` | Revisa reglas de ESLint en ambos workspaces |
| `npm run typecheck` | Verifica tipos de TypeScript en ambos workspaces |
| `NEXT_PUBLIC_API_URL=/api/v1 API_BACKEND_ORIGIN=http://127.0.0.1:4100 npm run build` | Genera el build de producción de API y Web |

## Arquitectura

```mermaid
flowchart LR
  Usuario --> Web["Frontend (Next.js 15)"]
  Web -->|"/api/v1"| API["Backend (NestJS 11)"]
  API --> DB[("PostgreSQL 18")]
  API --> Redis[("Redis 7")]
```

Detalle completo en [docs/sad.md](docs/sad.md).

## Documentación
- [Requisitos del producto](docs/prd.md)
- [Roles y permisos](docs/roles.md)
- [Reglas de negocio](docs/business_rules.md)
- [Modelo de datos](docs/data_model.md)
- [Decisiones técnicas](docs/adr/)
- [Estrategia de testing](docs/testing.md)
- [Roadmap](docs/roadmap.md)
- [Cambios por versión](CHANGELOG.md)

## Estado
En desarrollo, versión `0.1.0`.

## Contribuir
Leé [CONTRIBUTING.md](CONTRIBUTING.md) antes de abrir un pull request.

## Licencia
MIT. Ver [LICENSE](LICENSE).
