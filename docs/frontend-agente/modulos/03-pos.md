# 03 — Punto de venta (POS)

**Propósito:** emisión rápida de ventas. **Ruta:** `/pos`. **Rol:** `VENTAS`.
**Página:** `PosPage`, escáner `components/scanner`, `ReceiptModal`, `CierreTurnoModal`.
**Router:** `POST /api/facturas`, `GET /api/productos`, `GET /api/clientes`,
`GET /api/caja`, `GET /api/config`, `/api/tasa`, `GET /api/productos/lookup/:codigo`,
`GET /api/productos/next-sku`, outbox `services/outbox`.

## Requisitos previos
**Caja abierta** (`GET /api/caja/status`; `POST /api/caja/open`; `CierreTurnoModal`).
Tasa empresa configurada. Productos `activo`. Cliente misma empresa (o cliente por defecto).

## Carrito / ítem (ver `formularios/schemas/item-factura.json`, `factura.json`)
`productoId`, `cantidad>0`, `unidadMedida`, `pesoReal?`, venta por peso
(`esVentaPorPeso`→`precioPorKilo`, `g`→kg/1000), `precioUnitario` (no confiar),
`tasaImpuesto`. Cálculo: `subtotalLinea`, `impuestoLinea`, `totalLinea`. Ver `06`.
Escáner SKU/`lookup/:codigo`. Búsqueda `GET /api/productos?q`. `next-sku`.

## Emisión `POST /api/facturas`
`{clienteId, items, fechaVencimiento, metodoPago, referenciaTransaccion?,
cuotas(1|2|3|4), moneda(USD|EUR|VES), monedaPago?, observaciones?, requestId}`.
**`requestId` idempotente + anti doble‑submit.** `tasaCambio` cliente **ignorado**.
Contado→`PAID`+`Pago`; financiada→`PENDING`+CxC. Stock atómico. **Caja abierta.**
Método pago + referencia según catálogo. Ver `formularios/schemas/factura.json`,
`pago.json`. `06-REGLAS-NEGOCIO.md`.

## Cobro
`METODOS_PAGO_POS` (10). `requiereReferencia`. `FINANCIAMIENTO`→CxC. Moneda pago
USD/VES; tasa empresa. Tolerancia 0.005. Switch base/exhibición (`localStorage`
por empresa). `ReceiptModal`. Fiscal imprimir (mód.16).

## Estados / móvil / offline
`loading|error`. `empty carrito`. `submitting`. `caja OPEN`. `requestId`. POS
móvil `.pos-mobile-bar`, escáner, safe‑area, sin scroll horizontal. **Outbox
offline** `services/outbox`; `ActualizarApk` no avisa con ventas pendientes.
`/pos` excluido de aviso de actualización. Ver `22-app-movil.md`.

## Reglas
Patrón canónico `06`. `decimal.js`. No confiar en backend. `VENTAS`. No facturar
sin caja. No `tasaCambio` manual. No sobrepago (0.005). No borrar pago.
