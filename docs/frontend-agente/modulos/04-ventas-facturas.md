# 04 — Ventas / Facturas

**Propósito:** listado/detalle de facturas, recibo, anulación. **Ruta:** `/ventas`.
**Rol:** `VENTAS`. **Página:** `VentasPage`, `ReceiptModal`.
**Router:** `/api/facturas`, `/api/pagos`, `/api/fiscal`, `/api/pagos/anulados`.

## Endpoints
- `GET /api/facturas` (page/limit, `q`,`estado`,`clienteId`,`fechaDesde/Hasta`,`moneda`,`usuarioId`).
- `GET /api/facturas/:id` (+`items`,`pagos`,`cliente`,`totalUSD`,`totalVES`,`totalPagado`,`balance`).
- `POST /api/facturas` (mód.03; `formularios/schemas/factura.json`).
- `PATCH /api/facturas/:id/anular` `{confirmacion:'anular',motivo,descripcion,codigoAnulacion?}`
  → `formularios/schemas/anular-factura.json`.
- `GET /api/pagos?facturaId`, `POST /api/pagos` (mód.05). `PATCH /api/pagos/:id/anular`.
- `POST /api/fiscal/imprimir/:facturaId` (mód.16).
- `/api/facturas-pruebas` (SUPER_ADMIN dev; no es producción).

## Anulación de factura (regla dura `06`§4)
`INVENTARIO`/`VISOR`→403. **`CAJA`→`codigoAnulacion==VOID_CODE`.**
`confirmacion==='anular'`. `motivo` (`MOTIVOS_ANULACION_FACTURA`:
`ERROR_DIGITACION,DEVOLUCION_MERCANCIA,ERROR_PRECIO_TASA,CLIENTE_DESISTIO,
FRAUDE_INCONSISTENCIA,CAMBIO_PRODUCTO,DUPLICADO,OTRO`). `descripcion` 10..500.
`estado=VOIDED`. Restaura stock. Anula pagos. **Borra CxC.** `tasaAnulacion`.
`MOTIVOS_ANULACION_FACTURA` frontend `constants/anulacionesFactura.js`.
Modal confirmación; **nunca** borrar. Historial justificación. `RoleGuard`.

## Estados factura
`PENDING|PAID|PARTIALLY_PAID|VOIDED`. `cuotasTotales`. `moneda`. `tasaCambio`
(solo `VES` real). `requestId`. `numeroFactura`. Pagos `ACTIVO|ANULADO`.
CxC `PENDING|PARTIALLY_PAID|PAID`. `totalUSD/totalVES`.

## Reglas
`decimal.js`. `formatMoneda`. Tasa `tasaAPI` no `tasaCambio` si no `VES`.
CxC auto en financiada. Anular pago→recalcula (mód.05). `RoleGuard`.
`MOTIVOS_ANULACION_*`, `DESCRIPCION_*_MIN/MAX`, `CONFIRMACION='anular'`.
