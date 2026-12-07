# 06 — Reglas de negocio obligatorias

**Patrón Canónico de Cálculo y Trabajo: Ventas y Abonos** (de `AGENTS.md`).
Regla **obligatoria** backend **y** frontend. El backend siempre revalida.

## 1. Moneda

- **Base** `Empresa.monedaBase` **USD** (o EUR). Precios/stock/facturas base.
- **Exhibición** `Empresa.monedaExhibicion` USD/EUR/**VES** (visual; `monedaBase` vs exhibición).
- Factura `moneda∈{USD,EUR,VES}`; `total` en `moneda`; `totalUSD`/`totalVES` adjuntos.
- **Nunca** convertir VES↔USD con `factura.tasaCambio`. Esa columna = VES/USD real
  **solo si `factura.moneda==='VES'`**; si `USD/EUR` vale `1.0`. Usa `tasaAPI`.
- **Tasa POR EMPRESA** (`tasaDolar`, `tasaDolarModo`, BCV AUTO/MANUAL); nunca
  global/hardcoded; nunca otra empresa. `tasaParaEmpresa`. Última conocida si BCV falla.
- `MONEDAS_PAGO=['USD','EUR','VES']`. `monedaPago` def `USD`. Pago VES → normalizar
  a moneda factura/base con tasa efectiva (empresa si factura USD; `tasaCambio` si factura VES).
- **CxC siempre moneda base.** `pagoAUsd`. `montoVES/tasa`.
- **Venta por peso:** precio real `precioPorKilo` (no `precioVenta`); unidad `g`→kg/1000;
  `precioUnitario` = precio/kg; `cantidadKg`. `COALESCE(NULLIF(precioPorKilo,0),precioVenta)`.
- **Tolerancia de redondeo 0.005 USD** (medio centavo): abono `> pendiente + 0.005`
  → rechaza sobrepago; `> pendiente` pero `≤ +0.005` → **cap a `pendiente`** → saldo `0.00`.
  (ej. 10 Bs = 0.0116 USD vs 0.01 pendiente no se rechaza.) `TOLERANCIA_REDONDEO`.
- **Dinero `decimal.js`.** Nunca `parseFloat/parseInt/+/-`. Prisma `Decimal`→string;
  `decimal.valueOf()`→string; **nunca** `<`/`>`. `aNumero()`, `.gt/.lt`, `Number()`.
- **Ganancia:** `ItemFactura.costoUnitarioHistoricoUSD` (USD congelado, **no** /tasa);
  ingreso `subtotalLinea` sin IVA USD. Ingresos tarjeta "Ingresos" = subtotal sin IVA;
  aparte lo cobrado en caja (`getCajaReporte`).

## 2. VENTAS (emisión `POST /api/facturas`, POS)

- **Caja abierta obligatoria** (`CierreCaja` `OPEN` del usuario) → si no, `422`
  ("Abre el turno antes de facturar"). Frontend bloquea UI; backend exige.
- **Ítems:** `productoId`, `cantidad>0`, producto existe + `activo` + misma empresa;
  `cantidad` numérica; stock suficiente (atómico). Repetidos se acumulan.
- `subtotalLinea = precioUnitario * cantidad`
- `impuestoLinea = subtotalLinea * (tasaImpuesto/100)`
- `totalLinea = subtotalLinea + impuestoLinea`
- `subtotal = Σ subtotalLinea`; `impuestoTotal = Σ impuestoLinea`; `total = Σ totalLinea`.
- **Precio unitario:** `precioVenta`, o `precioPorKilo` si `esVentaPorPeso`.
- **Tasa empresa** `tasaParaEmpresa`, no la del cliente; `moneda` no se confía del cliente.
- **`requestId` idempotente** (≤120, tenant‑scoped): repetir → misma factura
  `200 idempotent`, sin duplicar factura/pago/stock/CxC. Frontend bloquea doble envío.
- **Stock** decrementa atómicamente dentro de `prisma.$transaction`.
- **Cuotas** `cuotas∈{1,2,3,4}` (def 1). `cuotasTotales`.
- **Método pago contado** (`cuotas==1`): `metodoPago` válido no financiado
  obligatorio. **Referencia obligatoria** según método. `FINANCIAMIENTO`→financiada.
- **No mezclar**: factura financiada **no** se marca pagada al contado en el mismo acto.

### 2.1 Venta de CONTADO
- `cuotas==1` + `metodoPago` válido no `FINANCIAMIENTO`.
- Estado **`PAID`**. Crea **`Pago`** inmediato. **NO** crea `CuentaPorCobrar`.
- Stock decrementado. `Pago.monedaPago`, `metodoPago`, `referenciaTransaccion?`.

### 2.2 Venta FINANCIADA / CRÉDITO
- `cuotas>1` **o** `metodoPago==='FINANCIAMIENTO'`.
- Estado **`PENDING`**. Crea **`CuentaPorCobrar`**: `montoOriginal = total (base)`,
  `montoCobrado=0`, `montoPendiente=montoOriginal`, `PENDING`. No `Pago` inmediato.
- `CuentaPorCobrar` **1:1** factura. **Solo** se crea CxC en este caso (o recuperación §4).

## 3. ABONOS (`POST /api/pagos`, `POST /api/cxc/:id/pago`, `PATCH /:id/anular`)

- **No** se paga factura `VOIDED`; no sobrepagar (`> pendiente + 0.005` rechaza);
  factura `PAID` rechaza nuevo pago.
- **Abono USD** aplica directo a pendiente base. **Abono VES** `/tasa` → base.
- `monto>0`. `metodoPago` válido (no `FINANCIAMIENTO`). **Referencia** si el método la exige.
- `tasaBCV` de la **fecha del abono** se guarda en `Pago`. `monedaPago`.
- **Recalculo atómico** `montoCobrado`, `montoPendiente`, `estado` de CxC + factura.
- **Orden de locks estricto:** `lockFactura(tx)` **→** `lockCuenta(tx)`. (anti‑deadlock).
- **Estados:** `montoPendiente<=0`→**`PAID`** (CxC + factura `PAID`);
  `montoCobrado>0 && montoPendiente>0`→**`PARTIALLY_PAID`**; si no→`PENDING`.
- **CxC montos base.** `PAID` si `<=0`. **0.005 USD** cap.

## 4. ANULACIONES (lógicas — nunca borrar)

### Factura `PATCH /api/facturas/:id/anular`
- `INVENTARIO`/`VISOR`→403. **`CAJA` exige `codigoAnulacion==VOID_CODE`** (def `'1234'`).
- `confirmacion==='anular'` (lowercase trim). `motivo` válido
  (`MOTIVOS_ANULACION_FACTURA`; compat texto libre→`OTRO` + descripción). `descripcion` 10..500.
- `estado=VOIDED`, `anuladoPor`, `motivoAnulacion`, `descripcionAnulacion`,
  `fechaAnulacion`, `tasaAnulacion`. **Restaura stock**. **Anula pagos** asociados.
  **Borra CxC**. Auditoría. Transacción. Re‑anular seguro.

### Pago `PATCH /api/pagos/:id/anular`
- `confirmacion==='anular'`. `motivo∈{FRAUDE,ERROR_MONTO,COBRO_DUPLICADO,DEVOLUCION,OTRO}`.
  `descripcion` 10..500. **`CAJA` exige `codigoAnulacion==VOID_CODE`.**
- **`Pago` nunca se borra**; `estado=ANULADO`, `motivoAnulacion`, `descripcionAnulacion`,
  `anuladoPor`, `fechaAnulacion`. `DELETE /api/pagos/:id`→**405**.
- No anular pago de factura `VOIDED`. **Recalcula atómico** con pagos `ACTIVO` restantes
  (`sumarPagosNormalizados`); restaura `PARTIALLY_PAID`/`PENDING`. Re‑petición segura.
- **Recuperación CxC por fraude:** pago de **contado** anulado por `FRAUDE` o
  inconsistencia y factura vuelve a saldo deudor → **crea CxC automática** para cobranza.
- Historial `GET /api/pagos/anulados`, `/pagos-anulados`, `CxcDetail`, `Ventas`,
  modal justificación. Motivos/descripciones visibles.

## 5. CxC (Cuentas por cobrar)

- **1:1** factura. Montos **base**. `montoOriginal`,`montoCobrado`,`montoPendiente`.
- Abono recalcula; `PAID`/`PARTIALLY_PAID`/`PENDING`. `lockFactura→lockCuenta`.
- **Anular factura→borra CxC. Anular pago→recalcula.**
- `GestionCobranza` `accion∈{LLAMADA,CORREO,WHATSAPP,VISITA,OTRO}`, **notas obligatorias**;
  `ultimaGestion`. **Aging** 0‑30/31‑60/61‑90/90+. `GET /api/cxc/resumen`, `/export`.
- **Roles:** `EMPRESA` todas; `CAJA` solo las suyas (`usuarioId`). `VENTAS`.
- `CuentaPorCobrar` `pagoAUsd` normaliza a base. `GET /:id/conversion`.

## 6. CAJA (Cierre de caja)

- **Una `OPEN` por usuario.** `POST /caja/open` valida no hay abierta (`CAJA_YA_ABIERTA`).
  Facturar requiere `OPEN`. `POST /caja/close` cierra.
- **Apertura:** `montoInicialUSD`(o `montoInicial`)≥0, `montoInicialVES`≥0,
  `observaciones?`. `arqueoDetalle` `{fondoInicial:{USD,VES}}`.
- **Cierre:** `montoFinal?`≥0, `observaciones?`, `usuarioId?`, `arqueoDetalle?`.
  `CAJA`→propia; `EMPRESA`→propia o `usuarioId`. No cerrar ajena.
- **`ingresosEfectivo`/`ingresosBanco` (USD) + `ingresosEfectivoVES`/`ingresosBancoVES`
  (Bs originales, nullable).** Misma regla `tasaCambioEfectiva`. `buildPagosTurnoSql`.
  VES sobre factura USD usa **tasa vigente**, no `tasaCambio=1`. `estado OPEN→CLOSED`.
- **Sin inventar:** cierres sin `arqueoDetalle`→NULL. `GET /api/caja/preview`.
  `GET /api/caja/status`. `GET /api/reportes/caja`. `CierreTurnoModal`.
- Desglose por moneda persistido; backfill `backend/scripts/backfill-cierre-caja-monedas.js`.

## 7. Métodos de pago (catálogo 10)

`TARJETA_DEBITO,TARJETA_CREDITO,EFECTIVO_VES,TRANSFERENCIA,PAGO_MOVIL,BIOPAGO,
BINANCE,EFECTIVO_USD,CASHEA,FINANCIAMIENTO`. Heredados `CASH,BANK_TRANSFER,
CREDIT_CARD,MOBILE_PAYMENT`. `METODOS_PAGO_POS`, `METODOS_PAGO_CXC`(−FINANCIAMIENTO).
**Referencia obligatoria:** tarjetas, transferencia, pago móvil, biopago, binance, cashea.
`FINANCIAMIENTO` no liquida. `monedaPago USD|EUR|VES`. Ver `04-MODELO-DATOS.md`.

## 8. Cotizaciones

- Cliente misma empresa; `items`; `fechaValidez`; `moneda`; tasa empresa. `numero`.
- `POST /:id/convert` → `Factura` (**requiere caja abierta** en facturas; el convert
  llama facturación) + `facturaId`, `estado`. Conversión transaccional.

## 9. Frontend (obligatorio)

- **`decimal.js`**; `aNumero`, `precioVentaReal`, `formatMoneda`. **Nunca** `<`/`>` raw.
- Validación UX + `fields`. **No** confiar en backend ocultando. **Tenancy** sin `empresaId`.
- **Confirmación** anulación + texto `anular` + motivo + descripción + código si CAJA.
- **`requestId`** + anti doble‑submit. **Caja abierta** check. **Estados** claros.
- `formatMoneda`; moneda/`tasaCambio` no inventar; `empresa.tasaDolar`.
- Roles `RoleGuard`/`ProtectedRoute`. **No** anular `INVENTARIO`/`VISOR`.

## 10. Referencia

`AGENTS.md` §"Patrón Canónico…", §Cuentas por Cobrar, §Métodos de Pago y Anulaciones,
§Cierre de caja, §Currency & decimals, §tasaAPI; `backend/src/utils/tasaAPI.js`,
`paymentCurrency.js`, `backend/src/constants/metodosPago.js`, `backend/src/config/pagos.js`,
`frontend/src/constants/*`, `frontend/src/utils/numero.js`, `docs/ARQUITECTURA-GESTORPOS.md`.
Suite: `cd backend && npm run test:ventas-abonos` (28).
