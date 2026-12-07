# 08 — Cotizaciones

**Propósito:** presupuestos no facturados + conversión a factura. **Ruta:** `/cotizaciones`.
**Rol:** `VENTAS`. **Página:** `CotizacionesPage`. **Router:** `/api/cotizaciones`.
**Modelos:** `Cotizacion`,`ItemCotizacion`.

## Endpoints
- `GET /api/cotizaciones` (page/limit, `q`,`estado`,`clienteId`,`fecha…`).
- `GET /api/cotizaciones/:id` (+`items`,`cliente`).
- `POST /api/cotizaciones` `{clienteId,items,fechaValidez,moneda?,observaciones?,…}`
  → `formularios/schemas/cotizacion.json`. Cliente misma empresa. `numero`. Tasa empresa.
  `subtotal/impuestoTotal/total`. `201`.
- `POST /api/cotizaciones/:id/convert` → crea `Factura` + `facturaId`,`estado`.
  Transaccional. **Facturación requiere caja abierta** (mód.03). `facturaId@unique`.

## Ítem (`ItemCotizacion`)
`productoId?`, `descripcion`, `cantidad Int>0`, `precioUnitario`, `totalLinea`.
**Cantidad entera** (no decimal, a diferencia de `ItemFactura`). `totalLinea=precio*cantidad`.
Ver `formularios/schemas/item-cotizacion.json` si existe; sino verificar router.

## Estados / Reglas
`PENDING|CONVERTED|…` (verificar). `fechaValidez`. `moneda`. `facturaId`.
`numero`. `subtotalLinea`→`total`. `decimal.js`. `formatMoneda`. `VENTAS`.
Conversión no duplica; `facturaId`. Caja abierta al convertir. `RoleGuard`.
`04-MODELO-DATOS.md` `Cotizacion`. No confiar `tasaCambio`. Tasa `tasaAPI`.
