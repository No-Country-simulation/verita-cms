# Testimonial DW

Migraciones PostgreSQL 18 independientes de Prisma OLTP, en `migrations/`.
El ETL no ejecuta DDL. El migrador requiere `BI_MIGRATION_DATABASE_URL` y `--apply` explícito; registra versión y SHA-256 en `etl.schema_migrations`.

Consultar [arquitectura](../../../docs/sad.md), [reglas de negocio](../../../docs/business_rules.md) y [modelo de datos](../../../docs/data_model.md). Migraciones persistentes e infraestructura requieren ACK humano; las pruebas usan dos PostgreSQL descartables.
