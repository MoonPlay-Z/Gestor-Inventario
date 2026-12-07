# 10 — Inventario / Productos

**Propósito:** CRUD productos, stock, unidades, venta por peso, alertas, métricas.
**Ruta:** `/inventario`. **Rol:** `INVENTARIO`. **Página:** `InventarioPage`.
**Router:** `/api/productos`. **Modelo:** `Producto`. `/visor` reusa precios.

## Endpoints
- `GET /api/productos` (page/limit, `q`,`categoria`,`activo`,`orden`,…; `limite` alias POS).
- `GET /api/productos/:id`. `GET /api/productos/categorias`. `GET /api/productos/next-sku`.
- `GET /api/productos/lookup/:codigo` → `precioUsd/precioVes/tasaBcv` (tasa empresa).
- `POST /api/productos` `{nombre,precioVenta,+sku?,descripcion?,imagenUrl?,unidadMedida?,
  stockActual?,stockMinimo?,costoCompra?,tasaImpuesto?,categoria?,esVentaPorPeso?,
  precioPorKilo?,toleranciaPeso?}` → `formularios/schemas/producto.json`. `201`.
- `PUT /api/productos/:id`. `DELETE /api/productos/:id` (**soft delete** `activo=false`, `204`). 
- `PATCH /api/productos/:id/stock` `{cantidad,operacion,unidadMedida?}`
  → `formularios/schemas/ajuste-stock.json`. (`operacion∈{add,sub,set}` def `set`; resultado ≥0; `aUnidadBase`.)
- `GET /api/productos/metricas`. `GET /api/productos/integridad`. `GET /api/productos/alertas` (`stockMinimo`).

## Validación (backend manda)
`nombre` trim obligatorio. `precioVenta>0`. `costoCompra≥0`. `tasaImpuesto` 0..100.
`stockActual≥0`. `stockMinimo≥0`. `unidadMedida∈UnidadMedida` (16). 
`esVentaPorPeso`→`unidadMedida∈{KILOGRAMO,GRAMO}` + `precioPorKilo>0`.
`toleranciaPeso` 0..100. `sku` `@@unique([empresaId,sku])`; auto `PROD-00001`.
`categoria` def `General`. `activo`. `imagenUrl`. `empresaId`→Usuario.
**SKU auto** `Correlativo 'SKU'` + `GET /next-sku`.
**`UnidadMedida`**: `UNIDAD,KILOGRAMO,GRAMO,LITRO,MILILITRO,METRO,CENTIMETRO,
BULTO,PAQUETE,CAJA,SACO,BOTELLA,LATA,DOCENA,MEDIA_DOCENA`.

## Venta por peso (`06`§1)
`esVentaPorPeso`. **Precio real `precioPorKilo`** (no `precioVenta`). `g`→kg/1000.
`pesoReal`. `toleranciaPeso`. Métrica `COALESCE(NULLIF(precioPorKilo,0),precioVenta)`.
`VisorPreciosPage` `precioVentaReal()`. `aNumero`. `decimal.js`. Stock decimal 4.

## Alertas / roles
Stock `< stockMinimo`. `GET /api/productos/alertas`. `métricas`. `integridad`.
**`INVENTARIO`** + `EMPRESA`. **No** ventas para INVENTARIO. `RoleGuard`.
Escáner `/api/productos/lookup`. `PATCH stock`. `empty/loading/error`. `operacion∈add|sub|set`.
`formatMoneda`. No `<`/`>` sobre raw. `precioVentaReal`. No `NaN`.
