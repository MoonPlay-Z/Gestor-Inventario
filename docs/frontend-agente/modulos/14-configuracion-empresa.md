# 14 — Configuración de empresa

**Propósito:** datos empresa, moneda, tasa, métodos, fiscal, respaldo. **Ruta:** `/config`.
**Rol:** `ADMIN_ONLY`. **Página:** `ConfigPage`. **Router:** `/api/config`,`/api/tasa`,
`/api/fiscal`,`/api/backup`. **Modelo:** `Empresa`,`Usuario`. (+mód.13,16,17.)

## Endpoints
- `GET /api/config`. `POST /api/config` (**EMPRESA/SUPER_ADMIN**). 
- `GET /api/config/empresas/:id/config`. `PUT /api/config/empresas/:id/config` (**EMPRESA**).
- `GET /api/config/tasa-bcv`. `POST /api/config/tasa-dolar/actualizar` (**EMPRESA**). `/api/tasa/*` (mód.13).
- Fiscal mód.16. Backup mód.17. `DolarWidget`. 

## Campos `Empresa` (`formularios/schemas/config-empresa.json`)
`nombre`,`rif`,`direccion?`,`telefono?`,`email?`,`monedaSimbolo`,`monedaCodigo`,
`tasaDolar`,`tasaDolarModo`,`tasaDolarActualizadaEn`,`monedaBase`(USD/EUR),
`monedaExhibicion`(USD/EUR/VES),`activo`,`subscriptionStatus`,`planType`,…
Backfill `backend/scripts/backfill-empresa-config.js`. `rif@unique`. 
**Por empresa independiente**; no afecta otras. **Switch POS base/exhibición**
por empresa `localStorage`. `empresa` desde `AuthContext`. `empresaId/empresaRefId`.

## Moneda (`05`,`06`)
Base USD/EUR; exhibición. `monedaSimbolo/Codigo`. **Tasa** mód.13 no hardcoded.
`formatMoneda`. `MONEDAS_PAGO`. `monedaPago`. No pedir `empresaId`.
`RoleGuard`. `FormError`. `loading/error`. Guardar tasa invalida caché.
`PUT` parcial verificar router. `POST /api/config` verificar campos exactos.
Métodos pago `GET /api/auth/metodos-pago`. **`RoleGuard`** editar tasa solo EMPRESA.
