# 15 — Usuarios y roles

**Propósito:** gestión de usuarios + roles dinámicos + permisos. **Ruta:** `/usuarios`.
**Rol:** `ADMIN_ONLY`. **Página:** `UsuariosPage`. **Router:** `/api/usuarios`,`/api/roles`.
**Modelos:** `Usuario`,`Rol`,`Permiso`,`RolPermiso`.

## Usuarios `/api/usuarios`
- `GET /api/usuarios` (page/limit, `q`,`rol`,`activo`). 
- `router.use(requireRole('EMPRESA','SUPER_ADMIN'))`. 
- `POST /api/usuarios` `{username,password,nombre,rol}` → `formularios/schemas/usuario.json`.
  `username` trim→lowercase `@unique`. `password` **min 4**. `nombre` obligatorio.
  **`rol` ∈ {CAJA,INVENTARIO,VISOR}** (no `EMPRESA`/`SUPER_ADMIN`). `empresaId`→padre
  (`req.user.id`). `locationLatitude/Longitude` (ambos o ninguno). **EMPRESA/SUPER_ADMIN.**
- `PUT /api/usuarios/:id` `{nombre?, rol?(CAJA|INVENTARIO|VISOR), activo?, password?(min4)}`.
  No `username`. No cambiar cuenta `EMPRESA` principal (salvo self). Target propio o sub‑usuario.
- `DELETE /api/usuarios/:id`. **Soft delete** (no borra físico). **No** auto‑borrarse.
  `activo`. `sessionVersion`. `reset` contraseña (mód.18 admin `/api/activaciones/usuarios/:id/reset-password {newPassword}` min4).
- `ValidationRules.username`,`password`,`required`. No `passwordHash`. No `email`. No `rolId` aquí.
- (Super Admin usuarios: `/api/activaciones/usuarios*` mód.18.)

## Roles `/api/roles`
- `GET /api/roles/permisos`. `GET /api/roles`. 
- `POST /api/roles` `{nombre,descripcion?,permisos?}` → `formularios/schemas/rol.json`.
- `PUT /api/roles/:id`. `DELETE /api/roles/:id`. **EMPRESA/SUPER_ADMIN.**
- `RolPermiso`. `Permiso @@unique([modulo,accion])`. `Usuario.rolId`→`Rol`.
- Roles sistema `SUPER_ADMIN,EMPRESA,CAJA,INVENTARIO,VISOR` + dinámicos.

## Reglas
`ADMIN_ONLY`. Backend revalida. `RoleGuard`. No exponer `passwordHash`/`mfaSecret`.
`sessionVersion` revoca. `mfaEnabled`. Tenancy (`empresaId` padre). `empty/loading/error`.
`PUT` verificar campos router. `permisoIds`; `GET /api/roles/permisos`.
No borrar usuario con datos; FK. `getErrorMessage`. `FormError`. Confirmación delete.
