# 21 — Páginas públicas

**Propósito:** landing, blog, noticias, legales, descarga, visor precios.
**Ruta:** `/`,`/blog`,`/blog/:slug`,`/descargar`,`/visor`,`/politica-cookies`,
`/politica-privacidad`,`/terminos`. **Rol:** público (+`/visor` `VISOR_ONLY`).
**Páginas:** `LandingPage`,`BlogPage`,`BlogArticlePage`,`DescargarPage`,
`VisorPreciosPage`,`CookiePolicyPage`,`PrivacyPolicyPage`,`TermsPage`,`CookieBanner`.
**Router:** `/api/public`. **CSS:** `css/landing.css`,`css/movil.css`. (+mód.20,22.)

## Endpoints públicos
`GET /api/public/noticias`. (Noticias `Noticia`; `GET /api/activaciones/noticias` admin mód.18.)
`GET /api/public/promociones`? verificar. `GET /api/health`. `GET /api/auth/metodos-pago`.
`/visor` autenticado usa `/api/productos` + `/api/tasa`. `DescargarPage` lee
`/descargas/version.json`. `GET /api/public/noticias`. 
**Noticias:** `imagenUrl`/`videoUrl` URLs externas (YouTube/Vimeo/`.mp4/.webm/.ogg`);
video>imagen; **sin upload**. 

## Reglas
Público sin JWT (salvo `/visor`). `CookieBanner`. Legales. **Móvil sin scroll
horizontal**; rejillas `repeat(auto-fit,minmax(min(100%,320px),1fr))`; `clamp()`;
`flexWrap`. `landing.css`. **No `!important` salvo `movil.css`.** `/visor` `precioVentaReal`,
`formatMoneda`, `aNumero`, tasa empresa. `empty/loading/error`. `RoleGuard VISOR`.
`/descargar` manifiesto `/descargas/version.json` + APK. `LandingPage` `AuthLayout`.
`hero`. `Noticia`. No inventar contenido. `docs/ARQUITECTURA-GESTORPOS.md`.
