# 04 — Modelo de datos (Prisma)

Fuente: `backend/prisma/schema.prisma`. IDs `String @id @default(uuid())`.
`createdAt/updatedAt`. **Decimales Prisma → `string` al frontend.** **Dinero
siempre `decimal.js`.** Tablas `@@map`. Bitácora de auditoría en **base separada**
(`AUDIT_DATABASE_URL`, `backend/prisma/auditoria/`), no en este schema.

## 1. Enums

- `EstadoFactura`: `PENDING | PAID | PARTIALLY_PAID | VOIDED`
- `MetodoPago` (enum DB; usa el catálogo de 10 oficiales + heredados):
  oficiales `TARJETA_DEBITO, TARJETA_CREDITO, EFECTIVO_VES, TRANSFERENCIA,
  PAGO_MOVIL, BIOPAGO, BINANCE, EFECTIVO_USD, CASHEA, FINANCIAMIENTO`;
  heredados `CASH, BANK_TRANSFER, CREDIT_CARD, MOBILE_PAYMENT`.
- `UnidadMedida`: `UNIDAD, KILOGRAMO, GRAMO, LITRO, MILILITRO, METRO, CENTIMETRO,
  BULTO, PAQUETE, CAJA, SACO, BOTELLA, LATA, DOCENA, MEDIA_DOCENA`.
- Strings de dominio (no enum DB): `Pago.estado` `ACTIVO|ANULADO`;
  `CierreCaja.estado` `OPEN|CLOSED`; `CuentaPorCobrar.estado`
  `PENDING|PARTIALLY_PAID|PAID`; `Cotizacion.estado` `PENDING|CONVERTED|…`;
  `SolicitudActivacion.estado` `PENDIENTE|…`; `Empresa.subscriptionStatus`;
  `tasaDolarModo` `AUTO|MANUAL`; `moneda` `USD|EUR|VES`;
  `monedaBase` `USD|EUR`; `monedaExhibicion` `USD|EUR|VES`.
- `GestionCobranza.accion`: `LLAMADA|CORREO|WHATSAPP|VISITA|OTRO`.

## 2. Catálogo de pago (`backend/src/constants/metodosPago.js`, `frontend/src/constants/metodosPago.js`)

10 métodos **oficiales**; meta `{label, monedaDefecto, requiereReferencia,
esFinanciamiento}`. **Referencia obligatoria** para `TARJETA_DEBITO`,
`TARJETA_CREDITO`, `TRANSFERENCIA`, `PAGO_MOVIL`, `BIOPAGO`, `BINANCE`, `CASHEA`.
`FINANCIAMIENTO` = financiamiento (no liquida; crea CxC; no usable como abono).
Abonos válidos = oficiales − `FINANCIAMIENTO` + heredados. `MONEDAS_PAGO =
['USD','EUR','VES']`. `monedaPago` def. `USD`. Ver `06-REGLAS-NEGOCIO.md`.
Anulaciones: `MOTIVOS_ANULACION_PAGO` (`FRAUDE,ERROR_MONTO,COBRO_DUPLICADO,
DEVOLUCION,OTRO`), `MOTIVOS_ANULACION_FACTURA` (frontend `constants/anulacionesFactura.js`:
`ERROR_DIGITACION,DEVOLUCION_MERCANCIA,ERROR_PRECIO_TASA,CLIENTE_DESISTIO,
FRAUDE_INCONSISTENCIA,CAMBIO_PRODUCTO,DUPLICADO,OTRO`), `CONFIRMACION_*='anular'`,
`DESCRIPCION_*_MIN=10`, `*_MAX=500`.

## 3. Entidades

### `Empresa`
`id, nombre, rif@unique, direccion?, telefono?, email?, monedaSimbolo?,
monedaCodigo?, tasaDolar Float?, tasaDolarModo='AUTO', tasaDolarActualizadaEn?,
monedaBase='USD', monedaExhibicion='USD', activo=true, subscriptionStatus='trialing',
planType?, trialStartsAt?, trialEndsAt?, currentPeriodEnd?, archivedAt?,
scheduledDeletionAt?`. `tasaDolar` **sin default**. Relaciones: usuarios, roles,
facturas, cierresCaja, cotizaciones, auditLogs, cuentasPorCobrar.

### `Usuario`
`id, username@unique, passwordHash, nombre='', email?, rol='CAJA', rolId?,
activo=true, empresaId?, empresaRefId?, subscriptionStatus='trialing', planType?,
trialStartsAt?, trialEndsAt?, currentPeriodEnd?, mfaEnabled=false, mfaSecret?,
sessionVersion=1, refreshTokenId?, sudoModeExpiresAt?, registrationIp?,
registrationLatitude?, registrationLongitude?, lastLoginIp?, lastLoginAt?,
deletedAt?, scheduledDeletionAt?`.
- **`empresaId`** = self‑ref → `Usuario` padre (sub‑usuario). **`empresaRefId`**
  → `Empresa`. No confundir. `empresa` = padre; `empresaRef` = `Empresa`.
- `Cliente.empresa` / `Producto.empresa` → **`Usuario`** (no `Empresa`).
- `SUPER_ADMIN` sin empresa. Login sanitiza `passwordHash`.

### `Rol` / `Permiso` / `RolPermiso`
`Rol(id, empresaId?, nombre, descripcion?)`; `Permiso(id, modulo, accion,
descripcion?) @@unique([modulo,accion])`; `RolPermiso @@id([rolId,permisoId])`.

### `AuditLog`
`id, empresaId?, usuarioId?, accion, entidad, entidadId?, datosAnteriores Json?,
datosNuevos Json?, ipAddress?, userAgent?, createdAt`. (Módulo 19; schema separado
de bitácora en `prisma/auditoria`.)

### `Cliente`
`id, razonSocial, rifCedula, direccion?, telefono?, correo?, empresaId?`
(`empresaId`→`Usuario`). `@@unique([empresaId,rifCedula])`. **RIF regex backend**
`/^[a-zA-Z0-9-.]{4,20}$/` (uppercased). Nota: `ValidationRules.rif` frontend es
más estricto (`/^[VEJPGvejpg]\d{8,9}$/`) — el backend manda.

### `Producto`
`id, sku, nombre, descripcion?, imagenUrl?, unidadMedida=UNIDAD,
stockActual Decimal(12,4)=0, stockMinimo Decimal(12,4)=5, esVentaPorPeso=false,
precioPorKilo Decimal(10,2)?, toleranciaPeso Decimal(5,2)?, precioVenta
Decimal(10,2), costoCompra Decimal(10,2)=0, tasaImpuesto Decimal(5,2)=16,
categoria='General', activo=true, empresaId`. `@@unique([empresaId,sku])`.
- `empresaId`→`Usuario`. SKU auto `PROD-00001` (`Correlativo 'SKU'`) si vacío.
- Venta por peso: `esVentaPorPeso` + `unidadMedida∈{KILOGRAMO,GRAMO}` +
  `precioPorKilo>0`. Precio real = `precioPorKilo`, no `precioVenta`.
- `tasaImpuesto` 0..100. `precioVenta>0`, `costoCompra≥0`, `stock*≥0`.
- Para métricas usar `COALESCE(NULLIF(precioPorKilo,0),precioVenta)`.

### `Factura`
`id, numeroFactura Int@unique autoincrement, clienteId→Cliente, usuarioId?→Usuario,
empresaId?→Empresa, fechaEmision=now, fechaVencimiento, subtotal Decimal(12,2),
impuestoTotal, total, estado=PENDING, moneda='USD', tasaCambio Decimal(10,4)=1.0,
cuotasTotales=1, observaciones?, anuladoPor?, motivoAnulacion?,
descripcionAnulacion?, fechaAnulacion?, tasaAnulacion?, requestId?@unique,
`. `moneda∈{USD,EUR,VES}`. `tasaCambio` = VES por USD **solo si `moneda==='VES'`**.
`requestId` idempotencia (≤120). `empresaId`→`Empresa` (onDelete Restrict).
- Anulación: `estado=VOIDED`, `anuladoPor`, `motivoAnulacion`,
  `descripcionAnulacion`, `fechaAnulacion`, `tasaAnulacion`; restaura stock;
  anula pagos; borra CxC.

### `ItemFactura`
`id, facturaId→Factura cascade, productoId?→Producto setNull, descripcionHistorica,
cantidad Decimal(12,4), unidadMedida=UNIDAD, pesoReal Decimal(10,3)?,
precioUnitarioHistorico Decimal(10,2), costoUnitarioHistoricoUSD Decimal(10,2)?
(USD congelado, NO dividir por tasa), tasaImpuestoAplicada, subtotalLinea,
impuestoLinea, totalLinea`.
- **Ganancia** = `subtotalLinea` (sin IVA, USD) − `costoUnitarioHistoricoUSD*cantidad`.
- `subtotalLinea = precioUnitario*cantidad`; `impuestoLinea = subtotalLinea*tasaImpuestoAplicada/100`;
  `totalLinea = subtotalLinea+impuestoLinea`.

### `Pago`
`id, facturaId→Factura, monto Decimal(12,2), monedaPago='USD', metodoPago,
referenciaTransaccion?, fechaPago=now, notas?, tasaBCV Decimal(10,4)?
(tasa BCV de la fecha del pago), estado='ACTIVO', motivoAnulacion?,
descripcionAnulacion?, anuladoPor?, fechaAnulacion?, createdAt`.
- **Anulación lógica**; nunca se borra. `DELETE→405`. Re-cálculo atómico de CxC/factura.
- `monto` en `monedaPago`; normalizar a moneda factura/base con `tasaAPI`.
  **Nunca** convertir con `factura.tasaCambio` si `factura.moneda==='USD'`.

### `CierreCaja`
`id, usuarioId?→Usuario, empresaId?→Empresa, fechaApertura=now, fechaCierre?,
montoInicial Decimal(12,2), montoFinal?, ingresosEfectivo=0, ingresosBanco=0
(USD), ingresosEfectivoVES?, ingresosBancoVES? (Bs originales, nullable),
estado='OPEN', observaciones?, arqueoDetalle? (string JSON)`.
- `arqueoDetalle`: `{fondoInicial:{USD,VES}, …}`; cierres viejos sin arqueo → NULL
  (no se inventa). `GET /api/caja/preview`. Requiere caja abierta para facturar.
  Una `OPEN` por usuario. Backfill `backend/scripts/backfill-cierre-caja-monedas.js`.

### `Cotizacion`
`id, numero Int@unique autoincrement, clienteId→Cliente, usuarioId?, empresaId?→Empresa,
fechaEmision=now, fechaValidez, subtotal, impuestoTotal, total, moneda='USD',
estado='PENDING', facturaId?@unique→Factura`. `POST /:id/convert` → factura +
`facturaId`, `estado`. `moneda∈{USD,EUR,VES}`.

### `ItemCotizacion`
`id, cotizacionId→Cotizacion cascade, productoId?→Producto, descripcion,
cantidad Int, precioUnitario Decimal(10,2), totalLinea`. (Cantidad **Int**, no decimal.)

### `CuentaPorCobrar`
`id, empresaId→Empresa, facturaId@unique→Factura cascade, clienteId→Cliente,
usuarioId?→Usuario, montoOriginal Decimal(12,2), montoCobrado=0, montoPendiente,
fechaEmision, fechaVencimiento, estado='PENDING', diasVencido=0, ultimaGestion?, notas?`.
- **Montos siempre en moneda base (USD/EUR).** `gestions→GestionCobranza`.
- **Creación exclusiva**: solo venta `FINANCIAMIENTO` o `cuotasTotales>1`.
  Contado inmediato **no** crea CxC. Recuperación automática si pago de contado
  anulado por `FRAUDE`/inconsistencia y factura vuelve a saldo → crea CxC.
- `PAID` si `montoPendiente<=0`; `PARTIALLY_PAID` si `montoCobrado>0 && >0`; sino `PENDING`.
- Anular factura → borra CxC. Anular pago → recalcula. Lock `lockFactura`→`lockCuenta`.
- Aging 0-30/31-60/61-90/90+. `GET /api/cxc/resumen`, `/export`, `/:id/conversion`.

### `GestionCobranza`
`id, cuentaPorCobrarId→CxC cascade, empresaId, usuarioId?→Usuario, accion,
notas?, fecha=now, createdAt`. Notas obligatorias. `POST /api/cxc/:id/gestion`.

### `Correlativo`
`id Int autoincrement, nombre@unique, valor=0`. (`SKU`, …). Global.

### `SolicitudActivacion`
`id, usuarioId→Usuario cascade, plan, metodoPago, referencia, estado='PENDIENTE',
notas?, revisadoPor?, revisadoEn?`. Si sub‑usuario reporta, se guarda contra `EMPRESA` padre.
`/api/activaciones`. `PUT /:id/aprobar` (meses 1-12 o `lifetime`, suma a periodo
restante), `PUT /:id/rechazar` (razón obligatoria). `POST /api/auth/reportar-pago`.

### `Noticia`
`id, titulo, subtitulo?, contenido, imagenUrl?, videoUrl?, categoria='Anuncio',
destacado=false, publicado=true`. URLs externas (YouTube/Vimeo/`.mp4/.webm/.ogg`),
**sin upload**. Landing pública `GET /api/public/noticias`. CRUD `/api/activaciones/noticias`.
Migración `add_noticia_video_url`. Video > imagen.

### `Promocion`
`id, codigo@unique, titulo, descripcion?, descuentoPorc Decimal(5,2)?,
diasExtraTrial=0, planDestino?, usosMaximos=100, usosActuales=0, fechaFin?,
activo=true`. CRUD `/api/activaciones/promociones` (SUPER_ADMIN). Público
`GET /api/public/promociones`? (ver router; landing lee promo). Registro aplica promo.

## 4. Multi‑tenancy (patrón obligatorio)

```
const facturaTenantFilter = (empresaId) => ({ OR: [ { usuarioId: empresaId }, { usuario: { empresaId } } ] });
```
- Filtrar **todo** por `empresaId` (y `empresaRefId`); `CAJA` CxC solo las suyas;
  `EMPRESA` todas las de su empresa. `subscriptionGuard` resuelve `empresaId`→padre.
- **Nunca** confiar en `empresaId` del body. `getEmpresaId(req)`/`getEmpresaRefId(req)`.
- PostgreSQL + SQLite; raw SQL con `tsFrag`/`monthTrunc` (`utils/sql.js`);
  `Promise.all`, `$queryRaw`, `prisma.$transaction`. Money `Decimal`. Ver `05-CONVENCIONES-API.md`.
