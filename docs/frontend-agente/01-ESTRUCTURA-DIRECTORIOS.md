# 01 — Estructura de directorios y mapa de rutas

## 1. Estructura actual del frontend (`frontend/src`)

```
frontend/
├── index.html                  # #boot-splash + montaje #root
├── vite.config.js              # HTTPS, proxy /api, CSS Modules, chunks
├── netlify.toml                # SPA redirect (root)
├── capacitor.config.json       # app móvil Android
├── src/
│   ├── main.jsx                # providers (Auth/Theme/Toast), QuitarSplash
│   ├── AppRoutes.jsx           # <Routes> públicas + protegidas + Layout
│   ├── assets/
│   ├── constants/              # metodosPago, pagos, anulacionesFactura
│   ├── context/                # AuthContext, ThemeContext, ToastContext
│   ├── hooks/                  # useMediaQuery (QUERY_TELEFONO), ...
│   ├── services/               # api.js (API/request/ApiError), outbox, actualizaciones
│   ├── utils/                  # numero, validation, fechaVenezuela, descargas, ...
│   ├── features/               # módulos feature (ej. actualizaciones/: domain/application/adapters/ui)
│   ├── components/
│   │   ├── ui/                 # Button, FieldError, FormError, CustomSelect, RoleGuard,
│   │   │                       #   Modal, Card, Badge, Table, Toast, NavItem + *.module.css
│   │   ├── layout/             # Layout, Sidebar, Header, BottomNav, ResponsiveTables
│   │   ├── auth/               # AuthLayout, ProtectedRoute
│   │   ├── app/                # ActualizarApk
│   │   ├── dashboard/  widgets/  scanner/  reportes/  CookieBanner
│   ├── pages/                  # una *Page.jsx por ruta (página pública o protegida)
│   └── css/                    # main.css (tokens+reset+Tailwind), landing.css, movil.css
```

## 2. Estructura SUGERIDA para construir con agente (feature‑based)

Si el agente construye **desde cero**, recomendamos **feature‑sliced** manteniendo
lo que ya funciona (`pages` + `components/ui`). Cada módulo de `modulos/` mapea a
una carpeta en `features/`. Estructura mínima por módulo:

```
frontend/src/
├── app/                        # main.jsx, AppRoutes, providers
├── shared/                     # api, ui, utils, hooks, constants (ex components/ui + services + utils)
├── features/
│   └── <modulo>/               # kebab-case. Ver lista abajo.
│       ├── <Modulo>Page.jsx    # ruta; pantalla contenedora (smart)
│       ├── components/         # componentes presentacionales del módulo
│       ├── forms/              # formularios (1 por schema en formularios/schemas)
│       ├── hooks/              # useXxx (estado, fetch, mutaciones)
│       ├── api.js              # funciones que llaman API.* del módulo
│       ├── schema.js           # validación (reutilizar JSON Schema) + constantes
│       └── *.module.css
```

**Módulos (`features/`)** = los 22 de `modulos/`:
`autenticacion`, `dashboard`, `pos`, `ventas`, `pagos`, `cuentas-por-cobrar`,
`caja`, `cotizaciones`, `clientes`, `inventario`, `reportes`, `ganancias`,
`tasa-cambio`, `configuracion`, `usuarios`, `fiscal`, `respaldos`,
`super-admin`, `bitacora`, `pago-saas`, `paginas-publicas`, `app-movil`.

**Regla:** si el proyecto ya es `pages/ + components/`, **no reestructures**;
agrega páginas y componentes siguiendo el estilo existente. La restructuración
feature‑based es opcional, no obligatoria.

## 3. Convención de nombres de página ↔ ruta (actual)

| Ruta | Página | `allowedRoles` | Módulo |
|------|--------|----------------|--------|
| `/` | `LandingPage` | pública | 21 |
| `/login` | `LoginPage` | pública | 01 |
| `/registro` | `RegisterPage` | pública | 01 / 20 |
| `/pagos-saas` | `PagosSaaSPage` | pública | 20 |
| `/suscripcion-expirada` | `SuscripcionExpiradaPage` | `ProtectedRoute` | 01 / 20 |
| `/visor` | `VisorPreciosPage` | `ROLE_GROUPS.VISOR_ONLY` | 21 |
| `/blog`, `/blog/:slug` | `BlogPage`, `BlogArticlePage` | pública | 21 |
| `/descargar` | `DescargarPage` | pública | 21/22 |
| `/politica-cookies`, `/politica-privacidad`, `/terminos` | … | pública | 21 |
| `/dashboard` | `DashboardPage` | todos (Layout) | 02 |
| `/pos` | `PosPage` | `VENTAS` | 03 |
| `/ventas` | `VentasPage` | `VENTAS` | 04 |
| `/caja` | `CajaPage` | `VENTAS` | 07 |
| `/cotizaciones` | `CotizacionesPage` | `VENTAS` | 08 |
| `/clientes` | `ClientesPage` | `VENTAS` | 09 |
| `/cxc`, `/cxc/:id` | `CxcPage`, `CxcDetailPage` | `VENTAS` | 06 |
| `/pagos-anulados` | `PagosAnuladosPage` | `VENTAS` | 05 |
| `/inventario` | `InventarioPage` | `INVENTARIO` | 10 |
| `/reportes` | `ReportesPage` | `REPORTES` | 11 |
| `/ganancias`, `/ganancias-report` | `GananciasPage`, `GananciasReportPage` | `ProtectedRoute` | 12 |
| `/usuarios` | `UsuariosPage` | `ADMIN_ONLY` | 15 |
| `/config` | `ConfigPage` | `ADMIN_ONLY` | 14/13/16/17 |
| `/bitacora` | `BitacoraPage` | `ADMIN_ONLY` | 19 |
| `/admin` | `AdminPage` | `SUPER_ADMIN_ONLY` | 18 |
| `/activaciones` | `ActivacionesPage` | `SUPER_ADMIN_ONLY` | 18 |
| `/pruebas/facturas` | `PruebasFacturasPage` | `SUPER_ADMIN_ONLY` + `import.meta.env.DEV` | — |
| `*` | `<Navigate to="/dashboard" replace/>` | — | — |

Catch‑all → `/dashboard`. Login redirige `SUPER_ADMIN→/admin`, resto→`/dashboard`.

## 4. Mapa ruta → módulo → endpoints (resumen)

Detalle por módulo en `modulos/`. Endpoints completos en `05-CONVENCIONES-API.md`
y `backend/src/routes/*`. Base `/api`. Todas las rutas bajo `/api` (salvo
`/api/auth/*`, `/api/public/*`, `/api/v1/b2b/*`, `/api/health`, `/api/tasa/bcv`
ya autenticada…) requieren **JWT** + **subscriptionGuard**.

## 5. Patrones de componente

- Página contenedora (`*Page.jsx`): estado, fetch, handlers; renderiza UI.
- Formularios controlados; `loading`/`error`/`success`; deshabilita submit mientras envía.
- `ProtectedRoute` + `RoleGuard`; `RoleGuard fallback`.
- Estados: `idle | loading | success | error`, `empty`, `paginating`.
- `FieldError`, `FormError`, `FormSuccess`, `Toast`, `Modal`, `Card`, `Badge`.

## 6. Salida recomendada para el agente

Cuando se pida "crea el módulo X", el agente debe entregar:

```
features/<x>/
  <X>Page.jsx
  components/*.jsx
  forms/*.jsx
  hooks/use<X>.js
  api.js
  schema.js (o reutilizar formularios/schemas/<form>.json)
  *.module.css
```
con rutas registradas, permisos, estados, validación, accesibilidad y manejo de
errores, **consistente** con `modulos/NN-x.md`.
