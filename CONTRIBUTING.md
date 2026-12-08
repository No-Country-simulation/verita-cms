# Cómo contribuir

Testimonial CMS es un monorepo con npm workspaces (`apps/api` y `apps/web`).

## Entorno de desarrollo
Requisitos: Node.js `24.21.0` (`.node-version`), npm `11.19.0` y Docker Compose.

1. Instalar dependencias respetando el lockfile (no borrar ni editar `package-lock.json` a mano):
   ```bash
   npm ci
   ```
2. Copiar las variables de entorno de ejemplo y completar los valores locales (sin commitear archivos `.env` reales):
   ```bash
   cp .env.example .env
   cp apps/api/.env.example apps/api/.env
   cp apps/web/.env.example apps/web/.env.local
   ```
   - `.env` (raíz): Docker Compose.
   - `apps/api/.env`: NestJS (`DATABASE_URL`, `REDIS_URL`, `JWT_SECRET` ≥ 32 caracteres).
   - `apps/web/.env.local`: Next.js (`NEXT_PUBLIC_API_URL`, `API_BACKEND_ORIGIN`).
3. Preparar la base local descartable y levantar el entorno:
   ```bash
   docker compose up -d postgres redis
   npm run db:generate --workspace @testimonial-cms/api
   npm run db:migrate --workspace @testimonial-cms/api
   npm run db:seed --workspace @testimonial-cms/api
   npm run dev
   ```

## Flujo de trabajo (Trunk-Based Development)
1. `main` es el único trunk siempre integrable y desplegable para demo (sin rama `develop` ni ramas de release permanentes).
2. Crear una rama de vida corta (horas o 1–2 días máximo) desde `main` actualizada: `feat/<ticket>-<tema>`, `fix/<ticket>-<tema>`, `docs/<tema>`, `refactor/<tema>`, `test/<tema>`, `chore/<tema>`. Si una feature es grande, dividirla en PRs chicos (`docs/plans/`) y ocultar lo incompleto detrás de un feature flag.
3. Escribir commits con **Conventional Commits** (`type` y `scope` en inglés; descripción y cuerpo en español rioplatense con voseo formal; sin infinitivo, tuteo ni ustedeo):
   - `feat(testimonials): agregá el filtro por categoría en el listado`
   - `fix(auth): corregí la revocación de la familia de refresh tokens`
   - `docs(sad): actualizá el diagrama de contenedores`
   - Tipos válidos: `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`, `perf`, `ci`, `build`.
4. Abrir un PR chico directo hacia `main` completando [`.github/pull_request_template.md`](.github/pull_request_template.md).
5. `main` exige PR, rama actualizada, conversaciones resueltas y checks de CI en verde (`verify`, `secret-scan`, `dependency-review`).
6. **Estrategia de merge**: usar **`Squash and merge`** por defecto (mantiene `main` lineal con 1 commit atómico y revertible por PR usando título Conventional Commit). Usar `Rebase and merge` solo si la rama tiene 2–3 commits independientes que conviene conservar separados; evitar merge commits. Al mergear, borrar la rama y actualizar local con `git checkout main && git pull --ff-only`.

## Releases (tags anotados `v*`)
El merge a `main` integra código; los releases se disparan manualmente mediante tags anotados SemVer sobre un commit de `main` con CI en verde (ver `.github/workflows/demo-release.yml` y las reglas de tags inmutables en `.github/governance/`):

1. Confirmar que el `HEAD` de `main` tiene CI en verde.
2. Abrir un PR mínimo `chore(release): prepará versión X.Y.Z` moviendo los cambios de `[Sin publicar]` en [CHANGELOG.md](CHANGELOG.md) a `## [X.Y.Z] - AAAA-MM-DD` (y actualizando `version` si aplica) y mergearlo a `main`.
3. Crear y subir el tag anotado desde `main` actualizada:
   ```bash
   git checkout main && git pull --ff-only
   git tag -a vX.Y.Z -m "Release vX.Y.Z"
   git push origin vX.Y.Z
   ```
4. El push del tag `v*` dispara el workflow de release (build inmutable, artefactos y despliegue a demo cuando esté habilitado). Para volver atrás, desplegar un tag anterior conocido.

## Estándares de código
- **TypeScript estricto**: sin `any` injustificados; validación de entradas con Zod (`nestjs-zod` en API y adaptadores de `features/` en web).
- **Formato y lint**: Prettier + ESLint (`npm run lint`, `npm run format`, `npm run typecheck`).
- **Fronteras modulares**:
  - En `apps/api/src/modules/`, importar entre módulos solo desde su `index.ts` público; Prisma vive en repositorios y los errores HTTP se traducen en `ApiExceptionFilter` (RFC 9457 Problem Details).
  - En `apps/web/src/`, `app/` compone rutas y `features/` contiene pantallas, lógica y adaptadores HTTP (sin `fetch` directo en páginas/componentes).
- **Multi-tenant**: toda consulta o escritura sobre recursos de un tenant debe filtrar por `tenant_id`.
- **Seguridad**: nunca commitear credenciales, tokens, datos reales ni claves en el repo.

## Tests y verificación
Antes de abrir un PR, correr desde la raíz:

```bash
npm run db:generate --workspace @testimonial-cms/api
npm run typecheck
npm run lint
npm test
NEXT_PUBLIC_API_URL=/api/v1 API_BACKEND_ORIGIN=http://127.0.0.1:4100 npm run build
```

- Todo cambio de lógica nueva o corrección de regresión incluye tests proporcionales al riesgo.
- Las pruebas de integración contra PostgreSQL, warehouse BI, Redis y los E2E de Playwright requieren servicios descartables; ver [docs/testing.md](docs/testing.md) para comandos completos, cobertura y comportamiento en CI.

## Documentación
Si un cambio modifica una regla de negocio, un rol, la arquitectura, el modelo de datos o la estrategia de pruebas, actualizar el documento correspondiente en `docs/` y la sección `[Sin publicar]` de [CHANGELOG.md](CHANGELOG.md) en el mismo PR.

## Agentes de IA (Antigravity CLI)
- Las instrucciones del proyecto viven en [AGENTS.md](AGENTS.md), las específicas de Antigravity en [GEMINI.md](GEMINI.md) y las reglas/hooks/subagentes en `.agents/`.
- Como los permisos personales de Antigravity CLI viven fuera del repo (`~/.gemini/antigravity-cli/settings.json`), copiá la plantilla recomendada de [docs/antigravity-settings.example.json](docs/antigravity-settings.example.json) y verificá su carga con `/permissions` y `/hooks`.
