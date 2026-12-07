# 06 — Cuentas por cobrar (CxC)

**Propósito:** gestión de cobro de ventas financiadas. **Ruta:** `/cxc`, `/cxc/:id`.
**Rol:** `VENTAS` (`EMPRESA` todas; `CAJA` las suyas). **Página:** `CxcPage`,
`CxcDetailPage`. **Router:** `/api/cxc`. **Modelos:** `CuentaPorCobrar`,`GestionCobranza`.

## Endpoints
- `GET /api/cxc` (page/limit, `estado`,`clienteId`,`usuarioId`,`q`,`fecha…`, aging). 
- `GET /api/cxc/resumen`. `GET /api/cxc/cliente/:clienteId`. `GET /api/cxc/export`.
- `GET /api/cxc/:id`. `GET /api/cxc/:id/conversion`. `GET /api/cxc/:id` incl `gestions`,`factura`,`cliente`.
- `POST /api/cxc/:id/pago` `{monto,metodoPago,monedaPago?,referenciaTransaccion?,
  fechaPago?,notas?}` → `formularios/schemas/abono-cxc.json`. No `FINANCIAMIENTO`.
  No sobrepago 0.005. Referencia. `201`.
- `POST /api/cxc/:id/gestion` `{accion,notas}` → `formularios/schemas/gestion-cobranza.json`.
  `accion∈{LLAMADA,CORREO,WHATSAPP,VISITA,OTRO}`. `notas` obligatorias. `ultimaGestion`. `201`.

## Reglas (`06`§5)
**1:1 factura.** Creación exclusiva: `FINANCIAMIENTO`/`cuotasTotales>1`. Contado
no crea. **Montos siempre moneda base.** `montoOriginal`,`montoCobrado`,
`montoPendiente`. `PAID` `<=0`; `PARTIALLY_PAID`; `PENDING`. `lockFactura→lockCuenta`.
**Anular factura→borra CxC. Anular pago→recalcula.** **Recuperación automática**
pago contado anulado por `FRAUDE`/inconsistencia + saldo→**crea CxC**.
**Abono USD→directo; VES→/tasa.** `pagoAUsd`. **0.005.** `Pago` en factura.
**Aging** 0‑30/31‑60/61‑90/90+. `decimal.js`. `formatMoneda`. `RoleGuard`.

## Estados / motivos
CxC `PENDING|PARTIALLY_PAID|PAID`. Factura `PENDING|PARTIALLY_PAID`. `diasVencido`.
Gestión `LLAMADA|CORREO|WHATSAPP|VISITA|OTRO`. `METODOS_PAGO_CXC`.
Motivo anular pago `FRAUDE…` (mód.05) + recuperación `FRAUDE`.
`/pagos-anulados`. `CxcDetail`. `GET /:id/conversion`.
