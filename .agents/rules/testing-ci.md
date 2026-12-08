---
trigger: glob
globs: "apps/api/test/**/*.ts, apps/web/src/**/*.test.ts, apps/web/src/**/*.test.tsx, apps/web/e2e/**/*.ts, scripts/testing/**/*.mjs"
description: "Criterios de TDD por riesgo, prohibición de foco/skips/retries y manejo honesto de servicios descartables."
---

# Reglas de testing y CI

- Para lógica nueva o regresiones reproducibles, aplicá TDD (Red funcional por el defecto real → Green mínimo → Refactor).
- Prohibido dejar `.only`, `fit`, `fdescribe`, `skip`, `todo` o `retries` para ocultar flakiness (`scripts/testing/check-results.mjs` los rechaza en CI).
- Toda prueba de integración o E2E usa exclusivamente servicios descartables; nunca apuntes `TEST_*` ni `DATABASE_URL` a una base persistente.
- Reportá siempre dependencias reales vs simuladas y cualquier suite omitida en local como evidencia parcial.
- Consultá `docs/testing.md` para comandos de cobertura (`test:cov`), variables de integración y requisitos del harness Playwright.
