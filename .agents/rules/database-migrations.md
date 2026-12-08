---
trigger: model_decision
description: "Aplicar al diseñar, revisar o proponer cambios en apps/api/prisma/schema.prisma, migraciones OLTP o migraciones del data warehouse BI."
---

# Reglas de esquema y migraciones

- Nunca modifiques `apps/api/prisma/schema.prisma`, `apps/api/prisma/migrations/`, `apps/api/warehouse/migrations/` ni ejecutes `prisma migrate deploy` o `prisma db push` sin ACK humano explícito.
- Aplicá migraciones zero-downtime (Expand-Migrate-Contract cuando haya cambios incompatibles); columnas nuevas en tablas pobladas deben ser nullable o tener valor por defecto seguro.
- Usá `ON DELETE RESTRICT` o `NO ACTION` por defecto y FKs compuestas `(tenant_id, id)` en relaciones multi-tenant; justificá explícitamente cualquier `ON DELETE CASCADE`.
- No expongas textos de testimonios, autores, IPs, credenciales ni URLs multimedia en vistas `bi_export` ni en el data warehouse.
- Tras aprobar y aplicar un cambio de esquema, actualizá `docs/data_model.md` en el mismo PR.
