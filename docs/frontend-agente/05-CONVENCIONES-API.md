# 05 — Convenciones de API

Base: `${VITE_API_URL || '/api'}`. Backend Express. **JWT** + **subscriptionGuard**.
Todo JSON `Content-Type: application/json`. Responde **español** en `message`.

## 1. Auth

- `Authorization: Bearer <accessToken>`. Access 12h; **refresh 7d** (deslizante; repo comenta 30d pero el backend firma `7d`) rotado.
- `POST /api/auth/login` `{username,password}` → `{token,refreshToken,user,empresa}` (+MFA).
- `POST /api/auth/refresh` `{refreshToken}` → `{token,refreshToken}` (rotación).
- `GET /api/auth/me`. `POST /api/auth/register-client`. `POST /api/auth/register-remote`.
- `POST /api/auth/reportar-pago`, `GET /api/auth/metodos-pago`. `/api/auth/*` no requiere JWT salvo marcado.
- `/api/v1/b2b/*` usa **`X-Api-Key`** (no JWT).
- `GET /api/health` público. `GET /api/public/*` público.
- Rate limiting login/registro.
- `auth:unauthorized` evento + logout. `subscription:expired`.
- Frontend `request()` reintenta `401` con refresh una vez. `API_URL`.
- `POST /api/auth/logout`? (no listado; el frontend limpia local + invalida `sessionVersion` server‑side vía usuario. Ver `auth.js`.) No asumir.

## 2. Suscripción (`subscriptionGuard`)

Cuenta suspendida/expirada/`activo=false` → `403`. `subscription:expired`.
`SUPER_ADMIN` exento. Sub‑usuarios heredan `Empresa`. Ver `03-ROLES-Y-PERMISOS.md`.

## 3. Shape de error (`middleware/errorHandler.js`)

```json
{ "error": "...", "message": "...", "code": "...", "fields": { "campo": "msg" }, "details": ... }
```
- `fields` por campo (usar en formulario). `code`. Prisma `P2002→409`, `P2025→404`,
  `P2003→409/400` friendly. `createValidationError`→`422`, `createBusinessError`→`409`,
  `403` acceso, `404` no encontrado, `405`, `429`, `500`. `ApiError(status,fields,code,data)`.
- Frontend `getErrorMessage(err)`, `err.fields`, `err.code`. Toast + inline.

## 4. Paginación (`utils/pagination.js`)

- Request: `page` (def. 1), `limit` (def. ~20; alias `limite` en algunos, `page/limit` canónico).
- `paginate()`, `paginatedResponse()`. Respuesta típica:
```json
{ "data": [...], "page": 1, "limit": 20, "total": 123, "totalPages": 7 }
```
(algunos endpoints usan `items`/`results`; verificar.) No asumas sin verificar.
- Otros filtros comunes: `q`/`search`, `categoria`, `activo`, `estado`,
  `fechaDesde`/`fechaHasta`, `facturaId`, `clienteId`, `usuarioId`, `periodo`,
  `facturaId`. `page/limit` siempre.

## 5. Filtros y orden

`q`, `search`, `categoria`, `activo`, `estado`, `moneda`, `clienteId`,
`facturaId`, `empresaId`(NO del cliente), `fechaDesde/fechaHasta`, `periodo`,
`orderBy/order`. Ver router por endpoint.

## 6. **MONEDA Y TASA (camino obligatorio)** — ver `06-REGLAS-NEGOCIO.md`

- **Moneda base** USD (o EUR `Empresa.monedaBase`). **Exhibición** USD/EUR/VES.
- **Tasa POR EMPRESA**; nunca global/hardcoded; nunca `factura.tasaCambio` si
  `factura.moneda!=='VES'`. `factura.tasaCambio=1.0` en USD/EUR.
- **Fachada única backend `utils/tasaAPI.js`** (`tasaParaEmpresa`,
  `tasaEfectivaFactura`, `convertirMontoMoneda`, `convertirAFactura`,
  `normalizarPagoAFactura`, `sumarPagosNormalizados`, `MONEDAS_PAGO`, …).
- Resolución `getTasaSistemaPorEmpresa`: **empresa → global config → BCV**; nunca
  hardcoded; última tasa conocida si BCV falla; caché 60s invalidada al guardar.
- **`/api/tasa`** (JWT): `GET /` `{tasa,modo,fuente,actualizadaEn,empresaId}`;
  `GET /bcv`; `GET /historico?fecha=YYYY-MM-DD`; `POST /actualizar` (EMPRESA);
  `PUT /` `{tasaDolar}`|`{modo}` (EMPRESA; no cambia modo al guardar manual; marca fecha hoy).
- `GET /api/config/tasa-bcv`; `POST /api/config/tasa-dolar/actualizar` (EMPRESA);
  `GET/PUT /api/config/empresas/:id/config`. `empresa.tasaDolar` al login.
- Tasa del día **Venezuela UTC‑4**; `tasaBCV` por fecha en `Pago`. Raw SQL normaliza
  VES con tasa empresa (`CASE WHEN ... f.moneda='VES' AND tasaCambio>0 THEN monto/tasaCambio ELSE monto/tasaSistema END`).
- **Frontend:** `aNumero`, `precioVentaReal`, `formatMoneda`, `empresa.tasaDolar`;
  POS switch base/exhibición por empresa. `DolarWidget`, `AlertaTasaDolar`.
- `CuentaPorCobrar` montos **siempre moneda base**.

## 7. **Idempotencia** (venta)

`POST /api/facturas` acepta `requestId` (≤120, único por tenant). Si se repite →
devuelve la misma factura `200 {…, idempotent:true}` sin duplicar factura/pago/
stock/CxC. Frontend genera `requestId` y bloquea doble envío. Anular pago
re‑petición segura (`yaAnulado`). Apertura caja `CAJA_YA_ABIERTA`. Ver `06`.

## 8. **Tenancy**

Todo filtrado por `empresaId`/`empresaRefId` del JWT. Nunca pedir `empresaId`.
`facturaTenantFilter`. `Cliente.empresa`/`Producto.empresa`→`Usuario`.
`SUPER_ADMIN` cross‑tenant solo en `/api/activaciones`. `CAJA` CxC solo las suyas.

## 9. **Estructura de respuestas** (típica)

- `GET lista` → `paginatedResponse`. `GET :id` → objeto. `POST`→`201`. `PUT/PATCH`→`200`.
  `DELETE`→`200 {ok}` / `204`. Factura `POST`→`201` (o `200 idempotent`).
  Pago `POST`→`201`. CxC pago `201`. Gestión `201`. Caja `open/close` `201/200`.
- `factura` incluye `items`, `pagos`, `cliente`, `totalUSD`, `totalVES`,
  `totalPagado`, `balance`, `moneda`, `tasaCambio`. POS attaches.
- `GET /api/tasa` `{tasa,…}`. `GET /api/dashboard` stats.

## 10. Endpoints por módulo

Detalle completo en `modulos/`. Resumen (base `/api`):

**auth** `POST /auth/login|refresh|register-client|register-remote|reportar-pago`
`GET /auth/me|metodos-pago` + `/public/*`.

**dashboard** `GET /dashboard?periodo=`.

**clientes** `GET /clientes` `GET /clientes/buscar?q&limit` `GET /clientes/:id`
`POST /clientes` `PUT /clientes/:id` `DELETE /clientes/:id`.

**productos** `GET /productos` `GET /productos/:id` `POST /productos`
`PUT /productos/:id` `PATCH /productos/:id/stock` `DELETE /productos/:id`
`GET /productos/metricas|integridad|alertas|categorias|next-sku`
`GET /productos/lookup/:codigo`.

**facturas** `GET /facturas` `GET /facturas/:id` `POST /facturas`
`PATCH /facturas/:id/anular`. (`facturas-pruebas` dev: `GET/PUT`.)

**pagos** `GET /pagos` `GET /pagos/anulados` `POST /pagos`
`PATCH /pagos/:id/anular` `DELETE /pagos/:id`→405 `POST /pagos/backfill-tasa-bcv`.

**cxc** `GET /cxc` `GET /cxc/resumen` `GET /cxc/cliente/:clienteId`
`GET /cxc/export` `GET /cxc/:id` `GET /cxc/:id/conversion` `POST /cxc/:id/pago`
`POST /cxc/:id/gestion`.

**caja** `GET /caja/status` `POST /caja/open` `GET /caja/preview` `POST /caja/close`
`GET /caja`. `GET /reportes/caja`.

**cotizaciones** `GET /cotizaciones` `GET /cotizaciones/:id` `POST /cotizaciones`
`POST /cotizaciones/:id/convert`.

**usuarios** `GET/POST /usuarios` `PUT/DELETE /usuarios/:id`.

**roles** `GET /roles/permisos` `GET/POST /roles` `PUT/DELETE /roles/:id`.

**config** `GET/POST /config` `GET /config/tasa-bcv` `POST /config/tasa-dolar/actualizar`
`GET/PUT /config/empresas/:id/config`. `/api/tasa/*` (§6).

**reportes** `GET /reportes/ventas|ganancias|ventas-detalle|inversion|productos-top|
clientes-top|caja|impuestos`. `/ganancias*` usa `/api/reportes` + dashboard.

**fiscal** `GET /fiscal/status|config` `POST /fiscal/connect|disconnect`
`POST /fiscal/imprimir/:facturaId|reporte-x|reporte-z`.

**backup** `GET /backup/export` `POST /backup/import`. `GET /bitacora` `GET /bitacora/integridad`.

**activaciones** (SUPER_ADMIN) `GET /activaciones` `GET /activaciones/salud|
empresas|usuarios|auditoria|promociones|noticias`
`PUT /activaciones/empresas/:id/estado` `DELETE /activaciones/empresas/:id`
`POST /activaciones/empresas/:id/restaurar` `PUT /activaciones/:id/activar-manual|
aprobar|rechazar` `PUT /activaciones/usuarios/:id/reset-password`
`DELETE /activaciones/usuarios/:id` `POST /activaciones/usuarios/:id/restaurar`
`POST /activaciones/archivados/purgar` `POST/PUT/DELETE /activaciones/promociones*`
`POST/PUT/DELETE /activaciones/noticias*`. `POST /auth/reportar-pago`. `/api/v1/b2b/*`.

## 11. POST bodies clave (mínimo)

- `POST /api/auth/login` `{username,password}`.
- `POST /api/auth/register-client` `{nombre(empresa), username, email?, password,
  rif?, direccion?, telefono?, …, promoCodigo?}` (+ consentimientos legales). Ver `formularios`.
- `POST /api/clientes` `{razonSocial, rifCedula, direccion?, telefono?, correo?}`.
- `POST /api/productos` `{nombre, precioVenta, + sku?, descripcion?, imagenUrl?,
  unidadMedida?, stockActual?, stockMinimo?, costoCompra?, tasaImpuesto?,
  categoria?, esVentaPorPeso?, precioPorKilo?, toleranciaPeso?}`.
- `PATCH /api/productos/:id/stock` `{cantidad, operacion, unidadMedida?}` (`operacion` `+`/`-`/`SET`…verificar).
- `POST /api/facturas` `{clienteId, items:[{productoId,cantidad,…}], fechaVencimiento,
  metodoPago?, referenciaTransaccion?, cuotas?(1|2|3|4), moneda?, monedaPago?,
  observaciones?, requestId?}`. **caja abierta.** `tasaCambio` del cliente **ignorado**.
  item `{productoId, cantidad, unidadMedida?, pesoReal?, precioUnitario?…verificar}`.
- `PATCH /api/facturas/:id/anular` `{confirmacion:'anular', motivo, descripcion, codigoAnulacion?}`.
- `POST /api/pagos` `{facturaId, monto, metodoPago, monedaPago?, referenciaTransaccion?,
  fechaPago?, notas?}`. `monedaPago∈{USD,EUR,VES}`.
- `PATCH /api/pagos/:id/anular` `{motivo, descripcion, confirmacion:'anular', codigoAnulacion?}`.
- `POST /api/cxc/:id/pago` `{monto, metodoPago, monedaPago?, referenciaTransaccion?,
  fechaPago?, notas?}`. `POST /api/cxc/:id/gestion` `{accion, notas}`.
- `POST /api/caja/open` `{montoInicialUSD|montoInicial, montoInicialVES?, observaciones?}`.
- `POST /api/caja/close` `{montoFinal?, observaciones?, usuarioId?, arqueoDetalle?}`.
- `POST /api/cotizaciones` `{clienteId, items, fechaValidez, moneda?, observaciones?…}`. `POST /:id/convert`.
- `POST /api/usuarios` `{username,password,nombre,rol}` (`rol∈CAJA|INVENTARIO|VISOR`, pass min4, `nombre` req). `PUT {nombre?,rol?,activo?,password?}`. EMPRESA/SUPER_ADMIN. Soft delete.
- `POST /api/roles` `{nombre,descripcion?,permisoIds?}`. `PUT {nombre?,descripcion?,permisoIds?}`.
- `PUT /api/tasa` `{tasaDolar}`|`{modo}`. `PUT /api/config/empresas/:id/config {…}`.
- `POST /api/fiscal/connect {…}`. `POST /api/auth/reportar-pago {plan,metodoPago,referencia,…}`.

> **`…verificar`** = confirmar exactamente en `backend/src/routes/*.js`. El agente
> NO debe asumir claves no listadas. Schemas en `formularios/schemas/` son la
> versión machine‑readable de los formularios del frontend; el backend revalida.

## 12. Tiempos, fechas, números

- ISO 8601; **Venezuela UTC‑4** (`fechaVenezuela.js`, backend `fechaEnVenezuela`).
- `fechaVencimiento`, `fechaValidez`, `fechaPago`, `fechaDesde/Hasta` ISO.
- Decimal→**string**. No `NaN`. `aNumero`. `formatMoneda`. No `toFixed` crudo sobre raw sin `aNumero`.
