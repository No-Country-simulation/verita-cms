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

## Flujo de trabajo (GitHub Flow)
1. Crear una rama corta desde `main` actualizada: `feat/<tema>`, `fix/<tema>`, `docs/<tema>`, `refactor/<tema>`, `test/<tema>`.
2. Escribir commits con **Conventional Commits** (`type` y `scope` en inglés; descripción y cuerpo en español rioplatense con voseo formal; sin infinitivo, tuteo ni ustedeo):
   - `feat(testimonials): agregá el filtro por categoría en el listado`
   - `fix(auth): corregí la revocación de la familia de refresh tokens`
   - `docs(sad): actualizá el diagrama de contenedores`
   - Tipos válidos: `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`, `perf`, `ci`, `build`.
3. Abrir un PR hacia `main` completando [`.github/pull_request_template.md`](.github/pull_request_template.md).
4. `main` exige PR, rama actualizada, conversaciones resueltas y checks de CI en verde (`verify`, `secret-scan`, `dependency-review`). La entrega por tags está desactivada y separada del merge.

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
