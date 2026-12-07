# 20 — Pago SaaS / Activación

**Propósito:** suscripción SaaS, reportar pago, recuperar acceso. **Ruta:** `/pagos-saas`
(pública) + `/suscripcion-expirada`. **Rol:** público + usuario. **Página:** `PagosSaaSPage`,
`SuscripcionExpiradaPage`. **Router:** `/api/auth`, `/api/activaciones`, `/api/v1/b2b`.
**Modelos:** `SolicitudActivacion`,`Promocion`,`Empresa`,`Usuario`. (mód.18 admin.)

## Endpoints
- `GET /api/auth/metodos-pago`. `POST /api/auth/reportar-pago` `{plan,metodoPago,
  referencia,…}` → `formularios/schemas/reportar-pago-saas.json`. rate limit.
  `SolicitudActivacion` `PENDIENTE`; si sub‑usuario→`EMPRESA` padre. 
- `POST /api/v1/b2b/activate-subscription` `X-Api-Key`. `GET /api/v1/b2b/user-status/:userId`. (B2B.)
- Página pública `/pagos-saas`. `/suscripcion-expirada`. `Promocion` (`codigo`,`diasExtraTrial`,`planDestino`,…).
- **Datos bancarios** `.auth-features` **no se ocultan en móvil**. 
- Admin aprueba mód.18 `PUT /api/activaciones/:id/aprobar|rechazar`.

## Suscripción
`subscriptionStatus`,`planType`,`trialEndsAt`,`currentPeriodEnd`. `subscriptionGuard`.
`expired_trial`. `subscription:expired`. `SUPER_ADMIN` exento. `Empresa.activo`.
`POST /api/auth/reportar-pago`. `GET /api/auth/metodos-pago`. `formatMoneda`.
No inventar métodos; usar `metodos-pago`. `RoleGuard`. `empty/loading/error`.
`PagosSaaSPage` fluido móvil `clamp`, rejillas `minmax(min(100%,320px),1fr)`.
No scroll horizontal. `.auth-features` no ocultar. `AUTH`.
