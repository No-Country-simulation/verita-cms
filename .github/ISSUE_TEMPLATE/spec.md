---
name: Spec
about: Especificación de una funcionalidad que se divide en tickets
title: "Spec N: "
labels: spec
assignees: ""
---

## Resumen

Qué se construye y por qué, en dos o tres oraciones.

## Problema

Qué no se puede hacer hoy, a quién afecta y cómo se resuelve ahora.

## Historias de usuario

| ID | Como... | Quiero... | Para... |
|---|---|---|---|
| HU-01 | (rol) | (acción) | (beneficio) |
| HU-02 | (rol) | (acción) | (beneficio) |

Si la historia ya está en `docs/prd.md`, usá el mismo ID.

## Criterios de aceptación de la spec

Qué tiene que ser cierto cuando todos los tickets estén terminados.

- Dado (situación), cuando (acción), entonces (resultado).

## Reglas de negocio y roles

- Reglas que aplican: (ej. RN-01, RN-02 de `docs/business_rules.md`)
- Reglas nuevas: (si aparecen, se agregan a `docs/business_rules.md` en el primer ticket)
- Roles que intervienen: (de `docs/roles.md`)

## Decisiones de implementación

Decisiones ya tomadas sobre cómo construirlo: módulos que cambian, contratos de API, cambios en el modelo de datos. Sin rutas de archivos ni números de línea.

Si alguna decisión es costosa de revertir, va además en un ADR (`docs/adr/`).

## Decisiones de testing

Dónde y cómo se prueba: qué se testea con unitarios, qué con integración y qué se mockea.

## Fuera de alcance

Lo que se decidió no hacer en esta spec.

- (ítem)

## Preguntas abiertas

Lo que todavía no está decidido. Si queda algo acá, la spec no está lista para dividirse en tickets.

## Tickets

Los tickets se crean como subissues de esta spec y GitHub los lista acá abajo con su avance.
Se titulan `N.M · Verbo en infinitivo + qué`, donde N es el número de esta spec y M el orden del ticket.
