# Instrucciones específicas de Antigravity

Complementa a `AGENTS.md` (fuente única del proyecto) sin repetir ni contradecir sus reglas.

- Antes de implementar cambios en `apps/api/src/modules/`, `apps/web/src/features/` o `apps/api/prisma/`, generá un plan con `/plan` (o seguí el plan activo en `docs/plans/`) y esperá aprobación.
- Para explorar áreas amplias del repositorio, delegá en el subagente `research` para mantener limpio el contexto principal.
- Antes de abrir un PR con cambios de código, proponé una revisión con `@code-reviewer`.
- Si una corrección de la sesión revela una regla o procedimiento repetible, proponelo con `/learn` en lugar de modificar `.agents/` sin revisión.
- Mantené ramas de vida corta desde `main` con PR directo a `main` (Trunk-Based Development).
