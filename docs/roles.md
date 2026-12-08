# Roles y permisos

Define quién puede ejecutar cada acción en Testimonial CMS. Backend hace cumplir estas reglas mediante `JwtAuthGuard`, `RolesGuard`, `ApiKeyGuard`, `BillingOperatorGuard` y validaciones de servicio; Frontend las usa únicamente para mostrar u ocultar opciones.

## Roles

| Rol | Quién es | Cómo obtiene el rol |
|---|---|---|
| **Admin** | Administrador de una empresa (tenant) | Al registrar un tenant (`POST /auth/register-admin`) o asignado por otro admin de su tenant |
| **Editor** | Moderador/operador de contenido del tenant | Alta por un admin del mismo tenant (`POST /users`) |
| **Operador Billing** | Operador global de la plataforma SaaS | Alta/baja exclusivamente por CLI de operación mediante UUID de usuario (nunca desde `/users`) |
| **Cliente API** | Integrador o sitio externo autenticado | Credencial `ak_` emitida por un admin del tenant |
| **Visitante** | Usuario final anónimo | Sin autenticación (acceso por slug público del tenant) |

## Matriz de permisos

| Acción | Admin | Editor | Operador Billing | Cliente API | Visitante |
|---|:-:|:-:|:-:|:-:|:-:|
| Consultar datos y configuración del propio tenant | ✓ | ✓ | | | |
| Actualizar configuración del tenant y logo de empresa | ✓ | | | | |
| Gestionar usuarios y asignar roles del tenant | ✓ | | | | |
| Crear testimonio interno (borrador) | ✓ | ✓ | | | |
| Enviar testimonio desde formulario público | | | | | ✓ |
| Editar testimonio propio no publicado | ✓ | ✓ | | | |
| Editar testimonio no publicado de otro usuario | ✓ | | | | |
| Enviar a moderación, aprobar, rechazar y publicar testimonio | ✓ | ✓ | | | |
| Eliminar testimonio propio | ✓ | ✓ | | | |
| Eliminar testimonio de otro usuario | ✓ | | | | |
| Adjuntar imagen o video a testimonio no publicado | ✓ | ✓ | | | |
| Gestionar categorías y etiquetas del tenant | ✓ | ✓ | | | |
| Consultar testimonios publicados del tenant | ✓ | ✓ | | ✓ | ✓ |
| Registrar eventos de analítica (`view`, `click`, `play`) | ✓ | ✓ | | ✓ | ✓ |
| Consultar métricas de analítica del tenant | ✓ | ✓ | | | |
| Gestionar webhooks y reenviar entregas `dead` | ✓ | | | | |
| Crear, rotar y revocar API keys | ✓ | | | | |
| Activar o desactivar feature flags del tenant | ✓ | | | | |
| Consultar dashboards, runs, solicitudes y estadísticas BI | ✓ | ✓ | | | |
| Configurar programación BI, solicitar/cancelar cargas y ver auditoría BI | ✓ | | | | |
| Consultar capacidades y entitlements de billing propios | ✓ | ✓ | | | |
| Consultar resumen/catálogo billing, iniciar trial y gestionar suscripción del tenant | ✓ | | | | |
| Administrar catálogo global (planes, versiones, precios, cuentas) y operar replay billing | | | ✓ | | |

## Reglas especiales

- **Aislamiento multi-tenant estricto**: `Admin`, `Editor` y `Cliente API` operan únicamente sobre recursos de su propio `tenant_id`, resuelto desde el token o API key verificados (nunca desde el body o query). Acceder a recursos de otro tenant responde `404` o `403`.
- **Propiedad de testimonios para Editores**: un `Editor` solo puede editar o eliminar testimonios donde `createdById` coincide con su propio `userId`. Sí puede moderar (aprobar, rechazar, publicar) cualquier testimonio pendiente de su tenant, incluidos los propios y los enviados anónimamente.
- **Inmutabilidad de publicados**: ni `Admin` ni `Editor` pueden editar contenido o medios de un testimonio en estado `published` (solo se puede rechazar o eliminar).
- **Operador Billing independiente**: la membresía de `Operador Billing` se verifica contra la base de datos en cada solicitud (usuario activo, tenant activo y membresía no revocada), nunca solo por un claim JWT. Un `Admin` de tenant no puede modificar ni eliminar usuarios que tengan historial como operador global.
- **Formulario público condicional**: un `Visitante` solo puede enviar testimonios cuando `tenant.isPublicFormEnabled` está activo y dentro de las cuotas de rate limiting.
- **Modo solo lectura por facturación**: cuando el control comercial está encendido y el tenant queda sin cobertura vigente (sin período pago, prueba ni gracia), las mutaciones del CMS quedan bloqueadas incluso para `Admin` y `Editor`, pero se conservan la lectura histórica, las galerías publicadas, la sesión, la revocación de credenciales y las rutas de facturación.
- **Autenticación por cookie vs Bearer**: las mutaciones iniciadas desde navegador con sesión en cookie `HttpOnly` exigen validación de `Origin` y token CSRF vinculado a la sesión.
