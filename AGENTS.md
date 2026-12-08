# AGENTS.md

## Proyecto
Testimonial CMS: plataforma SaaS multi-tenant (monorepo npm workspaces: `apps/api` NestJS 11 + Prisma 6.5 / PostgreSQL 18 + Redis 7, `apps/web` Next.js 15 + React 18). Detalle del producto: `docs/prd.md`.

## Comandos
```bash
npm ci                                            # instalar dependencias (Node 24.21.0, npm 11.19.0)
npm run db:generate --workspace @testimonial-cms/api
npm run dev                                       # web :3000 y API :4000/api/v1
npm run typecheck                                 # verificación de tipos en ambos workspaces
npm run lint                                      # ESLint en ambos workspaces
npm test                                          # Jest (API) + Vitest (web)
NEXT_PUBLIC_API_URL=/api/v1 API_BACKEND_ORIGIN=http://127.0.0.1:4100 npm run build
```
Corré `npm run typecheck`, `npm run lint` y los tests afectados antes de dar una tarea por terminada. Para integración y E2E ver `docs/testing.md`.

## Arquitectura
- **Backend (`apps/api/src/modules/`)**: monolito modular N-Tier en 4 capas:
  1. Transporte: `controllers/` y `guards/` — HTTP, autenticación y autorización.
  2. Validación: `dto/` — esquemas Zod (`nestjs-zod`).
  3. Negocio: `services/` — reglas de dominio y casos de uso; errores internos tipados (sin excepciones HTTP; las traduce `ApiExceptionFilter` a Problem Details RFC 9457).
  4. Persistencia: `repositories/` — único lugar que usa `PrismaService`.
  - Los módulos importan de otros módulos solo mediante `index.ts` público.
- **Frontend (`apps/web/src/`)**:
  - `app/` compone rutas; `features/` contiene pantallas, lógica y adaptadores HTTP validados con Zod.
  - Prohibido llamar `fetch` directamente desde páginas o pantallas; `middleware.ts` reescribe `/api/v1` hacia `API_BACKEND_ORIGIN`.
- Detalle completo y diagramas C4: `docs/sad.md`.

## Dónde está cada cosa
- Requisitos y alcance: `docs/prd.md`
- Roles y matriz de permisos: `docs/roles.md`
- Reglas de negocio: `docs/business_rules.md`
- Arquitectura y conceptos transversales: `docs/sad.md`
- Esquema canónico de BD: `apps/api/prisma/schema.prisma`
- Diccionario de datos y DW: `docs/data_model.md`
- Decisiones de arquitectura: `docs/adr/`
- Estrategia de testing: `docs/testing.md`
- Skills técnicas del repositorio: `.agents/skills/` (leer la skill relevante antes de trabajar en su dominio)

## Reglas inviolables
- **Multi-tenant**: toda query o escritura sobre recursos de un tenant filtra por `tenant_id` (no hay RLS en PostgreSQL).
- **Testimonios**: contenido ≥ 10 caracteres, rating entero 1–5, ciclo `draft → pending → approved → published | rejected` sin saltear estados.
- **Outbox transaccional**: el cambio de dominio y el registro en `outbox_events` / entregas comparten la misma transacción PostgreSQL.
- **Credenciales y secretos**: API keys `ak_` solo en hash HMAC-SHA-256 con pepper; secretos de webhooks cifrados; nunca persistir secretos, tokens, contraseñas ni PII en código, tests o documentación.
- **Módulos opt-in**: `BILLING_MODE=disabled` y `BI_STATISTICS_ENABLED=false` por defecto; no acoplar su caída al flujo principal del CMS.

## Convenciones
- TypeScript estricto, sin `any` injustificados; entradas validadas con Zod.
- Commits con Conventional Commits: `type(scope)` en inglés, descripción en español rioplatense con voseo formal (`agregá`, `corregí`, `actualizá`). No usar infinitivo, tuteo ni ustedeo.
- Toda lógica nueva o corrección de regresión incluye tests proporcionales al riesgo (sin skips/todo ni mocks ocultos).

## Límites
No hagas sin confirmación explícita de una persona:
- Modificar `apps/api/prisma/schema.prisma` ni ejecutar `prisma migrate deploy` o `prisma db push`
- Alterar `docker-compose.yml`, `infra/`, `package.json` raíz o `.husky/`
- Tocar archivos `.env` reales o workflows de CI/CD en `.github/workflows/`
- Agregar dependencias nuevas ni editar o borrar `package-lock.json` a mano
- Borrar datos persistentes o activar despliegues / proveedores externos

## Si algo no está claro
Si el pedido, el plan o las reglas se contradicen, o falta información, detenete y preguntá antes de escribir código. No supongas.

## Trabajo con planes
Si existe un plan activo en `docs/plans/`, leé el contexto listado, ejecutá **únicamente** la fase indicada como `En curso`, proponé el commit siguiendo el estándar y detenete para revisión humana. Nunca agrupes múltiples fases en una sola ejecución.
