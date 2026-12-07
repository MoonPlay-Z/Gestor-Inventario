# Módulos

Un archivo por módulo. Cada uno define: **propósito, ruta(s), rol, página actual,
endpoints, formularios (schemas en `../formularios/schemas/`), estados, permisos,
reglas**. Base `/api`. Ver `../05-CONVENCIONES-API.md`, `../06-REGLAS-NEGOCIO.md`,
`../03-ROLES-Y-PERMISOS.md`, `../04-MODELO-DATOS.md`.

| # | Módulo | Archivo | Ruta |
|---|--------|---------|------|
| 01 | Autenticación | [01-autenticacion.md](01-autenticacion.md) | `/login`, `/registro`, `/suscripcion-expirada` |
| 02 | Dashboard | [02-dashboard.md](02-dashboard.md) | `/dashboard` |
| 03 | Punto de venta (POS) | [03-pos.md](03-pos.md) | `/pos` |
| 04 | Ventas / Facturas | [04-ventas-facturas.md](04-ventas-facturas.md) | `/ventas` |
| 05 | Pagos | [05-pagos.md](05-pagos.md) | `/pagos-anulados` + POS/CxC |
| 06 | Cuentas por cobrar (CxC) | [06-cuentas-por-cobrar.md](06-cuentas-por-cobrar.md) | `/cxc`, `/cxc/:id` |
| 07 | Caja | [07-caja.md](07-caja.md) | `/caja` |
| 08 | Cotizaciones | [08-cotizaciones.md](08-cotizaciones.md) | `/cotizaciones` |
| 09 | Clientes | [09-clientes.md](09-clientes.md) | `/clientes` |
| 10 | Inventario / Productos | [10-inventario-productos.md](10-inventario-productos.md) | `/inventario` |
| 11 | Reportes | [11-reportes.md](11-reportes.md) | `/reportes` |
| 12 | Ganancias | [12-ganancias.md](12-ganancias.md) | `/ganancias`, `/ganancias-report` |
| 13 | Tasa de cambio | [13-tasa-dolar.md](13-tasa-dolar.md) | widget + `/api/tasa` |
| 14 | Configuración de empresa | [14-configuracion-empresa.md](14-configuracion-empresa.md) | `/config` |
| 15 | Usuarios y roles | [15-usuarios-roles.md](15-usuarios-roles.md) | `/usuarios` |
| 16 | Fiscal | [16-fiscal.md](16-fiscal.md) | (config + ventas) |
| 17 | Respaldos | [17-respaldos.md](17-respaldos.md) | (config) |
| 18 | Panel Super Admin | [18-panel-super-admin.md](18-panel-super-admin.md) | `/admin`, `/activaciones` |
| 19 | Bitácora / Auditoría | [19-bitacora-auditoria.md](19-bitacora-auditoria.md) | `/bitacora` |
| 20 | Pago SaaS / Activación | [20-pago-saas.md](20-pago-saas.md) | `/pagos-saas`, `/suscripcion-expirada` |
| 21 | Páginas públicas | [21-paginas-publicas.md](21-paginas-publicas.md) | `/`, `/blog`, `/descargar`, `/visor`, legales |
| 22 | App móvil (Capacitor) | [22-app-movil.md](22-app-movil.md) | (misma web + nativo) |

Schemas de formularios: [`../formularios/schemas/`](../formularios/schemas/).
