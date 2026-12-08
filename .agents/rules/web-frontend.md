---
trigger: glob
globs: "apps/web/src/**/*.ts, apps/web/src/**/*.tsx"
description: "Fronteras App Router vs features, adaptadores HTTP validados con Zod, proxy /api/v1 y accesibilidad."
---

# Reglas de Frontend (`apps/web`)

- `apps/web/src/app/` compone rutas; pantallas, lógica y adaptadores HTTP viven en `apps/web/src/features/`.
- Prohibido invocar `fetch` directamente desde páginas o componentes: usá el cliente HTTP o `useSession().fetchApi` dentro del adaptador de la feature y validá payloads con Zod.
- Conservá el proxy same-origin (`/api/v1` vía `middleware.ts` hacia `API_BACKEND_ORIGIN`) sin exponer secretos en `NEXT_PUBLIC_*`.
- Usá Tailwind CSS 4.3 respetando los tokens HSL existentes y el `ThemeProvider` por clase `.dark`.
- Validá semántica HTML, navegación por teclado y foco (WCAG 2.2 AA).
- Recordá que las pruebas de UI con HTTP simulado no acreditan integración real con API ni sesión persistente.
