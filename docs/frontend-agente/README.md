# Frontend Agent Kit — WindyTech POS

> Paquete de **estructura de módulos, formularios e información necesaria** para
> construir (o reconstruir) el frontend de **WindyTech POS** con un agente de IA.
> Todo está fundamentado en el código real del repo: `backend/src/routes/*`,
> `backend/prisma/schema.prisma`, `frontend/src/*`, `AGENTS.md` y
> `docs/ARQUITECTURA-GESTORPOS.md`.

El sistema es un **POS y gestor de inventario para Venezuela**:

- **Backend:** Node.js + Express + Prisma (`backend/`, puerto 3001, prefijo `/api`).
  PostgreSQL en producción, SQLite opcional. Moneda base **USD** (o EUR),
  exhibición **USD/EUR/VES**, tasa de cambio **por empresa** (BCV + MANUAL),
  multi‑inquilino por `empresaId`. Roles `SUPER_ADMIN`, `EMPRESA`, `CAJA`,
  `INVENTARIO`, `VISOR`. `decimal.js` para todo el dinero.
- **Frontend:** React 18 + Vite 5 + React Router 6 + Tailwind + CSS Modules
  (`frontend/`, puerto 5173). SPA. App móvil con Capacitor 6 (misma web).
- **Idioma de UI:** español. **Zona horaria:** Venezuela (UTC‑4).

---

## 1. Cómo usar este kit con un agente de IA

1. Copia esta carpeta (`docs/frontend-agente/`) al repo donde el agente trabajará.
2. Abre **`PROMPT-AGENTE.md`**, copia el prompt y pégalo como instrucción del agente.
3. Indícale también `AGENTS.md`, `docs/ARQUITECTURA-GESTORPOS.md` y este kit.
4. Pídele que trabaje **módulo por módulo**, usando:
   - `modulos/NN-*.md` → propósito, rutas, permisos, endpoints, formularios, estados, reglas.
   - `formularios/schemas/*.json` → **JSON Schema** machine‑readable de cada formulario.
   - `05-CONVENCIONES-API.md` → contrato HTTP, errores, paginación, moneda/tasa.
   - `06-REGLAS-NEGOCIO.md` → reglas duras del dominio (POS, pagos, CxC, caja, anulaciones).
5. Verifica con `npm run build` y `npm run dev`, y contra un backend sembrado
   (`npm run prisma:seed`, usuario demo). Suite de ventas/abonos del backend:
   `cd backend && npm run test:ventas-abonos`.

> **Nota honesta:** el frontend actual ya implementa estos módulos
> (`frontend/src/pages/*`). Este kit sirve para (a) construir un frontend nuevo
> contra el mismo backend, (b) rehacer/restylizar el actual, o (c) generar
> pantallas módulo por módulo. Cuando ya existe una página, el agente debe
> **consultarla y mantener sus convenciones**, no reinventar.

---

## 2. Contenido

| Archivo | Qué contiene |
|---------|--------------|
| [`PROMPT-AGENTE.md`](PROMPT-AGENTE.md) | Prompt listo para pegarle al agente de IA. |
| [`00-CONTEXTO-STACK.md`](00-CONTEXTO-STACK.md) | Stack, comandos, entorno, convenciones de código, estado de autenticación. |
| [`01-ESTRUCTURA-DIRECTORIOS.md`](01-ESTRUCTURA-DIRECTORIOS.md) | **Estructura de directorios** (actual + sugerida feature‑based) y mapa ruta→página→módulo. |
| [`02-SISTEMA-DISENO.md`](02-SISTEMA-DISENO.md) | Sistema de diseño: CSS Modules, tokens, componentes UI compartidos, móvil, accesibilidad. |
| [`03-ROLES-Y-PERMISOS.md`](03-ROLES-Y-PERMISOS.md) | Roles, grupos, `ProtectedRoute`, `RoleGuard`, permisos dinámicos, suscripción SaaS. |
| [`04-MODELO-DATOS.md`](04-MODELO-DATOS.md) | Modelo de datos (Prisma): entidades, enums, multi‑tenancy, campos. |
| [`05-CONVENCIONES-API.md`](05-CONVENCIONES-API.md) | Convenciones HTTP: auth, error shape, paginación, **moneda/tasa**, tenancy, idempotencia. |
| [`06-REGLAS-NEGOCIO.md`](06-REGLAS-NEGOCIO.md) | Reglas de negocio obligatorias (patrón canónico de ventas/abonos, anulaciones, caja, CxC). |
| [`modulos/`](modulos/README.md) | **Un archivo por módulo** con endpoints, formularios, estados y permisos. |
| [`formularios/`](formularios/README.md) | **JSON Schema** de cada formulario + ejemplos + guía de validación. |

---

## 3. Los 22 módulos

| # | Módulo | Ruta(s) frontend | Página actual | Router backend |
|---|--------|------------------|---------------|----------------|
| 01 | Autenticación | `/login`, `/registro`, `/suscripcion-expirada` | `LoginPage`, `RegisterPage`, `SuscripcionExpiradaPage` | `/api/auth`, `/api/public` |
| 02 | Dashboard | `/dashboard` | `DashboardPage` | `GET /api/dashboard` |
| 03 | Punto de venta (POS) | `/pos` | `PosPage` | `/api/facturas`, `/api/productos`, `/api/clientes`, `/api/caja`, `/api/config`, `/api/tasa` |
| 04 | Ventas / Facturas | `/ventas` | `VentasPage` | `/api/facturas`, `/api/pagos`, `/api/fiscal` |
| 05 | Pagos | (dentro de ventas/POS/CxC) + `/pagos-anulados` | `PagosAnuladosPage`, `ReceiptModal` | `/api/pagos` |
| 06 | Cuentas por cobrar (CxC) | `/cxc`, `/cxc/:id` | `CxcPage`, `CxcDetailPage` | `/api/cxc` |
| 07 | Caja | `/caja` | `CajaPage` | `/api/caja`, `/api/reportes/caja`, `/api/fiscal` |
| 08 | Cotizaciones | `/cotizaciones` | `CotizacionesPage` | `/api/cotizaciones` |
| 09 | Clientes | `/clientes` | `ClientesPage` | `/api/clientes` |
| 10 | Inventario / Productos | `/inventario` | `InventarioPage` | `/api/productos` |
| 11 | Reportes | `/reportes` | `ReportesPage` | `/api/reportes` |
| 12 | Ganancias | `/ganancias`, `/ganancias-report` | `GananciasPage`, `GananciasReportPage` | `/api/reportes`, `GET /api/dashboard` |
| 13 | Tasa de cambio | (widget + alerta en `Layout`) + `/api/tasa` | `DolarWidget`, `AlertaTasaDolar` | `/api/tasa`, `/api/config/tasa-*` |
| 14 | Configuración de empresa | `/config` | `ConfigPage` | `/api/config`, `/api/tasa` |
| 15 | Usuarios y roles | `/usuarios` | `UsuariosPage` | `/api/usuarios`, `/api/roles` |
| 16 | Fiscal | (dentro de `/config` y `/ventas`) | — | `/api/fiscal` |
| 17 | Respaldos | (dentro de `/config`) | — | `/api/backup` |
| 18 | Panel Super Admin | `/admin`, `/activaciones` | `AdminPage`, `ActivacionesPage` | `/api/activaciones`, `/api/v1/b2b` |
| 19 | Bitácora / Auditoría | `/bitacora` | `BitacoraPage` | `/api/bitacora` |
| 20 | Pago SaaS / Activación | `/pagos-saas`, `/suscripcion-expirada` | `PagosSaaSPage`, `SuscripcionExpiradaPage` | `/api/auth/reportar-pago`, `/api/auth/metodos-pago`, `/api/activaciones/*` |
| 21 | Páginas públicas | `/`, `/blog`, `/blog/:slug`, `/descargar`, `/visor`, legales | `LandingPage`, `BlogPage`, `BlogArticlePage`, `DescargarPage`, `VisorPreciosPage`, … | `/api/public/*` |
| 22 | App móvil (Capacitor) | (misma web) | `ActualizarApk`, `Capacitor` | reusa backend + `/descargas/version.json` |

Detalle completo en [`modulos/`](modulos/README.md).

---

## 4. Regla de oro para el agente

**No inventes endpoints, campos ni comportamientos.** Todo lo de este kit está
verificado contra el código real. Si algo no está aquí, léelo en
`backend/src/routes/*.js` o pregunta. El backend es la **fuente de verdad**;
el frontend solo valida en UX, nunca confía en sí mismo.

Responde siempre en **español**. Construye con los componentes compartidos, no
con estilos sueltos. **Nunca** uses `parseFloat`/`parseInt`/aritmética `+`/`-`
para dinero, y **nunca** compares montos con `<`/`>` sobre valores crudos del
backend (son `string`): usa `aNumero()`, `decimal.js`, o `.gt()/.lt()`.
