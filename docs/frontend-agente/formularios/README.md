# Formularios

**JSON Schema (draft‑07)** machine‑readable de cada formulario + reglas. El
**backend siempre revalida**; el frontend usa esto para UX (`ValidationRules`,
`FieldError`,`FormError`,`validateForm`, `ApiError.fields`). Idioma español.
Ver `../05-CONVENCIONES-API.md`, `../06-REGLAS-NEGOCIO.md`, `../02-SISTEMA-DISENO.md`.

## Índice de schemas (`schemas/*.json`)

### Autenticación / sesión
| Schema | Formulario | Endpoint |
|--------|-----------|----------|
| `login.json` | Iniciar sesión | `POST /api/auth/login` |
| `registro-empresa.json` | Registrar empresa + admin | `POST /api/auth/register-client` |
| `usuario.json` | Crear/editar usuario | `POST/PUT /api/usuarios` |
| `rol.json` | Crear/editar rol | `POST/PUT /api/roles` |
| `cambiar-contrasena.json` | Cambiar/reset contraseña | `PUT /api/usuarios/:id` / `PUT /api/activaciones/usuarios/:id/reset-password` |
| `reportar-pago-saas.json` | Reportar pago SaaS | `POST /api/auth/reportar-pago` |

### Clientes
- `cliente.json` — Crear/editar cliente — `POST/PUT /api/clientes`.

### Inventario
- `producto.json` — Crear/editar producto — `POST/PUT /api/productos`.
- `ajuste-stock.json` — Ajustar stock — `PATCH /api/productos/:id/stock`.

### Ventas / POS / pagos
- `item-factura.json` — Ítem de factura — (dentro `factura.json`).
- `factura.json` — Emitir factura / POS — `POST /api/facturas`.
- `anular-factura.json` — Anular factura — `PATCH /api/facturas/:id/anular`.
- `pago.json` — Registrar pago/abono — `POST /api/pagos`.
- `anular-pago.json` — Anular pago — `PATCH /api/pagos/:id/anular`.

### Cotizaciones
- `cotizacion.json` — Crear cotización — `POST /api/cotizaciones`.

### Caja
- `abrir-caja.json` — Abrir turno — `POST /api/caja/open`.
- `cerrar-caja.json` — Cerrar turno / arqueo — `POST /api/caja/close`.
- `arqueo-detalle.json` — Arqueo detalle (JSON) — (campo `arqueoDetalle`).

### Cuentas por cobrar
- `abono-cxc.json` — Abono CxC — `POST /api/cxc/:id/pago`.
- `gestion-cobranza.json` — Gestión cobranza — `POST /api/cxc/:id/gestion`.

### Configuración / tasa / fiscal / admin
- `config-empresa.json` — Configurar empresa — `PUT /api/config/empresas/:id/config` / `POST /api/config`.
- `tasa-dolar.json` — Tasa de cambio — `PUT /api/tasa`.
- `fiscal-connect.json` — Conectar impresora fiscal — `POST /api/fiscal/connect`.
- `promocion.json` — Crear/editar promoción — `POST/PUT /api/activaciones/promociones`.
- `noticia.json` — Crear/editar noticia — `POST/PUT /api/activaciones/noticias`.
- `aprobar-activacion.json` — Aprobar solicitud — `PUT /api/activaciones/:id/aprobar`.
- `rechazar-activacion.json` — Rechazar solicitud — `PUT /api/activaciones/:id/rechazar`.

## Reglas comunes

- **`required`, `type`, `pattern`, `minLength/maxLength`, `minimum/maximum`, `enum`.**
- **Dinero:** `type:"string"` o `"number"`, `minimum:0`, `multipleOf:0.01`; pero
  **enviar como string** y **no** convertir con `parseFloat`. `minimum exclusive 0` donde aplica.
- **Moneda:** `moneda` `enum[USD,EUR,VES]`, `monedaPago`, `metodoPago` enum oficial.
- **Confirmación destructiva:** `confirmacion` `const:"anular"`, `motivo`, `descripcion`
  `minLength:10 maxLength:500`, `codigoAnulacion` (rol CAJA). `required`.
- **`empresaId` NO se incluye** (sale del JWT). `id` readonly en edición.
- **`additionalProperties`** no restrictivo en general (backend toma lo que necesita);
  marca claramente **`x-backend-verificar`** donde el payload exacto debe confirmarse
  en `backend/src/routes/*`. `x-*` son anotaciones informativas.
- **`operation`** verificar valores en `PATCH /productos/:id/stock` (`operacion`).
- **`cuotas`** `enum[1,2,3,4]`. `metodoPago` no `FINANCIAMIENTO` en abonos. `requestId` `maxLength:120`.
- **RIF cliente backend** `/^[a-zA-Z0-9-.]{4,20}$/`. `username` `/^[a-zA-Z0-9_]+$/`.
  `email`. **Contraseña:** `register-client` min 8; `/api/usuarios` min 4; `reset-password` min 4; frontend `ValidationRules.password`=6 UX. 

## Construir formularios con el agente

Para cada `schemas/<form>.json`, generar `<X>Form.jsx`: inputs por `type`, `label
htmlFor`, `aria-invalid`, `aria-describedby`, `required`, validación `ValidationRules`
+ reglas del schema, `FieldError`, `FormError`, `loading`, `getErrorMessage`, mapear
`ApiError.fields`, **no** enviar `empresaId`, `formatMoneda`, dinero `decimal.js`.
Revisa `02-SISTEMA-DISENO.md`. **`x-` = anotación; no enviar al backend.**
