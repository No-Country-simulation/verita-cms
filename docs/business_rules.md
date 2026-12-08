# Reglas de negocio

Invariantes del dominio que deben cumplirse independientemente de la interfaz o el transporte. Cada regla tiene un identificador único para citarla en código y tests.

---

## Multi-tenant y Tenants

### RN-MT-01 — Aislamiento obligatorio por tenant
Toda lectura o escritura sobre recursos pertenecientes a un tenant debe filtrarse por el `tenant_id` resuelto desde credenciales verificadas (JWT o API key) o desde un slug público confiable.
- Origen: requisito de seguridad multi-tenant (sin RLS en PostgreSQL)
- Se aplica en: todos los repositorios de `apps/api/src/modules/` y guards de `apps/api/src/common/guards/`

### RN-MT-02 — Logo de empresa con validación y limpieza durable
El logo del tenant acepta únicamente imágenes PNG, JPEG o WebP de hasta 2 MiB decodificados (límite HTTP de 3 MiB exclusivo para su ruta), almacenadas en Cloudinary bajo `tenant-logos/<tenantId>/<assetId>`. El reemplazo concurrente usa comparación optimista (`logo_revision`) y registra un job durable de limpieza antes de subir el archivo para evitar assets huérfanos.
- Origen: decisión técnica de integridad y control de costos multimedia
- Se aplica en: `TenantsService`, `TenantLogoService`, `TenantLogoCleanupProcessor`

---

## Testimonios

### RN-TST-01 — Contenido mínimo
Todo testimonio debe tener un contenido de texto de al menos 10 caracteres no vacíos.
- Origen: estándar mínimo de calidad de prueba social
- Se aplica en: `CreateTestimonialDto`, `UpdateTestimonialDto`, `SubmitPublicTestimonialDto`

### RN-TST-02 — Calificación entera en rango
La calificación (`rating`) debe ser un número entero entre 1 y 5 inclusive.
- Origen: modelo de valoración estándar de 5 estrellas
- Se aplica en: DTOs de testimonios y `TestimonialsService`

### RN-TST-03 — Máquina de estados sin saltos
Un testimonio solo puede seguir las transiciones válidas definidas por el dominio; cualquier salto o transición inversa no listada se rechaza con conflicto (`409`).

```text
draft     → pending
pending   → approved | rejected
approved  → published | rejected
published → rejected
rejected  → (estado terminal)
```

- Origen: control editorial de moderación
- Se aplica en: `VALID_TRANSITIONS` (`testimonial.model.ts`) y `TransitionTestimonialUseCase.execute()`

### RN-TST-04 — Inmutabilidad de testimonios publicados
Una vez en estado `published`, no se pueden modificar el contenido, calificación, categoría, etiquetas ni los medios adjuntos del testimonio.
- Origen: integridad del contenido expuesto públicamente
- Se aplica en: `TestimonialsService.updateTestimonial()`, `uploadImage()`, `attachVideo()`

### RN-TST-05 — Captura pública condicional y degradación parcial de medios
El formulario público solo acepta envíos cuando `tenant.isPublicFormEnabled` es verdadero. Los envíos públicos ingresan directamente en estado `pending` (`createdById = null`). Si falla la carga de imagen o metadata de YouTube opcional, el testimonio se conserva y se responde estado `partial` informando qué medio falló.
- Origen: disponibilidad de captura pública ante fallos de proveedores externos
- Se aplica en: `TestimonialsService.submitPublicTestimonial()`

### RN-TST-06 — Medios permitidos en testimonios
Las imágenes deben alojarse en Cloudinary y las URLs de video deben pertenecer a YouTube (normalizadas a formato canónico). Si la API de YouTube no responde al consultar metadatos, la URL canónica se guarda igual sin título ni miniatura.
- Origen: seguridad de contenido y resiliencia ante terceros
- Se aplica en: `CloudinaryService`, `YoutubeService`, `parseYoutubeUrl()`, `validateImageBase64()`

### RN-TST-07 — Integridad de catálogos por tenant
Un testimonio solo puede asociarse a categorías y etiquetas pertenecientes al mismo `tenant_id`.
- Origen: aislamiento multi-tenant
- Se aplica en: `TestimonialsService`, `TagsService`, `CategoriesService`

### RN-TST-08 — Cálculo de score por relevancia
El puntaje de los testimonios publicados se recalcula periódicamente por tenant con la fórmula determinística (acotada a mínimo `0` y redondeada a 4 decimales):

```text
score = max(0, round4(rating * 10 + (views * 0.1 + clicks * 0.5) - diasDesdePublicacion * 0.05))
```

- Origen: criterio de ordenamiento `sort=top` en API pública
- Se aplica en: `ScoringService.processScores()`

---

## Analítica y Feature Flags

### RN-ANL-01 — Eventos solo sobre testimonios publicados
Los eventos de analítica (`view`, `click`, `play`) se registran únicamente para testimonios existentes y publicados del tenant correspondiente, protegidos por rate limiting.
- Origen: integridad de métricas y prevención de inflado
- Se aplica en: `AnalyticsService`, `AnalyticsRepository`

### RN-FF-01 — Autoridad de feature flags en backend
La habilitación de funcionalidades controladas por feature flag (`enable_analytics`, `enable_webhooks`, `enable_scoring`, `testimonials`) se evalúa siempre en backend por `tenant_id`. Si un flag está desactivado, la API rechaza las operaciones asociadas.
- Origen: control operativo por tenant sin redeploy
- Se aplica en: `FeatureFlagGuard`, `FeatureFlagsService`

---

## Webhooks y Outbox

### RN-WEB-01 — Consistencia transaccional con Outbox
La creación/publicación de un testimonio, la inserción en `outbox_events` y las entregas lógicas en `webhook_deliveries` por cada destino activo del tenant se confirman en la misma transacción PostgreSQL.
- Origen: garantía de entrega sin pérdida de eventos (ver ADR-0002)
- Se aplica en: `TestimonialRepository`, `OutboxService`, `TransitionTestimonialUseCase`

### RN-WEB-02 — Entrega at-least-once con reintentos acotados
Cada entrega se reclama con lease (`FOR UPDATE SKIP LOCKED`), timeout HTTP acotado, reintentos con backoff exponencial y jitter hasta 10 intentos / 72 horas, pasando luego a estado `dead` (reenviable manualmente por admin). Los receptores deben ser idempotentes por ID de evento.
- Origen: resiliencia ante destinos lentos o caídos
- Se aplica en: `OutboxProcessor`, `WebhookOutboxHandler`, `HttpWebhookDispatcher`

### RN-WEB-03 — Firma criptográfica y defensa SSRF
Los destinos nuevos exigen HTTPS, validan resolución DNS (A/AAAA) contra rangos privados/locales en cada conexión fijando IP y sin seguir redirecciones. Los payloads se firman con `X-TMS-Signature` (HMAC-SHA-256 sobre timestamp + bytes exactos) usando secretos cifrados en reposo con AES-256-GCM.
- Origen: mitigación OWASP A02/A08/A10
- Se aplica en: `WebhooksService`, `HttpWebhookDispatcher`

---

## API Keys y Autenticación

### RN-SEC-01 — Credenciales nunca en texto plano
Las contraseñas se almacenan hasheadas (Argon2id para nuevas; verificación transitoria scrypt para legadas). Los refresh tokens se rotan por familia con detección de reutilización. Las API keys nuevas (`ak_<entorno>_<publicId>_<secret>`) se persisten únicamente como hash HMAC-SHA-256 con pepper externo versionado y se muestran una sola vez al crearlas.
- Origen: OWASP ASVS / seguridad de credenciales
- Se aplica en: `AuthService`, `ApiKeysService`, `CredentialRepository`

---

## Business Intelligence (BI)

### RN-BI-01 — Desacople OLTP/OLAP y no exposición de PII
BI lee únicamente las vistas de exportación `bi_export` del OLTP (sin textos de testimonios, autores, IPs, credenciales ni URLs multimedia) y publica en un warehouse PostgreSQL separado (`staging`/`dw`/`etl`). Una caída de BI nunca afecta la disponibilidad ni el readiness del CMS.
- Origen: ADR-0004 (aislamiento de carga y privacidad)
- Se aplica en: `apps/api/src/modules/business-intelligence/`

### RN-BI-02 — Cortes horarios UTC, presupuesto y exclusividad
Las cargas BI operan por tenant y hora UTC (frecuencia 1, 6 o 24 h), con un máximo de 3 intentos por hora UTC, un único éxito por hora, una solicitud manual/retry activa por tenant y exclusión mutua mediante advisory lock por tenant.
- Origen: consistencia de series temporales y control de carga
- Se aplica en: `EtlScheduler`, `ManagedWarehouseRepository`, `WorkerControlRepository`

### RN-BI-03 — Analítica estadística opt-in
La analítica estadística (`BI_STATISTICS_ENABLED=false` por defecto) calcula tendencias y pronósticos solo tras cerrar la transacción de lectura DW, publica con puntero monotónico y retira pronósticos obsoletos si cambia el corte base.
- Origen: trazabilidad analítica y control de recursos
- Se aplica en: `BiStatisticsService`, `BiStatisticsWorker`

---

## Facturación SaaS (Billing)

### RN-BIL-01 — Opt-in y autoridad del servidor
`BILLING_MODE` inicia en `disabled` por defecto (sin consultas ni polling de billing). Cuando está activo, la autoridad sobre precios, estado de pagos y pertenencia al tenant reside exclusivamente en el servidor y en observaciones consultadas a Stripe/Mercado Pago; nunca se confía en parámetros del cliente ni en el cuerpo crudo de un webhook para conceder acceso.
- Origen: seguridad financiera y desacople del CMS base
- Se aplica en: `BillingModule`, `BillingReconciliationService`, `BillingWebhookService`

### RN-BIL-02 — Dinero exacto en unidades menores
Los importes se representan en unidades menores enteras no negativas (`BIGINT`, exponente 2) junto con moneda explícita (`USD` para Stripe, `ARS` para Mercado Pago). Nunca se usa punto flotante binario (`Number`) para cálculos monetarios.
- Origen: prevención de errores de redondeo financiero
- Se aplica en: `apps/api/src/modules/billing/domain/`

### RN-BIL-03 — Inmutabilidad de catálogo publicado
Una versión de plan sigue `draft → published → archived`. Las versiones publicadas y sus precios son inmutables. Archivar impide nuevas contrataciones y pruebas sin afectar contratos vigentes.
- Origen: integridad contractual histórica
- Se aplica en: `BillingCatalogService`

### RN-BIL-04 — Período de prueba único y cobertura UTC
Cada tenant puede consumir como máximo un período de prueba (`trialDays > 0`) en toda su historia, sin repetirlo al cambiar de plan, proveedor o ambiente. Los períodos de acceso son intervalos UTC `[inicio, fin)`. Un pago confirmado revoca el trial activo y concede el período pago en la misma transacción.
- Origen: prevención de abuso de trials y consistencia temporal
- Se aplica en: `BillingSubscriptionService`, `BillingAccessRepository`

### RN-BIL-05 — Control de acceso, gracia y cuotas transaccionales
Con control comercial activo: pago vigente prevalece sobre trial; al vencer un período pago aplica el período de gracia configurado y luego modo solo lectura (sin gracia para trial, primer pago pendiente o período revocado). Un reembolso total o contracargo confirmado revoca el acceso del período afectado. Las cuotas de recursos se verifican bajo lock de cuenta dentro de la misma transacción de escritura.
- Origen: consistencia comercial bajo concurrencia
- Se aplica en: `BillingAccessRepository`, `BillingPolicyService`
