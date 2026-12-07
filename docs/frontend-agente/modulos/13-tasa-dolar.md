# 13 — Tasa de cambio (BCV / tasa por empresa)

**Propósito:** ver/actualizar tasa USD. **Ruta:** widget + alerta en `Layout`.
**Rol:** ver todos; **editar solo `EMPRESA`**. **Componente:** `DolarWidget`,
`AlertaTasaDolar`. **Router:** `/api/tasa`, `/api/config/tasa-*`. **Servicio backend**
`services/tasaDolar.js`, `utils/tasaAPI.js`. 

## Endpoints `/api/tasa` (JWT)
- `GET /api/tasa` `{tasa,modo,fuente,actualizadaEn,empresaId}`. 
- `GET /api/tasa/bcv`. `GET /api/tasa/historico?fecha=YYYY-MM-DD`.
- `POST /api/tasa/actualizar` **EMPRESA** (aplica BCV; **no cambia modo**). 
- `PUT /api/tasa` `{tasaDolar}` (manual; no cambia modo; marca fecha hoy) | `{modo}` (`AUTO|MANUAL`). **EMPRESA**.
- `GET /api/config/tasa-bcv`. `POST /api/config/tasa-dolar/actualizar` **EMPRESA**.
- `GET/PUT /api/config/empresas/:id/config`. Login `empresa.tasaDolar…`.

## `tasaDolarModo`
**`AUTO`** (def): refresco diario **08:00 Venezuela (12:00 UTC)** + refresco perezoso
primer uso/día (`GET /api/config`, `GET /api/config/empresas/:id/config`). Idempotente.
**`MANUAL`**: solo cambia al guardar. **Guardar manual marca `tasaDolarActualizadaEn=now`;
auto no pisa hasta mañana.** Guardar invalida caché 60s. BCV no responde→**última conocida**
(nunca inventar); `bcvHistorico` timeout 8s + backoff 10min. Fecha **Venezuela UTC‑4**
(`fechaEnVenezuela`,`fechaVenezuela.js`). `TASA_DOLAR_AUTO_UPDATE=false` desactiva job.
**Sin default 36.5.** `tasaDolar` nullable. Resolución **empresa→global→BCV**.

## UI
`DolarWidget` (ver `/api/tasa`; **actualizar BCV** `POST /actualizar`; editar mano
`PUT`; toggle `modo`). **Solo `EMPRESA` editable**; resto readonly. `RoleGuard`.
**`AlertaTasaDolar`** modal 1×/día/device/empresa (`localStorage tasaDolarAviso:<empresaId>`);
hoy→confirmación; si no→ofrece actualizar BCV o manual. **No** convertir con
hardcoded. `formatMoneda`. Ver `05`§6, `06`§1. Schema `formularios/schemas/tasa-dolar.json`.
