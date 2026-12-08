// Guard de rutas para el frontend de GestorPOS (TanStack Start).
//
// - Rutas públicas (sin sesión): auth + info + descargas/blog.
// - Rutas protegidas: requieren token; si la suscripción venció y no es
//   SUPER_ADMIN redirigen a /suscripcion-expirada.
// - Algunas rutas tienen roles permitidos (basado en el legacy ROLE_GROUPS).

import type { Rol } from './auth-store';

export const PUBLIC_PATHS: ReadonlySet<string> = new Set([
  '/login',
  '/registro',
  '/pagos-saas',
  '/blog',
  '/landing',
  '/descargar',
  '/privacidad',
  '/terminos',
]);

const PUBLIC_PREFIXES: readonly string[] = ['/blog/'];

export const REQUIRED_ROLES: Readonly<Record<string, readonly Rol[]>> = {
  '/inicio': ['SUPER_ADMIN', 'EMPRESA', 'CAJA', 'INVENTARIO', 'VISOR'],
  '/dashboard': ['SUPER_ADMIN', 'EMPRESA', 'CAJA', 'INVENTARIO', 'VISOR'],
  '/pos': ['EMPRESA', 'CAJA', 'SUPER_ADMIN'],
  '/cotizaciones': ['EMPRESA', 'CAJA', 'SUPER_ADMIN'],
  '/ventas': ['EMPRESA', 'CAJA', 'SUPER_ADMIN'],
  '/caja': ['EMPRESA', 'CAJA', 'SUPER_ADMIN'],
  '/cxc': ['EMPRESA', 'CAJA', 'SUPER_ADMIN'],
  '/pagos-anulados': ['EMPRESA', 'CAJA', 'SUPER_ADMIN'],
  '/inventario': ['EMPRESA', 'INVENTARIO', 'SUPER_ADMIN'],
  '/clientes': ['EMPRESA', 'CAJA', 'SUPER_ADMIN'],
  '/reportes': ['EMPRESA', 'CAJA', 'SUPER_ADMIN'],
  '/ganancias': ['SUPER_ADMIN', 'EMPRESA', 'CAJA', 'INVENTARIO', 'VISOR'],
  '/ganancias-report': ['SUPER_ADMIN', 'EMPRESA', 'CAJA', 'INVENTARIO', 'VISOR'],
  '/usuarios': ['EMPRESA', 'SUPER_ADMIN'],
  '/activaciones': ['SUPER_ADMIN'],
  '/admin': ['SUPER_ADMIN'],
  '/config': ['EMPRESA', 'SUPER_ADMIN'],
  '/bitacora': ['EMPRESA', 'SUPER_ADMIN'],
  '/visor': ['EMPRESA', 'CAJA', 'INVENTARIO', 'VISOR', 'SUPER_ADMIN'],
};

export function isPublicPath(pathname: string): boolean {
  if (PUBLIC_PATHS.has(pathname)) return true;
  return PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

export function getRequiredRoles(pathname: string): readonly Rol[] | null {
  const keys = Object.keys(REQUIRED_ROLES).sort((a, b) => b.length - a.length);
  for (const key of keys) {
    if (pathname === key || pathname.startsWith(`${key}/`)) {
      return REQUIRED_ROLES[key] ?? null;
    }
  }
  // Rutas de gestión general (tasa, movimientos, proveedores, fiscal, respaldos,
  // perfil, ayuda, ...) solo exigen sesión; sin roles restringidos.
  return null;
}
