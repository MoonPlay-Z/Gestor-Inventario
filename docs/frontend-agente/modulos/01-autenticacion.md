# 01 — Autenticación

**Propósito:** login, registro de empresa, sesión, refresh, MFA, recuperación de
suscripción. **Roles:** público + todos autenticados. **Página:** `LoginPage`,
`RegisterPage`, `SuscripcionExpiradaPage`, `AuthLayout`, `ProtectedRoute`.
**Router:** `/api/auth`, `/api/public`, `subscriptionGuard`.

## Rutas
`/login`, `/registro`, `/suscripcion-expirada` (ProtectedRoute). Post‑login:
`SUPER_ADMIN→/admin`, `EMPRESA→/dashboard`. Catch‑all→`/dashboard`.

## Endpoints
- `POST /api/auth/login` `{username,password}` → `{token,refreshToken,user,empresa}` (+MFA).
- `POST /api/auth/refresh` `{refreshToken}` → `{token,refreshToken}`.
- `GET /api/auth/me`. `POST /api/auth/register-client`. `POST /api/auth/register-remote`.
- `GET /api/auth/metodos-pago`. `POST /api/auth/reportar-pago` (mód.20).
- `GET /api/health`, `GET /api/public/*`. rate limit. `sessionVersion`. `mfaEnabled`.
- `POST /api/auth/logout` no asumir; limpia local + backend invalida.

## Formularios (schemas)
- `auth/login.json` — `username`,`password`. (`ValidationRules.required`.)
- `auth/registro-empresa.json` — empresa + admin + consentimientos + `promoCodigo?`.
  Ver `formularios/schemas/registro-empresa.json`. (register-client.)
- Verifica payload exacto en `backend/src/routes/auth.js` `register-client`.

## Estados
`idle|submitting|error`. `login`, `loggingOut`. `subscriptionStatus`. `mfa`.

## Sesión (`AuthContext`)
`localStorage token/refreshToken/user/empresa`. `loginUser`,`logout`,`useAuth`.
`AuthLayout` público. `empresa` con `tasaDolar`,`moneda*`,`subscriptionStatus`.

## Reglas
No guardar `passwordHash`. No `empresaId` manual. `auth:unauthorized`→logout.
`subscription:expired`→`/suscripcion-expirada`. No desarrollar sin backend `JWT_SECRET`.
`username` `/^[a-zA-Z0-9_]+$/`. `email` válido. **Contraseña:** login req; `register-client` min **8**;
`/api/usuarios` POST/PUT min **4**; `reset-password` min **4**; `ValidationRules.password`=6 es UX.
`register-client` `{username,password,nombre}` + `location*`; crea `Empresa` `rif=PENDIENTE-…`, trial 7d,
auto-login `{token,usuario}` (sin `refreshToken`); `nombre`=empresa; rol `EMPRESA`. Ver `formularios/schemas/registro-empresa.json`.
