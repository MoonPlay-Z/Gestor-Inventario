# 02 — Dashboard

**Propósito:** resumen operativo (ventas, pagos, CxC, stock, tasa, caja).
**Ruta:** `/dashboard`. **Rol:** todos (`ProtectedRoute`, dentro `Layout`).
**Página:** `DashboardPage`, `components/dashboard/*`, `components/widgets/*`.
**Router:** `GET /api/dashboard?periodo=`.

## Endpoints
`GET /api/dashboard?periodo=hoy|ayer|semana|mes|…`. Ver `backend/src/app.js`
`/api/dashboard`. `empresa` del JWT. `tasa` vía `tasaAPI`. CxC `GET /api/cxc/resumen`.
Caja `GET /api/caja/status`. Productos `GET /api/productos/alertas`. Tasa `/api/tasa`.

## Widgets
KPIs ventas (subtotal sin IVA + cobrado en caja), ganancia, tendencia, por
método/moneda, top productos/clientes, CxC pendiente/aging, stock bajo, tasa
(`DolarWidget`), alerta tasa (`AlertaTasaDolar`), caja, noticias. `useMediaQuery`.

## Estados / Reglas
`loading|empty|error`. `periodo`. Refresco. **Moneda base + exhibición.**
**Dinero `decimal.js`.** No inventar. `formatMoneda`. `VENTAS`-only oculta secciones.
`DolarWidget` readonly salvo `EMPRESA`. `RoleGuard`. `AlertaTasaDolar` 1×/día/device.
