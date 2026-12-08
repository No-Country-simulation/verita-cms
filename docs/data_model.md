# Modelo de datos

La fuente de verdad exacta de tipos, índices y `CHECK` son las migraciones y el esquema canónico:
- **OLTP**: [apps/api/prisma/schema.prisma](../apps/api/prisma/schema.prisma) y `apps/api/prisma/migrations/`
- **Data Warehouse (BI)**: `apps/api/warehouse/migrations/` (`0001` a `0005`)

Este documento explica la estructura conceptual, el significado de los grupos de tablas, las políticas referenciales y el tratamiento de datos sensibles.

---

## 1. Diagrama ER — Core OLTP

```mermaid
erDiagram
  TENANT ||--o{ USER : "tiene"
  TENANT ||--o{ TESTIMONIAL : "posee"
  TENANT ||--o{ CATEGORY : "define"
  TENANT ||--o{ TAG : "define"
  TENANT ||--o{ WEBHOOK : "configura"
  TENANT ||--o{ API_KEY : "genera"
  TENANT ||--o{ OUTBOX_EVENT : "emite"
  TENANT ||--o{ TENANT_FEATURE_FLAG : "activa"
  TENANT ||--o{ TENANT_LOGO_CLEANUP_JOB : "limpia"
  TENANT ||--o| BILLING_ACCOUNT : "contrata"

  USER ||--o{ USER_ROLE : "asigna"
  ROLE ||--o{ USER_ROLE : "pertenece"
  ROLE ||--o{ ROLE_PERMISSION : "incluye"
  PERMISSION ||--o{ ROLE_PERMISSION : "otorga"
  USER ||--o{ REFRESH_SESSION : "abre"
  REFRESH_SESSION ||--o{ REFRESH_TOKEN : "rota"

  TESTIMONIAL }o--|| TESTIMONIAL_STATUS : "estado"
  TESTIMONIAL }o--o| CATEGORY : "clasifica"
  TESTIMONIAL ||--o{ TESTIMONIAL_TAG : "etiqueta"
  TAG ||--o{ TESTIMONIAL_TAG : "usa"
  TESTIMONIAL ||--o{ ANALYTICS_EVENT : "recibe"

  WEBHOOK ||--o{ WEBHOOK_DELIVERY : "entrega"
  OUTBOX_EVENT ||--o{ WEBHOOK_DELIVERY : "genera"
  WEBHOOK_DELIVERY ||--o{ WEBHOOK_DELIVERY_ATTEMPT : "reintenta"
  API_KEY ||--o{ API_KEY_CREDENTIAL : "versiona"
```

---

## 2. Diagrama ER — Billing (OLTP)

```mermaid
erDiagram
  BILLING_PLAN ||--o{ BILLING_PLAN_VERSION : "versiona"
  BILLING_PLAN_VERSION ||--o{ BILLING_PRICE : "fija"
  BILLING_PRICE ||--o{ BILLING_PRICE_BINDING : "sincroniza"
  BILLING_PROVIDER_ACCOUNT ||--o{ BILLING_PRICE_BINDING : "expone"

  BILLING_ACCOUNT ||--o{ BILLING_CUSTOMER : "vincula"
  BILLING_ACCOUNT ||--o{ BILLING_SUBSCRIPTION : "mantiene"
  BILLING_ACCOUNT ||--o{ BILLING_ACCESS_PERIOD : "habilita"
  BILLING_SUBSCRIPTION ||--o{ BILLING_ORDER : "origina"
  BILLING_ORDER ||--o{ BILLING_OBLIGATION : "exige"
  BILLING_OBLIGATION ||--o{ BILLING_PAYMENT : "cobra"
  BILLING_PAYMENT ||--o{ BILLING_ADJUSTMENT : "ajusta"
  BILLING_SUBSCRIPTION ||--o{ BILLING_SUBSCRIPTION_CHANGE : "programa"
```

---

## 3. Diccionario de datos (OLTP)

### Core, seguridad y operación

| Tabla | Propósito | Campos y restricciones clave |
|---|---|---|
| `tenants` | Empresas cliente (inquilinos) | `id` (UUID), `name` (UNIQUE), `public_slug` (UNIQUE nullable), `is_public_form_enabled`, `logo_url`, `logo_public_id` (privado), `logo_revision` (BIGINT CAS), `is_active` |
| `tenant_logo_cleanup_jobs` | Cola durable de borrado de logos en Cloudinary | `tenant_id`, `public_id` (UNIQUE por tenant), `status` (`pending/processing/completed/cancelled/dead`), `attempts`, `lease_token`, `lease_until` |
| `users` | Usuarios internos de cada tenant | `id`, `tenant_id`, `email` (UNIQUE), `password_hash`, `is_active`; clave única compuesta `(tenant_id, id)` para integridad referencial |
| `roles`, `permissions`, `role_permissions`, `user_roles` | Catálogo RBAC (`admin`, `editor`) y asignaciones | `roles.code` (`admin`/`editor`), `permissions.code` |
| `refresh_sessions`, `refresh_tokens` | Familias de sesión y rotación atómica de tokens | `family_id`, `token_hash` (UNIQUE), `revoked`, `revoked_at`, `expires_at` |
| `api_keys`, `api_key_credentials` | Claves públicas `ak_` versionadas y compatibilidad `tms_` | `public_id` (UNIQUE), `secret_digest` (HMAC-SHA-256), `pepper_version`, `scopes[]`, `status`, `expires_at`, `revoked_at` |
| `feature_flags`, `tenant_feature_flags` | Toggles por tenant (`enable_analytics`, `enable_webhooks`, `enable_scoring`, `testimonials`) | PK compuesta `(tenant_id, feature_flag_id)`, `enabled` |
| `idempotency_keys` | Idempotencia HTTP transaccional | UNIQUE `(tenant_id, principal_kind, principal_id, method, path, key)`, `request_hash`, `record_state`, `status_code`, `response_body`, `expires_at` |
| `audit_logs` | Auditoría administrativa general | `tenant_id`, `user_id`, `action`, `resource_type`, `resource_id`, `metadata` (JSONB) |

### Testimonios y analítica

| Tabla | Propósito | Campos y restricciones clave |
|---|---|---|
| `testimonials` | Unidad central de prueba social | `tenant_id`, `content` (≥ 10 chars), `author_name`, `rating` (1–5), `status_id`, `category_id`, `created_by_id`, `score` (`DECIMAL(10,4)`), `image_url`, `video_url`, `published_at` |
| `testimonial_status` | Catálogo de estados | `draft`, `pending`, `approved`, `published`, `rejected` |
| `categories`, `tags`, `testimonial_tags` | Clasificación por tenant y relación N:N | UNIQUE `(tenant_id, name)`; FKs compuestas `(tenant_id, id)` evitan cruces entre tenants |
| `analytics_events`, `analytics_event_types` | Registro de interacciones (`view`, `click`, `play`) | `id` (BIGINT), `tenant_id`, `testimonial_id`, `event_type_id`, `source`, `ip_hash`, `created_at` |

### Webhooks y Outbox

| Tabla | Propósito | Campos y restricciones clave |
|---|---|---|
| `webhooks`, `webhook_events` | Destinos configurados por tenant (`testimonial.created`, `testimonial.published`) | `url`, `is_active`, `secret_ciphertext`, `secret_key_version`, rotación con `previous_secret_*`, `deleted_at` |
| `outbox_events` | Eventos de dominio escritos en la misma transacción | `tenant_id`, `event_type`, `payload` (JSONB), `status`, `processed_at`, `deliveries_initialized_at` |
| `webhook_deliveries` | Ledger durable de entrega por `(outbox_event_id, webhook_id)` | `status`, `attempts`, `retry_budget_attempts`, `next_retry_at`, `lease_token`, `lease_until`, `response_code` |
| `webhook_delivery_attempts` | Historial inmutable de cada intento HTTP | UNIQUE `(delivery_id, attempt_no)`, `lease_token`, `status`, `response_code`, `started_at`, `completed_at` |

### Billing (18 tablas en OLTP)

| Grupo | Tablas | Propósito |
|---|---|---|
| **Catálogo global** | `billing_plans`, `billing_plan_versions`, `billing_prices`, `billing_provider_accounts`, `billing_price_bindings` | Planes, versiones inmutables al publicar (prestaciones, cuotas, `trial_days`, `grace_days`), precios en unidades menores (`amount_minor` BIGINT + `currency` USD/ARS), cuentas vendedoras (sin claves) y bindings por ambiente |
| **Autoridad** | `billing_platform_operators` | Usuarios autorizados por CLI como operadores globales (`granted_at`, `revoked_at`), verificados en BD |
| **Cuenta y cobertura** | `billing_accounts`, `billing_customers`, `billing_access_periods` | Opt-in (`enforcement_enabled`), consumo único de trial (`trial_consumed_at`), cliente externo y grants UTC `[starts_at, ends_at)` |
| **Ciclo comercial** | `billing_subscriptions`, `billing_subscription_changes`, `billing_orders`, `billing_obligations`, `billing_payments`, `billing_adjustments` | Contratos activos (manual/automático), cambios programados, órdenes, obligaciones exigibles por ciclo, pagos observados y reembolsos/disputas |
| **Operación y auditoría** | `billing_operations`, `billing_webhook_inbox`, `billing_audit` | Operaciones remotas idempotentes con lease, inbox deduplicado de webhooks entrantes y auditoría minimizada |

---

## 4. Data Warehouse BI (PostgreSQL separado)

El OLTP expone vistas de solo lectura bajo el esquema **`bi_export`** (sin contenido textual de testimonios, autores, IPs, credenciales ni URLs multimedia; incluye `bi_export.billing_policy` con términos mínimos de acceso BI). El warehouse (`testimonial_dw`, 30 tablas en migraciones `0001`–`0005`) se organiza en tres esquemas:

| Esquema | Tablas principales | Propósito |
|---|---|---|
| `staging` | `categories`, `testimonials`, `analytics_events`, `tags`, `testimonial_tags` | Área de aterrizaje transitoria por `run_id` durante cada extracción ETL |
| `dw` | Dimensiones (`dim_date`, `dim_tenant`, `dim_testimonial`, `dim_category`, `dim_status`, `dim_source`, `dim_event_type`, `dim_tag`), Hechos (`fact_tenant_snapshot`, `fact_testimonial_snapshot`, `fact_engagement_daily`, `fact_tag_snapshot`, `bridge_testimonial_tag_snapshot`, `fact_testimonial_creation`) y Estadística (`statistics_history_state`, `statistics_publication`, `statistics_current`) | Modelo dimensional consultado en modo `READ ONLY` por la API de BI; incluye `snapshot_at` (`timestamptz(3)`) y `snapshot_date_key` UTC incluso para cortes vacíos |
| `etl` | `schema_migrations`, `runs`, `tenant_load_state`, `tenant_settings`, `load_requests`, `control_audit`, `worker_health`, `statistics_jobs` | Trazabilidad de ejecuciones, programación por tenant, solicitudes idempotentes, heartbeat del worker y cola de trabajos estadísticos |

---

## 5. Políticas referenciales

Por defecto, todas las relaciones de dominio, facturación y warehouse usan **`RESTRICT` / `NO ACTION`** y claves foráneas compuestas `(tenant_id, id)` para impedir borrados silenciosos y cruces entre tenants.

Las únicas relaciones con **`ON DELETE CASCADE`** en las migraciones vigentes son:

| Relación | Acción al borrar padre | Motivo |
|---|---|---|
| `users → user_roles` | `CASCADE` | Las asignaciones de rol no tienen entidad propia sin su usuario. |
| `users → refresh_tokens` | `CASCADE` | Los refresh tokens deben desaparecer junto con el usuario eliminado. |
| `staging.testimonials → staging.testimonial_tags` (DW) | `CASCADE` | Tablas transitorias de `staging` que se limpian por ejecución ETL. |

---

## 6. Datos sensibles

| Campo / Recurso | Clasificación | Tratamiento |
|---|---|---|
| `users.password_hash` | Credencial crítica | Hash Argon2id (verificación transitoria scrypt); nunca se serializa en respuestas ni logs. |
| `refresh_tokens.token_hash` | Secreto de sesión | Solo hash persistido; cookies `HttpOnly`, `Secure` (HTTPS), `SameSite=Strict`. |
| `api_key_credentials.secret_digest` | Credencial M2M | HMAC-SHA-256 con pepper externo versionado; secreto visible una sola vez al crear. |
| `webhooks.secret_ciphertext` | Secreto de integración | Cifrado en reposo con AES-256-GCM y clave versionada por entorno (`WEBHOOK_SECRET_KEYS_JSON`). |
| `users.email`, `testimonials.author_name` | Dato personal (PII) | Aislados por tenant; excluidos de `bi_export`, métricas y logs estructurados. |
| `analytics_events.ip_hash` | Identificador indirecto | Almacenado hasheado, nunca IP en claro ni exportado a BI. |
| `billing_*` (pagos y clientes) | Dato financiero | Sin almacenamiento de tarjetas, CVV, tokens de pago ni copias de pagador; solo IDs externos de Stripe/MP e importes en unidades menores. |
