# 05 — Pagos

**Propósito:** registrar pagos/abonos y anular pagos. **Ruta:** `/pagos-anulados`
+ integrado POS/Ventas/CxC. **Rol:** `VENTAS`. **Página:** `PagosAnuladosPage`,
`ReceiptModal`. **Router:** `/api/pagos`. **Catálogo:** `constants/metodosPago.js`.

## Endpoints
- `GET /api/pagos?facturaId` (+page/limit, `estado`).
- `GET /api/pagos/anulados` (page/limit, `motivo`,`fecha…`,`q`). `GET /pagos-anulados`.
- `POST /api/pagos` `{facturaId,monto,metodoPago,monedaPago?,referenciaTransaccion?,
  fechaPago?,notas?}` → `formularios/schemas/pago.json`. No `FINANCIAMIENTO`. No `VOIDED`.
  No `PAID`. No sobrepago (0.005). Referencia si aplica. `tasaBCV` fecha. Recalcula. `201`.
- `PATCH /api/pagos/:id/anular` `{motivo,descripcion,confirmacion:'anular',codigoAnulacion?}`
  → `formularios/schemas/anular-pago.json`. `CAJA→codigoAnulacion==VOID_CODE`.
  `motivo∈{FRAUDE,ERROR_MONTO,COBRO_DUPLICADO,DEVOLUCION,OTRO}`. `descripcion` 10..500.
  **Nunca borra.** Recalcula CxC/factura atómico. `yaAnulado` seguro.
- `DELETE /api/pagos/:id`→**405**. `POST /api/pagos/backfill-tasa-bcv` (admin).

## Métodos pago (10 + heredados)
`TARJETA_DEBITO,TARJETA_CREDITO,EFECTIVO_VES,TRANSFERENCIA,PAGO_MOVIL,BIOPAGO,
BINANCE,EFECTIVO_USD,CASHEA,FINANCIAMIENTO`; `CASH,BANK_TRANSFER,CREDIT_CARD,
MOBILE_PAYMENT`. `METODOS_PAGO_POS`,`METODOS_PAGO_CXC`,`METODOS_PAGO_LABEL`,
`getMetodoPagoLabel`,`requiereReferencia`,`esFinanciamiento`. **Referencia**
tarjetas/transferencia/pago móvil/biopago/binance/cashea. `monedaPago USD|EUR|VES`.

## Anulación (regla dura `06`§4)
Lógica. `estado=ANULADO`. `motivo`,`descripcion`,`anuladoPor`,`fechaAnulacion`.
`confirmacion==='anular'`. `DESCRIPCION_MIN/MAX 10/500`. `MOTIVOS_ANULACION_PAGO`
`constants/pagos.js`. `CONFIRMACION_ANULACION='anular'`. `ESTADOS_PAGO`.
**Recuperación CxC fraude** (mód.06). `CAJA` código supervisor. `VISOR` no.
Historial `/pagos-anulados`, `CxcDetail`, `Ventas`. `RoleGuard`.

## Moneda (`06`§1,`05`§6)
`monto>0`. Normalizar a moneda factura/base con `tasaAPI`. **No** `tasaCambio`
si factura USD. `MONEDAS_PAGO`. **0.005 USD** cap. CxC base. `tasaBCV`.
`lockFactura→lockCuenta`. `decimal.js`. No `DELETE`. `getMetodoPagoLabel`.
