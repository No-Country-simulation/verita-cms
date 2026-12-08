# Arquitectura — Testimonial CMS

Describe el estado técnico actual del sistema. Las decisiones que llevaron a esta arquitectura están en [docs/adr/](adr/).

## 1. Objetivos de calidad

En orden de prioridad:
1. **Seguridad y aislamiento multi-tenant (RNF-01, RNF-02)**: ningún tenant puede leer ni alterar datos de otro; credenciales y secretos nunca en texto plano.
2. **Fiabilidad e integridad (RNF-04)**: cambios de dominio y eventos webhook comparten transacción; fallos de Redis (en lecturas), BI o Billing no degradan el CMS principal.
3. **Mantenibilidad modular**: monolito organizado por módulos de dominio con fronteras controladas por ESLint, evitando sobreingeniería.
4. **Rendimiento en lecturas públicas (RNF-03)**: caché compartida en Redis con TTL de 60 s e invalidación versionada por tenant.

## 2. Restricciones

- **Runtime fijado**: Node.js `24.21.0` LTS, npm `11.19.0` (`engine-strict` y `npm ci` obligatorio en CI).
- **Sin PostgreSQL RLS**: el aislamiento multi-tenant se garantiza en aplicación (`tenant_id` desde credenciales verificadas) y mediante FKs compuestas `(tenant_id, id)` en base de datos.
- **Módulos opt-in**: `BI_ENABLED`, `BI_OPERATIONS_ENABLED`, `BI_STATISTICS_ENABLED` y `BILLING_MODE` inician desactivados por defecto.
- **Sin despliegue productivo verificado**: el sistema corre en Docker Compose local y CI con servicios descartables; los destinos objetivo acordados para demo son Vercel (web), Railway (API, worker BI, Redis) y Supabase (OLTP y DW separados).

## 3. Contexto (C4 nivel 1)

```mermaid
flowchart LR
  Admin["Admin / Editor (Tenant)"] --> CMS["Testimonial CMS"]
  Op["Operador Billing (Plataforma)"] --> CMS
  Visitor["Visitante Público"] --> CMS
  Client["Integrador (API Key)"] --> CMS

  CMS --> Cloud["Cloudinary (imágenes y logos)"]
  CMS --> YT["YouTube API (metadatos video)"]
  CMS --> WH["Destinos Webhook HTTPS"]
  CMS --> Pay["Stripe (USD) / Mercado Pago (ARS)"]
```

## 4. Estrategia de solución

- **Backend (`apps/api`)**: monolito modular N-Tier en NestJS 11 (`Controllers/Guards → DTOs Zod → Services/UseCases → Repositories/Prisma`). Los módulos se comunican solo mediante su `index.ts` público.
- **Frontend (`apps/web`)**: Next.js 15 (App Router) + React 18 + Tailwind CSS 4.3. `app/` compone rutas y `features/` agrupa pantallas y adaptadores HTTP validados con Zod. `middleware.ts` reescribe `/api/v1` hacia `API_BACKEND_ORIGIN` para mantener cookies same-origin.
- **Asincronía sin broker externo**: Transactional Outbox y ledger de entregas en PostgreSQL procesados por polling cada 3 s dentro de la API (`FOR UPDATE SKIP LOCKED` y leases); no hay BullMQ.
- **BI desacoplado**: worker CLI independiente (`bi:etl`) que extrae desde vistas `bi_export` del OLTP y publica en un PostgreSQL DW separado (`staging`, `dw`, `etl`).

## 5. Contenedores (C4 nivel 2)

```mermaid
flowchart LR
  Web["Web (Next.js 15 + Proxy /api/v1)"] --> API["API (NestJS 11 + Pollers)"]
  Ext["Clientes API Key / Webhooks Billing"] --> API

  API --> OLTP[("PostgreSQL 18 OLTP")]
  API --> Redis[("Redis 7: cuotas y caché pública")]
  API -. "Lectura lazy DW" .-> DW[("PostgreSQL 18 DW: staging/dw/etl")]

  ETL["Worker CLI BI (bi:etl)"] -->|Vistas bi_export| OLTP
  ETL --> DW

  API --> Third["Cloudinary / YouTube / Webhooks / Stripe / MP"]
```

| Contenedor | Tecnología | Responsabilidad |
|---|---|---|
| **Web** (`apps/web`) | Next.js 15, React 18, Tailwind 4.3 | Panel admin/editor/operador, captura pública `/p/[slug]`, galería `/t/[slug]` y proxy same-origin `/api/v1`. |
| **API** (`apps/api`) | NestJS 11, Prisma 6.5, Zod | REST `/api/v1`, auth/RBAC, lógica de dominio y pollers internos (Outbox webhooks 3 s, scoring horario, limpieza de logos 30 s, billing inbox/reconciliación cuando está activo). |
| **Worker BI** (`bi:etl`) | Node 24 CLI (`apps/api`) | Extracción paginada desde `bi_export`, cortes horarios UTC en DW y generación de analítica estadística opcional. No importa `AppModule`. |
| **PostgreSQL OLTP** | PostgreSQL 18 | Persistencia transaccional de dominio, outbox, ledger de webhooks, idempotencia y facturación. |
| **PostgreSQL DW** | PostgreSQL 18 | Almacén dimensional separado (`staging`, `dw`, `etl`) y control operativo de cargas BI; fuera del readiness de la API. |
| **Redis** | Redis 7 | Caché pública de testimonios (TTL 60 s, claves versionadas por tenant, fallback a OLTP en lectura) y contadores atómicos Lua para cuotas/rate limiting (fail-closed en mutaciones protegidas). |

## 6. Conceptos transversales

- **Autenticación y CSRF**: JWT access (15 min) en cookie `HttpOnly` (web) o `Authorization: Bearer`; familias de refresh tokens con rotación atómica y detección de reutilización. Las mutaciones con cookie validan `Origin` y token CSRF vinculado a sesión.
- **API Keys y Webhooks**: claves `ak_<env>_<publicId>_<secret>` hasheadas con HMAC-SHA-256 + pepper versionado (compatibilidad temporal con `tms_`). Webhooks salientes firman `X-TMS-Signature` (timestamp + bytes exactos) con secretos cifrados AES-256-GCM y validan DNS/IP contra SSRF en cada conexión sin redirecciones.
- **Errores y respuestas**: `ApiResponseInterceptor` envuelve respuestas exitosas en `{ success, data, meta? }`; `ApiExceptionFilter` traduce errores internos tipados a `application/problem+json` (RFC 9457) con `code`, `traceId` e `instance` sin query ni detalles internos en 5xx.
- **Idempotencia**: `IdempotencyService` persiste clave, huella y respuesta en la misma transacción PostgreSQL para rutas HTTP críticas; BI y Billing mantienen sus propias tablas de idempotencia/operaciones durables para desacoplar llamadas remotas de transacciones abiertas.
- **Observabilidad y salud**: logging JSON con `nestjs-pino` (correlación vía `AsyncLocalStorage`, redacción de credenciales), métricas RED/outbox/BI en endpoints protegidos por `X-Metrics-Token`, trazas OpenTelemetry (OTLP) opcionales, `GET /api/v1/health/live` (sin BD) y `GET /api/v1/health/ready` (con Prisma).
- **Resiliencia**: timeouts acotados (5–10 s), circuit breaker en `HttpResilienceService`, concurrencia acotada (5 entregas webhook simultáneas por réplica) y drenaje ordenado ante `SIGTERM`.

## 7. Riesgos y deuda técnica

- **Despliegue y red no verificados en producción**: `TRUST_PROXY_HOPS` permanece en `0` hasta validar el ingress real (Vercel/Railway) y la atribución de IP para cuotas.
- **Compatibilidades legadas activas**: lectores temporales de API keys `tms_`, firma webhook `X-Signature` y cookie implícita deben retirarse tras completar sus ventanas de transición.
- **Aceptación externa de pagos pendiente**: los adaptadores de Stripe y Mercado Pago están probados localmente; falta validar webhooks HTTPS y renovaciones en sandbox real de ambos proveedores.
- **Observabilidad sin backend desplegado**: las métricas y trazas OTLP están instrumentadas en código, pero la recolección centralizada y alertas operativas dependen del entorno futuro.

Decisiones de arquitectura: ver [docs/adr/](adr/).
