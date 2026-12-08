# PRD — Testimonial CMS
Versión 1.0 · Última actualización: 2026-12-07 · Responsable: Equipo 10

## 1. Visión
Permitir que cualquier empresa recopile, modere, analice y publique prueba social auténtica de sus clientes desde un solo lugar, sin construir infraestructura propia de moderación ni integraciones frágiles.

## 2. Problema
Las empresas suelen recibir testimonios en canales dispersos (emails, formularios genéricos, redes sociales, planillas) y los copian a mano en sus sitios web. Eso genera demoras para publicar, falta de control de calidad, ausencia de trazabilidad sobre qué testimonios convierten mejor e integraciones precarias con otros sistemas.

## 3. Público objetivo
- **Usuario principal (Admin de tenant)**: gestiona la cuenta de su empresa, equipo, branding, integraciones (API keys, webhooks, feature flags), analítica BI y suscripción.
- **Usuario operativo (Editor de tenant)**: carga, revisa, modera y publica testimonios y catálogos (categorías y etiquetas).
- **Integrador externo**: consume la API pública de testimonios y recibe eventos por webhook en sitios o aplicaciones del cliente.
- **Visitante público**: envía su testimonio desde el formulario público del tenant y visualiza testimonios publicados.
- **Operador de plataforma (Billing)**: administra planes, precios globales y sincronización con proveedores de pago de la plataforma SaaS.

Detalle de permisos por actor: [docs/roles.md](roles.md).

## 4. Propuesta de valor
- **Ciclo editorial controlado**: captura pública o interna con moderación explícita antes de publicar.
- **Aislamiento multi-tenant listo para SaaS**: cada empresa opera sus datos, marca, webhooks y cuotas sin interferencia.
- **Distribución e integración confiables**: API pública ordenada por relevancia (scoring), tracking de engagement y webhooks con entrega durable.
- **Visibilidad de negocio y monetización integradas**: módulo de Business Intelligence desacoplado y facturación multi-moneda (USD/ARS) opt-in.

## 5. Alcance

### Incluido en la versión actual (v0.1.0)
- Autenticación con sesiones seguras y aislamiento multi-tenant.
- Gestión de testimonios (texto, rating, imagen en Cloudinary, video de YouTube), categorías y etiquetas.
- Flujo de moderación y publicación con cálculo periódico de scoring.
- Formulario público de captura (`/p/[slug]`), galería pública (`/t/[slug]`) y API REST pública con API keys.
- Tracking de eventos de analítica (`view`, `click`, `play`) y panel de métricas.
- Webhooks configurables por tenant con entrega confiable y reintentos.
- Feature flags por tenant y gestión de logo de empresa.
- Business Intelligence: data warehouse separado, ETL horario, operación de cargas y analítica estadística opcional.
- Facturación SaaS opt-in (`BILLING_MODE=disabled` por defecto): planes versionados, período de prueba, cuotas comerciales y adaptadores para Stripe (USD) y Mercado Pago (ARS).

### Fuera de alcance
- Multi-idioma completo de la interfaz administrativa.
- Importación masiva por CSV o conectores nativos específicos (p. ej. formato nativo de Slack; se usa webhook genérico).
- Moderación o recomendaciones automáticas con IA.
- Marketplace OAuth o gestión de fondos entre terceros (la plataforma factura únicamente su propio servicio).
- Aplicación móvil nativa.

## 6. Historias de usuario

| ID | Como... | Quiero... | Para... | Prioridad |
|---|---|---|---|---|
| HU-01 | admin | registrar mi empresa y gestionar usuarios con rol admin o editor | operar la plataforma con mi equipo | Alta |
| HU-02 | visitante | enviar un testimonio (con imagen o video opcional) desde el formulario público | compartir mi experiencia sin crear cuenta | Alta |
| HU-03 | editor | moderar testimonios pendientes (aprobar, rechazar) y publicar los aprobados | asegurar calidad antes de exponerlos | Alta |
| HU-04 | editor | organizar testimonios con categorías y etiquetas | filtrarlos y segmentarlos fácilmente | Media |
| HU-05 | integrador | consultar testimonios publicados vía API pública ordenados por relevancia | mostrar prueba social en mi sitio o app | Alta |
| HU-06 | visitante / integrador | registrar vistas, clicks y reproducciones | medir engagement y alimentar el ranking | Media |
| HU-07 | admin | configurar webhooks y API keys de mi empresa | integrar eventos con sistemas externos de forma segura | Alta |
| HU-08 | admin | configurar el logo de mi empresa y habilitar/deshabilitar el formulario público | mantener identidad de marca y control de captura | Media |
| HU-09 | admin / editor | consultar tendencias históricas, estado de cargas y pronósticos en BI | tomar decisiones basadas en datos sin afectar el CMS | Media |
| HU-10 | admin | activar una prueba o contratar un plan (Stripe/Mercado Pago) y ver mis cuotas | escalar el uso de la plataforma según mi plan | Media |
| HU-11 | operador de plataforma | crear, publicar y sincronizar planes y precios globales | administrar la oferta comercial del SaaS | Media |

### Criterios de aceptación

**HU-02 — Captura pública**
- Dado un tenant con formulario público habilitado, cuando un visitante envía un testimonio válido (contenido ≥ 10 caracteres, rating 1–5), entonces se guarda en estado `pending` y queda disponible para moderación.
- Dado un tenant con formulario público deshabilitado, cuando un visitante intenta enviar un testimonio, entonces el sistema rechaza el envío.
- Si falla la carga de imagen o metadata de video opcional, el testimonio de texto se conserva y se informa el estado parcial.

**HU-03 — Moderación y publicación**
- Dado un testimonio en estado `pending`, cuando un editor o admin lo aprueba, entonces pasa a `approved`.
- Dado un testimonio en estado `approved`, cuando un editor o admin lo publica, entonces pasa a `published`, se registra la fecha de publicación, se invalida la caché pública y se encola la notificación webhook en la misma transacción.
- Dado un testimonio en estado `published`, cuando un usuario intenta editar su contenido o medios, entonces el sistema rechaza la operación.

**HU-05 — Consumo por API pública**
- Dado un cliente con API key válida de un tenant, cuando consulta testimonios públicos, entonces recibe únicamente testimonios `published` de ese tenant, paginados y ordenados por `score` o fecha de publicación.
- Dado un cliente sin API key o con clave revocada, cuando consulta la API pública protegida, entonces recibe un error de autenticación.

**HU-07 — Webhooks confiables**
- Dado un webhook activo para `testimonial.published`, cuando se publica un testimonio, entonces el evento se entrega de forma asíncrona con firma criptográfica y reintentos ante fallos sin bloquear la publicación.

**HU-09 — Business Intelligence**
- Dado un usuario autenticado del tenant, cuando consulta BI, entonces visualiza solo cortes e indicadores de su empresa; si el almacén BI no está disponible, el CMS continúa operando normalmente.

**HU-10 — Facturación y cuotas**
- Dado un tenant con control comercial activo y sin cobertura vigente (vencida la prueba o la gracia), cuando intenta crear o modificar recursos del CMS, entonces el sistema pasa a modo solo lectura conservando las consultas históricas, la galería publicada y el acceso a facturación.

Detalle completo de invariantes: [docs/business_rules.md](business_rules.md).

## 7. Requisitos no funcionales

| ID | Categoría | Requisito |
|---|---|---|
| RNF-01 | Aislamiento | Cero fugas de datos entre tenants en API, caché, webhooks, BI y facturación. |
| RNF-02 | Seguridad | Sesiones JWT de corta duración (15 min) con rotación de refresh tokens, CSRF, contraseñas con hash seguro, API keys hasheadas con pepper, secretos de webhook cifrados y defensa SSRF. |
| RNF-03 | Rendimiento | Lecturas públicas de testimonios con caché compartida (TTL 60 s) y objetivo p95 < 200 ms. |
| RNF-04 | Fiabilidad | Entrega de webhooks at-least-once con outbox transaccional; fallos en Redis de lectura, BI o Billing no bloquean el flujo principal del CMS. |
| RNF-05 | Accesibilidad | Flujos web construidos con HTML semántico y criterios WCAG 2.2 nivel AA. |
| RNF-06 | Trazabilidad | Respuestas de error uniformes (RFC 9457 Problem Details), logs estructurados con correlación y auditoría de acciones críticas. |

## 8. Métricas de éxito
- Tasa de conversión de captura a publicación (testimonios publicados / recibidos).
- Engagement en testimonios publicados (`CTR = clicks / views`).
- Tasa de entrega exitosa de webhooks y antigüedad de entregas pendientes (< 5 min).
- Cumplimiento de frescura de cortes BI según frecuencia configurada por tenant.

## 9. Supuestos, riesgos y preguntas abiertas
- **Despliegue pendiente**: el sistema opera y se valida localmente y en CI con servicios descartables; todavía no existe un entorno productivo ni staging desplegado.
- **Proveedores externos**: Cloudinary (logos), YouTube, Stripe (sandbox) y Mercado Pago (sandbox) requieren provisión de credenciales y validación externa antes de habilitar tráfico real.
- **Widget embebible independiente**: hoy existe la galería pública `/t/[slug]` y la API REST; empaquetar un script embebible standalone queda para una fase posterior ([docs/roadmap.md](roadmap.md)).
