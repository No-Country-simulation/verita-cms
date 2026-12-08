# Plan: implementación del sistema de documentación
Fecha: 2026-12-07 · Estado: Completado

## Objetivo
Reemplazar la documentación actual (~145 archivos) por un sistema conciso, sin duplicaciones y orientado a "un tema, un lugar", alineado con la guía de documentación del proyecto.

## Contexto que el agente debe leer
- `AGENTS.md`
- `README.md`
- `apps/api/prisma/schema.prisma`
- `scripts/demo/permissions.integration.mjs` y `scripts/demo/statistics-permissions.integration.mjs`

## Decisiones acordadas
1. Mover los 6 archivos `.sql` de `docs/operations/demo/` a `scripts/demo/sql/` y actualizar los dos scripts de integración que los leen.
2. Incluir `docs/testing.md` (por complejidad real de suites y CI) y diferir `docs/deployment.md` hasta el primer despliegue real.
3. Empezar `docs/plans/` limpio con el nuevo `TEMPLATE.md` y eliminar el historial anterior de `docs/plan/` (conservado en Git).
4. Ejecutar en 4 fases con revisión humana entre fases.

## Fases

### Fase 1 — Raíz, `.github/` y Agentes · Estado: Hecha
- [x] Crear `docs/plans/TEMPLATE.md` y este plan
- [x] Reescribir `README.md` y crear `CONTRIBUTING.md`, `CHANGELOG.md` y `LICENSE`
- [x] Reescribir `AGENTS.md` (< 150 líneas) y crear `CLAUDE.md` y `.github/copilot-instructions.md`
- [x] Actualizar `.github/pull_request_template.md` y crear `.github/ISSUE_TEMPLATE/` (`bug_report.md`, `feature_request.md`)
Criterio: todos los archivos de raíz y `.github/` existen, `AGENTS.md` tiene menos de 150 líneas y no contiene secretos ni duplicaciones.

### Fase 2 — Documentación de negocio · Estado: Hecha
- [x] Crear `docs/prd.md` consolidando producto, alcance real (CMS, Webhooks, API pública, BI, Billing), historias de usuario con criterios de aceptación y RNFs
- [x] Crear `docs/roles.md` con roles reales, matriz de permisos por acción y reglas especiales multi-tenant
- [x] Consolidar `docs/business_rules.md` con invariantes por entidad, IDs claros y origen
- [x] Crear `docs/roadmap.md` (Ahora / Próximo / Más adelante)
Criterio: negocio cubierto sin solapamiento entre los cuatro documentos y alineado con el código actual.

### Fase 3 — Documentación técnica y ADRs · Estado: Hecha
- [x] Crear `docs/sad.md` (arc42 reducido en 7 secciones + C4 niveles 1 y 2 en Mermaid)
- [x] Crear `docs/data_model.md` (diagramas ER OLTP/DW, diccionario alineado con `schema.prisma`, políticas referenciales y datos sensibles)
- [x] Consolidar `docs/testing.md` (estrategia Unit/Integration/E2E, servicios descartables y gates de CI)
- [x] Crear `docs/adr/0000-template.md` y revisar encabezados/enlaces de ADRs `0001`–`0004` sin renumerar
Criterio: arquitectura, modelo de datos y testing coinciden con el runtime y las migraciones vigentes.

### Fase 4 — Limpieza, migración de SQL y consistencia · Estado: Hecha
- [x] Mover los 6 `.sql` de `docs/operations/demo/` a `scripts/demo/sql/` y actualizar `scripts/demo/*.integration.mjs`
- [x] Actualizar `.agents/rules/RULES.md`, `.agents/prompts/*.md` y READMEs internos (`apps/api/warehouse/README.md`, `apps/web/src/tests/e2e/README.md`)
- [x] Eliminar `llm.txt` y las carpetas reemplazadas (`docs/product/`, `docs/domain/`, `docs/technical/`, `docs/collaboration/`, `docs/community/`, `docs/governance/`, `docs/modules/`, `docs/operations/`, `docs/plan/`)
- [x] Verificar enlaces internos rotos, formato/lint y tests afectados
Criterio: `docs/` contiene solo el nuevo sistema, no quedan referencias rotas a rutas eliminadas y las verificaciones pasan.

## Notas de revisión
- Fase 1: aprobada sin cambios.
- Fase 2: aprobada sin cambios; al contrastar reglas contra el código real se corrigió la fórmula de scoring (`ScoringService`) y la máquina de estados (`VALID_TRANSITIONS`) respecto a la documentación anterior.
- Fase 3: aprobada sin cambios; al verificar las migraciones SQL reales se corrigieron las políticas `ON DELETE CASCADE` documentadas (solo 3 relaciones usan CASCADE en todo OLTP+DW) y se conservaron intactos los ADRs aceptados `0001`–`0004`.
- Fase 4: aprobada; 0 enlaces internos rotos, sintaxis verificada en scripts actualizados y 58/58 pruebas nativas sin `node_modules` aprobadas (`typecheck`/`lint`/`npm test` pendientes de correr en entorno con `npm ci` o CI). Plan archivado en `docs/plans/archivo/`.
