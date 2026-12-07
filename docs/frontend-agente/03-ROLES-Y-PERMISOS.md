# 03 — Roles y permisos

## 1. Roles (`backend` + `frontend/src/components/ui/RoleGuard.jsx`)

`Usuario.rol` (string) ∈ `ROLES`:

| Rol | Quién es | Alcance |
|-----|----------|---------|
| `SUPER_ADMIN` | Dueño de la plataforma SaaS | Todo; `/admin`, `/activaciones`; **exento** `subscriptionGuard`; landing→`/admin`. Gestiona empresas, usuarios, promos, noticias, auditoría, pagos SaaS, purga. |
| `EMPRESA` | Dueño/admin de la empresa | Todo su tenant; `/dashboard`, config, usuarios, roles, tasa, backups, reportes de ganancia; puede anular sin código; cerrar caja de cajeros. |
| `CAJA` | Cajero | Vender, pagos, clientes, caja propia, CxC propia, ver; anular exige **código supervisor**; no admin. |
| `INVENTARIO` | Encargado de inventario | Productos/stock; **no** ventas; no anular. |
| `VISOR` | Solo lectura | Ver precios (`/visor`); sin mutaciones. |

Backend valida rol siempre (`requireRole(...)`); frontend solo oculta UI.
Sub‑usuarios heredan suspensión de `Empresa` padre vía `subscriptionGuard`.

## 2. Grupos (`ROLE_GROUPS`)

```
SUPER_ADMIN_ONLY = [SUPER_ADMIN]
ADMIN_ONLY       = [EMPRESA, SUPER_ADMIN]
VENTAS           = [EMPRESA, CAJA, SUPER_ADMIN]
INVENTARIO       = [EMPRESA, INVENTARIO, SUPER_ADMIN]
VISOR_ONLY       = [EMPRESA, CAJA, INVENTARIO, VISOR, SUPER_ADMIN]
REPORTES         = [EMPRESA, CAJA, SUPER_ADMIN]
ALL              = [SUPER_ADMIN, EMPRESA, CAJA, INVENTARIO, VISOR]
```

Mapeo de rutas (ver `01-ESTRUCTURA-DIRECTORIOS.md` §3): `/pos`,`/ventas`,`/caja`,
`/cotizaciones`,`/clientes`,`/cxc*`,`/pagos-anulados`→`VENTAS`; `/inventario`→`INVENTARIO`;
`/reportes`→`REPORTES`; `/usuarios`,`/config`,`/bitacora`→`ADMIN_ONLY`;
`/admin`,`/activaciones`,`/pruebas/facturas`→`SUPER_ADMIN_ONLY`; `/dashboard`→todos;
`/ganancias*`→`ProtectedRoute`; `/visor`→`VISOR_ONLY`.

## 3. `ProtectedRoute`

```jsx
<ProtectedRoute>…</ProtectedRoute>                       // cualquier usuario autenticado
<ProtectedRoute allowedRoles={ROLE_GROUPS.VENTAS}>…</ProtectedRoute>
```
- Sin token/usuario → `/login`. Sin rol permitido → redirige (no 403 inline).
- `SUPER_ADMIN` landing `/admin`; `EMPRESA` `/dashboard`.
- `/suscripcion-expirada` fuera del layout; `subscriptionGuard` backend protege API.

## 4. `RoleGuard`

```jsx
<RoleGuard roles={['EMPRESA']} fallback={<ReadOnly/>}>…</RoleGuard>
<RoleGuard roles={[…]} invert>…</RoleGuard>
const { rol, is, can } = useRole();
```
Sin `roles` → permite todos. Usar para **mostrar/ocultar** acciones (crear,
editar, anular, config), no como única barrera.

## 5. Acciones sensibles por rol

- **Anular factura** (`PATCH /api/facturas/:id/anular`): `INVENTARIO`/`VISOR`
  → 403. `CAJA` exige `codigoAnulacion === VOID_CODE` (def. `'1234'`).
  `EMPRESA`/`SUPER_ADMIN` sin código. Todos: `confirmacion==='anular'`,
  `motivo`, `descripcion` 10..500.
- **Anular pago** (`PATCH /api/pagos/:id/anular`): `CAJA` exige `codigoAnulacion`
  (`VOID_CODE`). `motivo`, `descripcion` 10..500, `confirmacion==='anular'`.
  `Pago` nunca se borra; `DELETE /api/pagos/:id`→405.
- **Cerrar caja**: `CAJA` cierra la propia; `EMPRESA` cierra la propia o la de
  `usuarioId` (cajero); no cerrar caja ajena sin ser EMPRESA.
- **Config / tasa**: `PUT /api/config/empresas/:id/config`, `POST /api/config`,
  `POST /api/config/tasa-dolar/actualizar`, `POST /api/tasa/actualizar`,
  `PUT /api/tasa` → `EMPRESA`. Tasa sólo editable por `EMPRESA`
  (`DolarWidget` readonly para resto).
- **Usuarios / roles**: `POST/PUT/DELETE /api/usuarios`, `/api/roles*` →
  `EMPRESA`/`SUPER_ADMIN`.
- **Super Admin**: `/api/activaciones/*`, `/api/backup`, promos/noticias,
  `GET /api/roles/permisos`, etc. → `SUPER_ADMIN` (roles backend exactos por ruta).
- **Anular factura** no disponible para `INVENTARIO`/`VISOR`. `VISOR` sin mutaciones.

## 6. Permisos dinámicos (`Rol`, `Permiso`, `RolPermiso`)

- `Rol` por empresa (`empresaId` nullable; global si null). `Permiso` `@@unique([modulo,accion])`.
- `Usuario.rolId` → `Rol`; `rolDinamico`. Rutas `/api/roles` (`GET /permisos`,
  `GET/POST/PUT/DELETE`, create/update/delete `EMPRESA`/`SUPER_ADMIN`).
- Frontend: renderiza según `user.rol` + (si se usa) `rolDinamico.permisos`.
- Roles del sistema (`SUPER_ADMIN/EMPRESA/CAJA/INVENTARIO/VISOR`) son la base;
  los `Rol` dinámicos son adicionales. Backend revalida siempre.

## 7. Suscripción SaaS (`subscriptionGuard`)

- `subscriptionStatus` (`trialing`, `active`, `expired_trial`, `suspended`, …),
  `planType`, `trialEndsAt`, `currentPeriodEnd`. Empresa `activo=false` bloquea.
- `403`/`subscription:expired` → `/suscripcion-expirada`. `SUPER_ADMIN` exento.
- Recuperación: `/pagos-saas` + `POST /api/auth/reportar-pago` (módulo 20) o
  Super Admin aprueba (`/api/activaciones/:id/aprobar`).

## 8. Frontend: regla

**Nunca confíes solo en ocultar UI.** Backend siempre revalida rol + tenancy +
suscripción. `RoleGuard`/`ProtectedRoute` son UX. Nunca pidas `empresaId`.
