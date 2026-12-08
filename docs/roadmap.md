# Roadmap

Organizado por fases sin comprometer fechas cerradas. Cada fase define un criterio de salida verificable.

## Ahora — v0.1.x (Consolidación y demo operativa)
Objetivo: dejar el repositorio limpio y desplegar un entorno de demostración verificable de extremo a extremo.

- Provisionar entorno de demo: Web en Vercel, API/worker BI y Redis en Railway, OLTP y DW en proyectos Supabase separados, y cuentas de Cloudinary y YouTube.
- Ejecutar preflight de permisos/TLS, activar workflows de entrega por tags (`demo-release`, `demo-migrate`, `demo-recover`) y validar `TRUST_PROXY_HOPS` frente al ingress real.
- Completar la aceptación en sandbox externo de Stripe (USD) y Mercado Pago (ARS) con webhooks HTTPS reales.

**Criterio de salida**: entorno demo desplegado, flujo completo verificado (captura pública → moderación → publicación → webhook → corte BI → checkout sandbox) y `docs/deployment.md` creado con pasos de restauración probados.

## Próximo — v0.2 (Distribución embebible y endurecimiento)
Objetivo: facilitar la adopción por clientes externos y la operación con usuarios reales.

- Widget embebible standalone (script ligero configurable por `data-tenant` sin dependencias del framework).
- Observabilidad conectada a backend real (recolección de métricas Prometheus, trazas OTLP y alertas operativas) y creación de `docs/observability.md`.
- Retiro de compatibilidades legadas tras completar sus ventanas de migración (`tms_` API keys, `X-Signature` legado, cookies implícitas).
- Revisión de compliance sobre datos personales (`docs/compliance.md`) previo a recibir usuarios reales.

**Criterio de salida**: un sitio externo muestra testimonios mediante el script embebible registrando impresiones/clicks, con alertas y métricas verificadas en operación.

## Más adelante — v1.0+
- Activación productiva de facturación (`BILLING_MODE=live`) tras validar operación y conciliación en sandbox.
- Notificaciones por email para moderación pendiente prolongada y eventos de suscripción.
- Escalamiento de capacidad BI medido con volumetría real de producción.
- Revisión de `CODEOWNERS` y política de aprobaciones cuando se incorporen más mantenedores.
