# 12 — Ganancias

**Propósito:** rentabilidad. **Ruta:** `/ganancias`, `/ganancias-report`.
**Rol:** `ProtectedRoute`. **Página:** `GananciasPage`, `GananciasReportPage`.
**Router:** `/api/reportes`, `GET /api/dashboard`. **CSS Modules** `*.module.css`.

## Endpoints
`GET /api/reportes/ganancias` (`EMPRESA,SUPER_ADMIN`). `GET /api/reportes/ventas-detalle`.
`GET /api/reportes/inversion`. `GET /api/reportes/productos-top`. `GET /api/reportes/caja`.
`GET /api/reportes/impuestos`. `GET /api/dashboard`. `GET /api/reportes/ventas`.
Filtros `fechaDesde/Hasta`,`periodo`. (mód.11.)

## Cálculo (`AGENTS`,`06`§1) — **no reescribir**
- **Ganancia** = `Σ subtotalLinea` (sin IVA, **USD**, normalizado `tasaCambio` si VES)
  − `Σ ItemFactura.costoUnitarioHistoricoUSD * cantidad`. `costoUnitarioHistoricoUSD`
  **congelado al emitir; NO dividir por `tasaCambio`.** No usar `Producto.costoCompra` actual.
- **Ingresos** `subtotalLinea`. Tarjeta "Ingresos" subtotal sin IVA; aparte **cobrado
  en caja** `getCajaReporte`. **Dinero `decimal.js`.** VES→base tasa empresa.
- Venta por peso `COALESCE(NULLIF(precioPorKilo,0),precioVenta)`. No inventar.
- `formatMoneda`. `formatPorcentaje`. `decimal→string`. `aNumero`. `RoleGuard`.
- `GananciasPage.module.css`. `GananciasReportPage.module.css`. `ResponsiveTables`.
- `empty/loading/error`. Export. `REPORTES`. No `<`/`>` raw. No `parseFloat`.
