# 19 — Bitácora / Auditoría

**Propósito:** registro inmutable de acciones. **Ruta:** `/bitacora`. **Rol:** `ADMIN_ONLY`.
**Página:** `BitacoraPage`. **Router:** `/api/bitacora`. **Modelo:** `AuditLog`.
**Docs:** `docs/PLAN-BITACORA-AUDITORIA.md`, `docs/bitacora.md`.

## Endpoints
- `GET /api/bitacora` (page/limit; `accion`,`entidad`,`usuarioId`,`empresaId`,`fechaDesde/Hasta`,`q`).
- `GET /api/bitacora/integridad`. `GET /api/activaciones/auditoria` (mód.18, SUPER_ADMIN).
- `API.getBitacora`,`getBitacoraIntegridad`. 
- Bitácora **append‑only**; `registrarBitacora`. `auditoriaHttp`. `contextoBitacora`.
  **No** `POST/PUT/DELETE`. `AuditLog` `datosAnteriores/datosNuevos Json`. `ip`,`userAgent`.
- **Base separada** `AUDIT_DATABASE_URL` (Neon prod); schema `backend/prisma/auditoria/`;
  cliente `npm run db:auditoria:generate`; `npm run db:auditoria:deploy`;
  dev `backend/prisma/auditoria/bitacora.db` + `npm run db:auditoria:sqlite:push`.
  `AuditLog.empresaId/usuarioId` nullable (`SetNull`; conserva histórico al borrar).
  **No tocar producción sin permiso.** `GET /integridad`. `RoleGuard`. `formatDate`.
  `empty/loading/error`. No inventar. `ResponsiveTables`. `Paginación`.
