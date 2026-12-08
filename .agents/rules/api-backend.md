---
trigger: glob
globs: "apps/api/src/**/*.ts, apps/api/test/**/*.ts"
description: "Fronteras N-Tier de NestJS, aislamiento multi-tenant, errores RFC 9457, outbox y módulos opt-in."
---

# Reglas de Backend (`apps/api`)

- Respetá las 4 capas dentro de `apps/api/src/modules/`: `controllers`/`guards` → `dto` (`nestjs-zod`) → `services`/`use-cases` → `repositories` (único lugar con `PrismaService`, salvo readiness en `health`).
- Importá entre módulos exclusivamente a través de su `index.ts` público; evitá dependencias circulares.
- Filtrá toda lectura y escritura de recursos de tenant por `tenant_id` resuelto desde credenciales verificadas (JWT o API key) o slug público confiable; nunca desde el body o query.
- Lanzá errores de aplicación tipados (`apps/api/src/common/errors/`) en servicios y repositorios; no lances excepciones HTTP directamente (`ApiExceptionFilter` traduce a RFC 9457 Problem Details).
- Mantené dominio + `outbox_events` + entregas lógicas en la misma transacción PostgreSQL (`RN-WEB-01`).
- Verificá roles y reglas de propiedad según `docs/roles.md` y reglas de dominio según `docs/business_rules.md`.
- Conservá el aislamiento de módulos opt-in (`BILLING_MODE=disabled`, `BI_ENABLED`/`BI_STATISTICS_ENABLED=false` por defecto) y nunca acoples su fallo al flujo principal ni al readiness del CMS.
