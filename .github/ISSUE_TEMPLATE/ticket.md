---
name: Ticket de spec
about: Parte de una spec. Se crea como subissue de la spec
title: "N.M · "
labels: ticket
assignees: ""
---

<!--
Título: N.M · Verbo en infinitivo + qué. Ej.: 8.2 · Crear la pantalla de registro
N = número de la spec, M = orden del ticket. Si sale de otro ticket ya numerado: 8.1b
Agregá también una label tipo:* y, si aplica, una label area:*.
-->

## Qué se puede demostrar al terminar

Una oración con el resultado visible. Ej.: "Un técnico carga un análisis desde la pantalla y queda en estado Pendiente."

## Alcance

Este ticket atraviesa todas las capas necesarias para que el resultado funcione de punta a punta:

- [ ] Datos: (cambio en el modelo o migración, si hace falta)
- [ ] Backend: (endpoint, servicio o validación)
- [ ] Frontend: (pantalla o componente, si hace falta)
- [ ] Tests: (qué se prueba)

Borrá las capas que este ticket no toca.

## Criterios de aceptación

Cada criterio tiene que fallar hoy y pasar cuando el ticket esté terminado.

- [ ] Dado (situación), cuando (acción), entonces (resultado).
- [ ] Dado..., cuando..., entonces...

## Reglas de negocio

Reglas de la spec que este ticket implementa (ej. RN-02). Cada una necesita su test.

## Contexto para leer

- Spec padre (aparece arriba como issue padre)
- `docs/business_rules.md`
- `docs/roles.md`

## Fuera de este ticket

Lo que queda para otro ticket de la misma spec.

## Definición de terminado

- [ ] Criterios de aceptación cumplidos
- [ ] `npm test` y `npm run lint` en verde
- [ ] `CHANGELOG.md` y `docs/` actualizados si corresponde
- [ ] PR con `Cierra #` este ticket
