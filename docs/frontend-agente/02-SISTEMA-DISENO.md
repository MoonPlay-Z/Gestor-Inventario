# 02 — Sistema de diseño

## 1. CSS Modules

- Todo estilo de componente en `*.module.css`. Sin CSS global por componente.
- Vite: `localsConvention:'camelCaseOnly'` → `styles.btnPrimary`;
  `generateScopedName:'[name]__[local]___[hash:base64:5]'`.
- `import styles from './X.module.css'`. CSS global solo `css/main.css`
  (tokens, reset, Tailwind), `css/landing.css`, `css/movil.css`.
- Reutiliza los CSS de `components/ui`: `Button.module.css`, `Modal.module.css`,
  `Form.module.css`, `Table.module.css`, `Badge.module.css`, `Toast.module.css`,
  `Card.module.css`. Re‑exportados como `buttonStyles`, `formStyles`, etc.

## 2. Tokens y temas (`css/main.css` + `ThemeContext`)

- Tema **claro/oscuro** vía `ThemeContext`; variables CSS (no valores a fuego).
- Primitivas compartidas; no dupliques. Escala espaciadora; `clamp()` para móvil.
- Patrón público móvil sin media queries inline:
  `padding:'Xpx clamp(16px,4vw,32px)'`, rejillas
  `repeat(auto-fit,minmax(min(100%,320px),1fr))`, `flexWrap:'wrap'`.
- Tipografía: jerarquía clara, `max-width` de lectura, no recortar sin `title`.
- Color: contraste WCAG AA, estados `danger/success/warning/info`, no depender
  solo del color para señalar error (icono + texto).

## 3. Componentes compartidos (`@/components/ui`, barrel `index.js`)

| Componente | Uso |
|-----------|-----|
| `Button` | acción; variantes/tamaños; estado `loading`; `styles.btn*`. |
| `FieldError` / `FieldSuccess` | error/éxito por campo (`role="alert"`). |
| `FormError` / `FormSuccess` | error/éxito de formulario. |
| `CustomSelect` | `<select>` accesible estilado. |
| `RoleGuard` | `roles`, `fallback`, `invert`; `useRole`. |
| `NavItem` / `NavSection` | navegación. |
| `Modal` | diálogo accesible (`Modal.module.css`). |
| `Card` | contenedor. |
| `Badge` | estados (PENDING/PAID/…). |
| `Table` + `ResponsiveTables` | listas; responsive. |
| `Toast` | `useToast()`. |
| `ReceiptModal`, `CierreTurnoModal`, `CashRegisterReport`, `CSSModulesExamples` | específicos. |

Layout: `Layout`, `Sidebar`, `Header`, `BottomNav`, `ResponsiveTables`.
Auth: `AuthLayout`, `ProtectedRoute`. App: `ActualizarApk`, `CookieBanner`.

## 4. Formularios

- Controlados; `label htmlFor` + `id`; `aria-invalid`, `aria-describedby`,
  `aria-required`, `role="alert"`. `required` + `noValidate` (validación propia).
- `ValidationRules` (`required`, `email`, `minLength`, `maxLength`, `numeric`,
  `positive`, `phone`, `rif`, `username`, `password`, `passwordStrength`, …)
  + `validateForm()`. `getErrorMessage()`.
- Inputs numéricos para dinero: `inputMode="decimal"`, `type="text"` (no `number`
  para evitar locales), `aNumero()`. No `step` con floats críticos.
- Submit: `loading`, `aria-busy`, deshabilitar; `FormError`; éxito; reset.
- Mapear `ApiError.fields` a campo; mostrar `message`. `fields` = `{campo: msg}`.
- Confirmaciones destructivas (anular, borrar): diálogo + texto literal `anular`
  + (rol CAJA) código de supervisor + motivo + descripción 10..500.

## 5. Accesibilidad (WCAG 2.1 AA)

- Semántica (`button`, `nav`, `main`, `table`, `form`), `aria-*`, `role`.
- Foco visible; orden de tab; `aria-live` para toasts/async; `aria-current` en nav.
- `label`/`aria-label`; `alt`; contraste; no `div` clicable sin rol/teclado.
- Estados comunicados con texto/icono, no solo color. `prefers-reduced-motion`.
- `target` ≥44px. `Esc` cierra modal; foco atrapado; restaura foco.

## 6. Móvil / App nativa (Capacitor)

- `useMediaQuery` `QUERY_TELEFONO`; layout móvil (dock + cajón vs sidebar).
- Safe‑area: `--inset-*` → `--safe-*`; **no** `env(safe-area-inset-*)`.
  `#main-content`, `.landing-root`, `Sidebar`, `BottomNav`, `.pos-mobile-bar`, `AuthLayout`.
- Sin scroll horizontal (`/login`, `/registro` no scrollean en horizontal;
  rejillas `minmax(min(100%,…),1fr)`).
- `/login` y `/registro` sin scroll en horizontal; registro rejilla 2×2.
- Descargas: `AndroidDownloads`, `src/utils/descargas.js`, blob intercept.
- App móvil completa: `docs/ARQUITECTURA-APP-MOVIL.md`. Ver `modulos/22-app-movil.md`.

## 7. Responsive

- Mobile‑first. `useMediaQuery`. `BottomNav` en móvil, `Sidebar` en desktop.
- Tablas → tarjetas en pantallas chicas (`ResponsiveTables`). No `min-width`
  que fuerce scroll horizontal en el body. POS con layout propio + barra móvil.

## 8. UX obligatoria

- **Estados:** `loading`, `empty`, `error`, `success`, `disabled`, `skeleton`.
- **Optimista con cuidado**; reintento; mensajes claros en español; **nunca**
  ocultar errores; no mostrar "éxito" si la API falló.
- **Dinero formateado** `formatMoneda`, símbolo/moneda, no `NaN`, no `undefined`.
- **Confirmación** para acciones irreversibles (anular, borrar, cerrar caja,
  anular pago, anular factura, purgar, restaurar…).
- **POS rápido:** escáner, búsqueda, atajos, feedback inmediato, **idempotencia**
  (`requestId`), guard contra doble envío, caja abierta, cálculo en vivo.
