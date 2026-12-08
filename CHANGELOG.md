# Changelog

Todos los cambios relevantes del proyecto se documentan en este archivo.
El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y el proyecto adhiere a [Versionado Semántico](https://semver.org/lang/es/).

## [Sin publicar]

### Agregado
- Configuración estándar para Antigravity CLI: `GEMINI.md`, reglas modulares con frontmatter YAML en `.agents/rules/`, subagente de revisión de solo lectura `.agents/agents/code-reviewer.md`, hook `PreToolUse` en `.agents/hooks.json` (`scripts/hooks/protect-files.mjs` + tests) y plantilla personal `docs/antigravity-settings.example.json`.
- Archivos raíz `CONTRIBUTING.md`, `CHANGELOG.md`, `LICENSE` y punteros de agentes (`CLAUDE.md`, `.github/copilot-instructions.md`).
- Plantillas de issues en `.github/ISSUE_TEMPLATE/` y plantilla de planes en `docs/plans/TEMPLATE.md`.

### Cambiado
- Adopción explícita de Trunk-Based Development (ramas cortas y PR directo a `main`) en `CONTRIBUTING.md`.
- Reorganización integral de la documentación del repositorio según la guía de documentación (estructura plana en `docs/`, archivos estándar en raíz, `AGENTS.md` conciso y planes por fase en `docs/plans/`).

### Eliminado
- Regla legada sin frontmatter `.agents/rules/RULES.md`, carpeta `.agents/prompts/` y todas las skills personalizadas en `.agents/skills/` (conservando únicamente las 11 skills de Vercel, Supabase y Railway registradas en `skills-lock.json`).

## [0.1.0] - 2026-10-25

### Agregado
- **Core multi-tenant (`apps/api`, `apps/web`)**: gestión de tenants, usuarios, roles RBAC (`admin`, `editor`), categorías, etiquetas y testimonios con ciclo de moderación (`draft → pending → approved → published | rejected`), scoring e integración con Cloudinary y YouTube.
- **API pública y captura**: formulario público por slug del tenant, endpoints públicos de testimonios con caché Redis versionada por tenant y tracking de analítica (vistas y clicks).
- **Webhooks confiables**: Transactional Outbox y ledger de entregas en PostgreSQL con polling (`SKIP LOCKED`), reintentos con backoff y gestión de entregas `dead`.
- **Logo de empresa**: carga/eliminación de logo por tenant con cola durable de limpieza en Cloudinary.
- **Business Intelligence**: data warehouse PostgreSQL separado (`staging`, `dw`, `etl`), worker CLI de ETL horario con cortes dimensionales UTC, panel y API operativa admin/editor, y analítica estadística opcional (`BI_STATISTICS_ENABLED=false` por defecto).
- **Facturación SaaS (`billing`)**: catálogo versionado, operador de plataforma aislado, cuotas transaccionales, controles comerciales opt-in y adaptadores preparados para Stripe (USD) y Mercado Pago (ARS) con `BILLING_MODE=disabled` por defecto.
- **Proxy same-origin y CI/CD**: reescritura `/api/v1` en Next.js 15, suites Unit/Integration/E2E (Jest, Vitest, Playwright) con gates en GitHub Actions y workflows de entrega por tags preparados (desactivados hasta provisión remota).

### Seguridad
- Autenticación JWT (15 min) en cookie `HttpOnly` (y Bearer explícito) con familias de refresh tokens, rotación atómica y CSRF vinculado a sesión.
- API keys `ak_` almacenadas con HMAC-SHA-256 y pepper versionado; secretos de webhooks cifrados con AES-256-GCM, firma `X-TMS-Signature` versionada y validación SSRF por conexión.
- Remediación de dependencias vulnerables en workspaces y controles de escaneo de secretos y firmas en CI.
