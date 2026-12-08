# Estrategia de testing

Las pruebas priorizan comportamiento y riesgo del contrato (autorización, aislamiento multi-tenant, atomicidad e invariantes de [docs/business_rules.md](business_rules.md)). La cobertura complementa la evidencia pero no reemplaza assertions significativas.

## 1. Herramientas y niveles

| Nivel | Herramientas | Ubicación | Qué valida |
|---|---|---|---|
| **API (Unit / Integration)** | Jest 30, SWC, Nest Testing, Supertest | `apps/api/test/*.spec.ts` y `*.integration.spec.ts` | Reglas de dominio, DTOs, guards, repositorios, transacciones PostgreSQL, Redis, Outbox, BI y Billing |
| **Web (Unit / UI)** | Vitest 5, jsdom, Testing Library, user-event | `apps/web/src/**/*.test.{ts,tsx}` | Pantallas, formularios, accesibilidad básica, adaptadores HTTP Zod y middleware (con HTTP simulado) |
| **E2E (Navegador real)** | Playwright 1.64 (Chromium escritorio/móvil) + Docker | `apps/web/e2e/` y `scripts/e2e/run.mjs` | Recorridos críticos extremo a extremo con API NestJS real, Next standalone, HTTPS same-origin, PG 18 y Redis 7 en `tmpfs` |
| **Scripts y controles** | Node test runner (`node --test`) | `scripts/testing/`, `scripts/demo/`, `scripts/release/`, `scripts/e2e/` | Integridad del gate JSON, controles negativos de foco/privacidad, permisos SQL y smoke de imágenes |

## 2. Principios y límites de mocks

- **TDD por riesgo**: para lógica nueva o regresiones reproducibles, escribir primero el test que falla por el defecto real (**Red**), implementar el mínimo (**Green**) y refactorizar sin debilitar assertions.
- **Honestidad sobre dependencias**:
  - Los tests web (`apps/web/src/tests/integration/` y `features/**/*.test.tsx`) simulan HTTP/DOM y **no** acreditan integración real con API, sesión persistente ni PostgreSQL.
  - Si en local faltan servicios (PostgreSQL/Redis/DW), Jest puede omitir suites de integración: reportar siempre qué se omitió y tratar el resultado como **evidencia parcial**.
- **Sin atajos**: prohibido `.only`, `fit`, `fdescribe`, `skip`, `todo` o `retries` para enmascarar flakiness.

## 3. Comandos locales

Tras `npm ci`, generar el cliente Prisma antes de correr tests de API (`npm run db:generate --workspace @testimonial-cms/api`).

```bash
# Suites completas
npm test
npm test --workspace @testimonial-cms/api
npm test --workspace @testimonial-cms/web

# Prueba puntual (ejemplo API y Web)
npm test --workspace @testimonial-cms/api -- --runTestsByPath test/testimonial-content-validation.spec.ts
npm test --workspace @testimonial-cms/web -- src/features/auth/components/login-form.test.tsx

# Cobertura (HTML, LCOV y coverage-summary.json; API recicla worker a 128 MiB)
npm run test:cov --workspace @testimonial-cms/api
npm run test:cov --workspace @testimonial-cms/web

# Controles de scripts y gates
node --test scripts/testing/*.test.mjs
node --test scripts/test-next-eslint-glob.mjs
node --test --test-isolation=none scripts/release/*.test.mjs
```

### Integración con servicios descartables

Las suites de integración de la API requieren bases y Redis **exclusivamente descartables** (nunca apuntar a datos persistentes). En CI son obligatorias:
`TEST_DATABASE_URL`, `TEST_LOGO_DATABASE_URL`, `TEST_REDIS_URL`, `TEST_BI_SOURCE_DATABASE_URL`, `TEST_BI_WAREHOUSE_DATABASE_URL`, `TEST_BI_BENCHMARK_SCHEMA_FILE`, `TEST_BI_REDIS_URL`.

## 4. Pruebas E2E con Playwright

El harness ([scripts/e2e/run.mjs](../scripts/e2e/run.mjs)) levanta contenedores efímeros de PostgreSQL 18 y Redis 7 en `tmpfs`, construye la API real y Next standalone tras un terminador TLS local, y limpia sus recursos por etiqueta al finalizar.

**Requisitos previos**: Docker activo, Chromium instalado y **checkout libre de archivos `.env*` reales** (el harness rechaza su presencia).

```bash
# Instalar Chromium de la versión fijada en package-lock.json
npx --no-install playwright install chromium --only-shell

# Listar recorridos y ejecutar controles negativos sin servicios
npm run test:e2e:list --workspace @testimonial-cms/web
node --test --test-isolation=none scripts/e2e/managed.test.mjs scripts/e2e/evidence.test.mjs scripts/e2e/privacy.test.mjs

# Ejecutar los 6 E2E (requiere ACK explícito para aplicar migraciones en la DB descartable)
E2E_ALLOW_DISPOSABLE_MIGRATIONS=1 npm run test:e2e --workspace @testimonial-cms/web
```

### Recorridos obligatorios en CI

| ID | Cobertura |
|---|---|
| `E2E-SESSION` | Login por UI, cookies `Secure/HttpOnly/Strict`, recarga, rotación reactiva de refresh token y revocación en logout |
| `E2E-PUBLISH` | Captura anónima (`pending`), aprobación en UI, publicación y visibilidad inmediata en muro público |
| `E2E-TENANT-CSRF` | Aislamiento entre tenants (`404` ante acceso cruzado/header forjado) y rechazo `403` sin CSRF u `Origin` ajeno |
| `E2E-RBAC` | `Editor` puede crear testimonios pero no accede a gestión de usuarios ni configuración (`403`) |
| `E2E-MOBILE-MENU` | Viewport `320×700`: apertura/cierre de menú por teclado, devolución de foco y sin desbordamiento |
| `E2E-MOBILE-CAPTURE` | Formulario público móvil por teclado con persistencia verificada tras recarga |

## 5. Gates y cobertura en CI

El workflow [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) ejecuta en cada PR y push a `main`:
1. `typecheck`, `lint`, tests de scripts, build de API y Web, y smoke tests.
2. Suites completas de API y Web con `test:cov` y validación estricta mediante `scripts/testing/check-results.mjs`: rechaza cualquier fallo, `skip`, `todo`, selección parcial o reporte incompleto.
3. Los 6 recorridos E2E con `retries: 0` y `forbidOnly: true`, conservando únicamente JSONs saneados (`results.json`, `environment.json`) sin screenshots, traces ni secretos (retención 14 días).
4. Escaneo de secretos (`secret-scan`) y revisión de dependencias (`dependency-review` en PR).

No existe un umbral porcentual global obligatorio de cobertura; la aceptación se basa en riesgos cubiertos y CI completo en verde para el SHA final.
