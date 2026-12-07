# 16 — Fiscal

**Propósito:** impresora fiscal (hardware `serialport`) + reportes X/Z. **Ruta:**
dentro de `/config` + acción en `/ventas`. **Rol:** `ADMIN_ONLY` config; `VENTAS` imprimir.
**Router:** `/api/fiscal`. 

## Endpoints
- `GET /api/fiscal/status`. `GET /api/fiscal/config`.
- `POST /api/fiscal/connect {…}` → `formularios/schemas/fiscal-connect.json` (verificar router).
  `POST /api/fiscal/disconnect`.
- `POST /api/fiscal/imprimir/:facturaId`. `POST /api/fiscal/reporte-x`. `POST /api/fiscal/reporte-z`.
- `API.getFiscalStatus`,`connectFiscal`,`disconnectFiscal`,`imprimirFiscal`,`reporteXFiscal`,`reporteZFiscal`.

## Reglas
**Impresión nunca bloquea la venta** (factura ya emitida; error fiscal separado).
`estado` fiscal. `reporte-z` cierre fiscal. `serialport` backend. `RoleGuard`.
`empty/loading/error`. No inventar `config` shape; verificar `/api/fiscal/config`.
Imprimir recibo usa factura real (`ReceiptModal` + fiscal). `formatMoneda`.
Reporte Z confirmación. No requiere datos inventados. `VENTAS` imprimir; `ADMIN_ONLY` conectar.
