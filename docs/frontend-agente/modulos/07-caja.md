# 07 — Caja

**Propósito:** apertura/cierre de turno, arqueo, historial. **Ruta:** `/caja`.
**Rol:** `VENTAS`. **Página:** `CajaPage`, `CierreTurnoModal`, `CashRegisterReport`.
**Router:** `/api/caja`, `/api/reportes/caja`, `/api/fiscal`. **Modelo:** `CierreCaja`.

## Endpoints
- `GET /api/caja/status`. `GET /api/caja` (historial, page/limit).
- `POST /api/caja/open` `{montoInicialUSD|montoInicial, montoInicialVES?, observaciones?}`
  → `formularios/schemas/abrir-caja.json`. ≥0. `CAJA_YA_ABIERTA`. `arqueoDetalle {fondoInicial{USD,VES}}`. `201`.
- `GET /api/caja/preview?usuarioId`. 
- `POST /api/caja/close` `{montoFinal?, observaciones?, usuarioId?, arqueoDetalle?}`
  → `formularios/schemas/cerrar-caja.json`. ≥0. `arqueoDetalle`. `CAJA→propia; EMPRESA→propia|usuarioId`.
- `GET /api/reportes/caja`. `POST /api/fiscal/reporte-z` (mód.16).
- `CierreTurnoModal`, `CashRegisterReport`.

## Cálculo / desglose (`06`§6)
Una `OPEN` por usuario. Facturar requiere `OPEN`. `montoInicial`. `montoFinal`.
**`ingresosEfectivo`/`ingresosBanco` USD + `ingresosEfectivoVES`/`ingresosBancoVES`
Bs (nullable).** `buildPagosTurnoSql`. `tasaCambioEfectiva`. VES sobre factura USD
→ **tasa vigente** (no `tasaCambio=1`). `arqueoDetalle` string JSON. **Sin inventar:**
sin arqueo→NULL. `GET /api/caja/preview`. `OPEN→CLOSED`.
Backfill `backend/scripts/backfill-cierre-caja-monedas.js`. `decimal.js`.

## Estados / Reglas
`OPEN|CLOSED`. `montoInicial*`,`montoFinal`. `observaciones`. `VENTAS`.
No abrir si `OPEN`. No cerrar ajena (salvo EMPRESA). Confirmación cierre.
`formatMoneda`. `RoleGuard`. **Caja abierta** bloquea facturar (mód.03/04).
