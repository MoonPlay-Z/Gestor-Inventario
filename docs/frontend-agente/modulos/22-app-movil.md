# 22 — App móvil (Capacitor)

**Propósito:** misma web en Android nativo + actualización APK. **Rol:** todos.
**Docs:** `docs/ARQUITECTURA-APP-MOVIL.md`,`docs/diseno-movil.md`,`docs/movil.md`.
**Frontend:** `frontend/android`,`capacitor.config.json`. 

## Capacitor 6
- `https://localhost` (contexto seguro; cámara/PWA). HTTP claro solo dev
  `network_security_config.xml`. `VITE_API_URL` `.env.capacitor`. `build:capacitor`.
- **Pantalla completa inmersiva**; insets `--inset-*`→`--safe-*`; **no** `env(safe-area-inset-*)`.
  `#main-content`,`.landing-root`,`Sidebar`,`BottomNav`,`.pos-mobile-bar`,`AuthLayout`.
- **Horizontal:** `QUERY_TELEFONO` `useMediaQuery`; `movil.css`. Sin scroll horizontal.
- `/login`,`/registro` sin scroll horizontal; rejilla 2×2; `.reg-*`. 
- **Permisos en contexto:** `CAMERA`,`ACCESS_FINE/COARSE_LOCATION`; escáner 1er uso.
  **No** contactos. **No** notificaciones. `allowBackup=false`.
- **Descargas:** `window.AndroidDownloads`, `utils/descargas.js`, MediaStore; blob no descarga.
- **Splash:** `#boot-splash`, `QuitarSplash`, `SplashScreen`. 
- `useMediaQuery`,`ResponsiveTables`,`BottomNav`. POS móvil. `formatMoneda`.

## Actualización APK (sin tienda)
- Manifiesto `frontend/public/descargas/version.json`
  `{versionCode,versionName,url(https abs),size,sha256,publishedAt,minVersionCode,notes}`.
- Publicación `npm run apk:publicar -- --bump --notas … [--forzar] [--republicar]`.
  Keystore `frontend/android/keystore.properties`+`gestorpos-release.keystore` (**respaldar**;
  perder rompe updates). **In‑place misma keystore**. 
- `features/actualizaciones/` fachada `services/actualizaciones.js` (domain/application/adapters/ui
  `useActualizacion`; `ActualizarApk` solo pinta). `App.getInfo().build`.
  **≤1×/día**; reintento 30min; salta `/pos`,`/caja`; no avisa con outbox. `minVersionCode`.
  `REQUEST_INSTALL_PACKAGES`. SHA‑256 + `packageName`+`versionCode`+firma. 
  **Sin estados sin salida** (`maquinaEstados`,`puedeCerrar`; `npm test`). `window.AndroidUpdates`.
  `VITE_UPDATE_URL`,`VITE_UPDATE_MANIFEST_URL`. Netlify CORS `version.json`.
- **Outbox offline** `services/outbox.js`. **No** avisar update con ventas pendientes. `requestId`.
- `docs/ARQUITECTURA-APP-MOVIL.md`. No reconstruir nativo sin necesidad. 
