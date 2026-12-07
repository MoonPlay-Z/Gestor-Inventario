# 09 — Clientes

**Propósito:** CRUD de clientes. **Ruta:** `/clientes`. **Rol:** `VENTAS`.
**Página:** `ClientesPage`. **Router:** `/api/clientes`. **Modelo:** `Cliente`.

## Endpoints
- `GET /api/clientes` (page/limit, `q`,`search`,`orderBy`,`order`; `page/limit` canónico; `paginatedResponse`).
- `GET /api/clientes/buscar?q&limit`. `GET /api/clientes/:id`. (`API.getAllClientes`.)
- `POST /api/clientes` `{razonSocial,rifCedula,direccion?,telefono?,correo?}`
  → `formularios/schemas/cliente.json`. `201`.
- `PUT /api/clientes/:id`. `DELETE /api/clientes/:id` (**físico**, `204`; `409` si tiene facturas→anular antes).
- POS usa `GET /api/clientes`, `/api/clientes/buscar`, `getAllClientes`. CxC `GET /api/cxc/cliente/:clienteId`.

## Validación (backend manda)
`razonSocial` trim obligatoria. `rifCedula` trim obligatorio; regex backend
`/^[a-zA-Z0-9-.]{4,20}$/` (uppercased). **`@@unique([empresaId,rifCedula])`**
no duplicar por empresa. `correo` email→lowercase. `direccion/telefono?`.
`empresaId` del JWT (no manual). `empresa`→**Usuario** no `Empresa`.
**`ValidationRules.rif` frontend es más estricto**; no bloquear lo que backend acepta.
`ValidationRules.email`,`phone`,`required`. `FieldError`. `FormError`.

## Reglas
`VENTAS`. Tenancy. `RoleGuard`. `empty/loading/error`. No borrar cliente con facturas: `409` "No se puede eliminar… Anule las facturas antes de eliminar el cliente."; mostrar. `formatMoneda`. Buscar escáner POS.
No `empresaId` del usuario. `PUT` parcial verificar router. `getErrorMessage`.
