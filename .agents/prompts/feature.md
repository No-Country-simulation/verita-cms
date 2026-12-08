# Prompt Template: Nueva Feature (HITL)
# Código: SKL-PRO-001 — Nivel 2, Arsenal Táctico
# Uso: Copiar y completar los campos entre < > antes de enviar al agente

---

## Template

```
Contexto del Proyecto:
- Leer: AGENTS.md (fronteras operativas y comandos)
- Leer: docs/sad.md (restricciones arquitectónicas)
- Leer: docs/business_rules.md (invariantes de negocio aplicables)
- Leer: docs/roles.md (matriz de roles y permisos)
- Leer: docs/plans/<FECHA>_<NOMBRE-FEATURE>.md (plan activo por fases)

Skill a aplicar:
- .agents/skills/<NOMBRE-SKILL>/SKILL.md

Tarea:
Ejecuta ÚNICAMENTE la Fase <N> del plan docs/plans/<FECHA>_<NOMBRE-FEATURE>.md.

Módulos afectados:
- apps/api/src/modules/<módulo>/
- apps/web/src/features/<feature>/

Restricciones críticas:
1. Mantener aislamiento multi-tenant (filtrar por tenant_id)
2. TypeScript strict mode obligatorio
3. Todo endpoint nuevo requiere DTO con validación Zod
4. Al finalizar: proponer commit en formato Conventional Commits y DETENERSE

Al completar la fase, mostrar:
1. Resumen de cambios realizados
2. Commit propuesto: `<tipo>(<ámbito>): <descripción>`
3. Esperar ACK humano
```

---

## Ejemplo de Uso

```
Contexto del Proyecto:
- Leer: AGENTS.md
- Leer: docs/sad.md
- Leer: docs/business_rules.md
- Leer: docs/roles.md
- Leer: docs/plans/2026-12-07_moderacion-bulk.md

Skill a aplicar:
- .agents/skills/node-next-api-engineering/SKILL.md

Tarea:
Ejecuta ÚNICAMENTE la Fase 2 del plan docs/plans/2026-12-07_moderacion-bulk.md.

Módulos afectados:
- apps/api/src/modules/testimonials/
- apps/web/src/features/testimonials/

Restricciones críticas:
1. Mantener aislamiento multi-tenant (filtrar por tenant_id)
2. TypeScript strict mode obligatorio
3. Todo endpoint nuevo requiere DTO con validación Zod
4. Al finalizar: proponer commit en formato Conventional Commits y DETENERSE

Al completar la fase, mostrar:
1. Resumen de cambios realizados
2. Commit propuesto: `feat(api): add bulk moderation endpoint for testimonials`
3. Esperar ACK humano
```
