# 00 — Contexto, stack y convenciones

## 1. Resumen del sistema

**GestorPOS**: sistema POS y gestor de inventario para Venezuela.

- Multi‑inquilino (SaaS): frontera `empresaId`. `Usuario.rol='EMPRESA'` es el
  dueño; sub‑usuarios `CAJA`/`INVENTARIO`/`VISOR` cuelgan de él
  (`Usuario.empresaId` → padre; `empresaRefId` → registro `Empresa`).
- `SUPER_ADMIN` administra toda la plataforma (`/admin`, `/activaciones`).
- **Moneda base** `Empresa.monedaBase` USD/EUR; **exhibición**
  `Empresa.monedaExhibicion` USD/EUR/VES. **Tasa** por empresa
  `tasaDolar` + `tasaDolarModo` (`AUTO`=BCV diario / `MANUAL`). Nunca global.
- **Suscripción SaaS**: `subscriptionStatus`, `planType`, `trialEndsAt`,
  `currentPeriodEnd`. `subscriptionGuard` bloquea cuentas suspendidas/expiradas
  → `/suscripcion-expirada`. `SUPER_ADMIN` exento.
- **Sin red garantizada**: POS soporta cámara/escáner; hay outbox offline
  (`frontend/src/services/outbox.js`); tasa BCV cacheada; última tasa conocida
  si el BCV no responde.

## 2. Stack

### Frontend (`frontend/`, `http://localhost:5173`, HTTPS self‑signed)
- React 18. Vite 5. React Router 6. Tailwind CSS. CSS Modules.
- `@vitejs/plugin-basic-ssl`, `host:true`, proxy `/api`→`http://127.0.0.1:3001`
  (o `VITE_PROXY_TARGET` / `BACKEND_PORT`). `VITE_API_URL` (def. `/api`).
- Contextos: `AuthContext`, `ThemeContext`, `ToastContext`.
- SPA en producción servida por Netlify; también la misma build en Capacitor
  (Android, `https://localhost`), y `frontend/dist` servido por backend si existe.
- Comandos: `npm run dev`, `npm run build`, `npm test`
  (`node --test src/features/actualizaciones/domain`). No hay linter ni CI.

### Backend (`backend/`, `http://localhost:3001`, prefijo `/api`)
- Node.js + Express. Prisma Client. `decimal.js`. PostgreSQL (prod) / SQLite
  (`DB_PROVIDER=sqlite` o `DATABASE_URL=file:...`; cliente separado
  `backend/src/generated/prisma-sqlite` + middleware numérico).
- JWT `JWT_SECRET` (app **exits** si falta). access 12h + refresh 7d (deslizante) rotado.
  `sessionVersion` revoca. B2B `X-Api-Key`. rate limiting login/registro.
- Comandos raíz: `npm run dev`, `npm run build`, `npm run prisma:generate`,
  `npm run prisma:migrate`, `npm run prisma:seed` (600 productos),
  `npm run prisma:studio`. Dentro de `backend/`: `npm run db:*`,
  `npm run test:ventas-abonos` (28 validaciones).

## 3. Convenciones de código frontend

- **Una página por ruta** en `frontend/src/pages/` (nombre `*Page.jsx`,
  export nombrado). Router en `AppRoutes.jsx`. Layout `components/layout`.
- Componentes reutilizables en `components/`, UI compartida `components/ui/`.
- CSS Modules `*.module.css`, `localsConvention:'camelCaseOnly'`,
  `generateScopedName:'[name]__[local]___[hash:base64:5]'`. No poner estilos
  globales; usar `main.css` para tokens. CamelCase en keys.
- Hooks en `hooks/`, servicios en `services/`, utils en `utils/`,
  constantes en `constants/`, contextos en `context/`.
- `@/` alias → `frontend/src` (también `../`). Iconos con `@iconify/react`
  (`mdi:*`, `simple-icons:*`).
- Naming: componentes `PascalCase`, funciones/hooks `camelCase`, constantes
  `UPPER_SNAKE`. Archivos `*.module.css`. Español en textos de UI.

## 4. Patrones obligatorios (ver `06-REGLAS-NEGOCIO.md` y `05-CONVENCIONES-API.md`)

- **Dinero:** `decimal.js`. `aNumero()`, `precioVentaReal()`, `formatMoneda()`
  de `utils/numero.js`. Prisma `Decimal`→**string**. Nunca `<`/`>` sobre raw.
- **Formularios:** `ValidationRules` + `validateForm`, `FieldError`/`FormError`,
  errores `fields` del backend. `getErrorMessage()`.
- **Listas:** `page`/`limit`, `paginatedResponse`, `ResponsiveTables`, skeletons.
- **Acceso:** `ProtectedRoute allowedRoles`, `RoleGuard`, `useRole`, `ROLE_GROUPS`.
- **Errores:** `ApiError` + `getErrorMessage`; toast `useToast`.
- **Tenancy:** nunca pedir `empresaId` al usuario; sale del JWT.

## 5. Autenticación y sesión (`frontend/src/context/AuthContext.jsx`)

- `localStorage`: `token`, `refreshToken`, `user`, `empresa`.
- `user` = Usuario sanitizado + `empresa`. `empresa` incluye `tasaDolar`,
  `tasaDolarModo`, `tasaDolarActualizadaEn`, `monedaSimbolo`, `monedaCodigo`,
  `monedaBase`, `monedaExhibicion`, `subscriptionStatus`, `planType`, …
- `loginUser(user, token, empresa, refreshToken)`, `logout()`.
- `request()` añade `Authorization: Bearer <token>`; en `401` intenta
  `POST /auth/refresh` **una vez** y reintenta; si falla → `auth:unauthorized`
  → `logout`. `subscription:expired` → `subscriptionStatus='expired_trial'`.
- Login `POST /api/auth/login` `{username,password}` → `{token, refreshToken,
  user, empresa}`; **SUPER_ADMIN → `/admin`**; **EMPRESA → `/dashboard`**.
  MFA opcional (`mfaEnabled`). `POST /api/auth/refresh`. `GET /api/auth/me`.
- Registro `POST /api/auth/register-client`. Ver `modulos/01-autenticacion.md`.

## 6. Entorno

Frontend (`.env`, `.env.local`, `.env.capacitor`):
`VITE_API_URL`, `VITE_PROXY_TARGET`, `BACKEND_PORT`, `VITE_UPDATE_URL`,
`VITE_UPDATE_MANIFEST_URL`. Backend (`backend/.env`): `DATABASE_URL`,
`JWT_SECRET`, `PORT`, `DB_PROVIDER`, `AUDIT_DATABASE_URL`, `ALLOWED_ORIGINS`,
`VOID_CODE`, `TASA_DOLAR_AUTO_UPDATE`, `RESEND_API_KEY`, `ADMIN_*`,
`EMPRESA_*`, `MONEDA_*`, `B2B_API_KEY`. Ver `AGENTS.md` §Env vars.

## 7. Lo que NO es

- No es un framework nuevo: **no añadas dependencias** sin necesidad.
- No hay linter/formateador/CI. No hay i18n: UI en español.
- No uses `localStorage` para datos de negocio sensibles; la sesión ya vive ahí.
