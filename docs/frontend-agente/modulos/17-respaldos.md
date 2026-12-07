# 17 — Respaldos (backup)

**Propósito:** exportar/importar todos los datos de la empresa. **Ruta:** dentro `/config`.
**Rol:** `ADMIN_ONLY`. **Router:** `/api/backup`. 

## Endpoints
- `GET /api/backup/export` → JSON completo. (`API.exportarRespaldo`, descarga; `AndroidDownloads`.)
- `POST /api/backup/import {…}` (`API.importarRespaldo`). 

## Reglas
**No tocar producción sin permiso.** **Confirmación fuerte** antes de importar
(**sobrescribe/añade**; transacción; no inventar formato). Export **incluye todo
de la empresa**; no secretos globales. Schema verificar `backend/src/routes/backup.js`.
**Bitácora** no se borra; preserva auditoría. No `DELETE`. `RoleGuard`. `loading/error`.
**Estructura JSON** verificar; `respaldo.json`. No confiar input. `SUPER_ADMIN`
mód.18 purga separado. `docs` bitácora `docs/PLAN-BITACORA-AUDITORIA.md`.
