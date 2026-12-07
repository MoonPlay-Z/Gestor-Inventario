# 11 — Reportes

**Propósito:** reportes de ventas, caja, impuestos, inventario. **Ruta:** `/reportes`.
**Rol:** `REPORTES` (`EMPRESA,CAJA,SUPER_ADMIN`; algunos solo `EMPRESA,SUPER_ADMIN`).
**Página:** `ReportesPage`, `components/reportes`. **Router:** `/api/reportes`.

## Endpoints (`backend/src/routes/reportes.js`, base `/api/reportes`)
- `GET /ventas` (`EMPRESA,CAJA,SUPER_ADMIN`). `GET /ventas-detalle`. `GET /impuestos` (`EMPRESA,SUPER_ADMIN`).
- `GET /ganancias` (`EMPRESA,SUPER_ADMIN`) (mód.12). `GET /inversion` (`EMPRESA,SUPER_ADMIN`).
- `GET /productos-top`, `GET /clientes-top`. `GET /caja` (`EMPRESA,CAJA,SUPER_ADMIN`).
- Filtros `fechaDesde/fechaHasta`, `periodo`, `page/limit`, `q`, `moneda`. 
- `GET /api/dashboard`. **`/ganancias*`** mód.12. `GET /api/cxc/export`. `GET /api/backup/export`.
- `API.getReportes*`. `tsFrag/monthTrunc`, `$queryRaw`, `Promise.all`. `formatMoneda`.

## Reglas de cálculo (`AGENTS`,`06`)
**Moneda base + exhibición.** VES→base con **tasa empresa** (`tasaAPI`); no
`factura.tasaCambio` si no VES. **Raw SQL** normaliza VES. **Ingresos** subtotal
sin IVA + aparte cobrado caja. **Ganancia** `costoUnitarioHistoricoUSD` (no /tasa;
no `Producto.costoCompra` actual). Venta por peso `COALESCE(NULLIF(precioPorKilo,0),precioVenta)`.
**Dinero `decimal.js`.** No `NaN`. `decimal→string`. **Agregaciones** no cargar
tablas completas. **Aging** CxC. `formatMoneda`. `RoleGuard`. `REPORTES`.
Roles finos por endpoint. No inventar. `empty/loading/error`. `ResponsiveTables`.
`utils/reportes.js`. Exportación CSV (`AndroidDownloads`). `formatDate`.
