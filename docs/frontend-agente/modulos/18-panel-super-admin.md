# 18 — Panel Super Admin

**Propósito:** administración SaaS. **Ruta:** `/admin`, `/activaciones`.
**Rol:** `SUPER_ADMIN_ONLY`. **Página:** `AdminPage`, `ActivacionesPage`.
**Router:** `/api/activaciones`, `/api/v1/b2b`. **Modelos:** `Empresa`,`Usuario`,
`SolicitudActivacion`,`Promocion`,`Noticia`,`AuditLog`. (+mód.20 pago SaaS.)

## `/api/activaciones`
**Bandeja pagos:** `GET /` (`page/limit`,`estado`). `SolicitudActivacion`.
`PUT /:id/aprobar` `{…meses 1-12|lifetime…}` (activa; suma periodo; `notas`,`revisadoPor`).
`PUT /:id/rechazar` **razón obligatoria**. `PUT /:id/activar-manual`. `notas`,`revisadoPor`,`revisadoEn`.
→ `formularios/schemas/aprobar-activacion.json`,`rechazar-activacion.json`,`activar-manual.json`.
**Empresas:** `GET /empresas`. `PUT /empresas/:id/estado {activo}` (**suspensión real:**
`Empresa.activo=false`+owner`activo=false`+`sessionVersion++`). `DELETE /empresas/:id`
(**cascada transaccional** `empresaCascade`; confirmación nombre+`delete`; `AuditLog`
conserva con NULL; `SUPER_ADMIN` no se borra así). `POST /empresas/:id/restaurar`.
`POST /archivados/purgar`. `GET /salud` (drift). 
**Usuarios:** `GET /usuarios`. `PUT /usuarios/:id/reset-password {newPassword}`.
`DELETE /usuarios/:id` (cascada; `usernameConfirmation`+`deleteConfirmation`).
`POST /usuarios/:id/restaurar`. 
**Auditoría:** `GET /auditoria` (page/limit). **`AuditLog`.** 
**Promociones:** `GET/POST/PUT/DELETE /promociones`. **Noticias:** `GET/POST/PUT/DELETE /noticias`.
→ `formularios/schemas/promocion.json`,`noticia.json`.
**`GET /api/auth/metodos-pago`. `POST /api/auth/reportar-pago`.** `/api/v1/b2b/*` `X-Api-Key`.

## Reglas
`SUPER_ADMIN_ONLY`. **No desarrollar sin permiso.** Confirmación fuerte
**no destructiva por accidente**. Borrar empresa/usuario = cascada; confirmación.
`RoleGuard`. `formularios`. `formatMoneda`. `empty/loading/error`.
`subscriptionStatus`. No asumir shapes; verificar router. `AuditLog`.
Migraciones aplicadas. `docs/PLAN-BITACORA-AUDITORIA.md`.
