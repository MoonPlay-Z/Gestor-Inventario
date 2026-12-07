import { createContext, useContext, useCallback, useMemo, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { API, type Permiso } from "@/lib/api";
import { qk } from "@/lib/queries/keys";

export type RoleId = "SUPER_ADMIN" | "EMPRESA" | "CAJA" | "INVENTARIO" | "VISOR";

export interface RoleMeta {
  id: RoleId;
  label: string;
  shortLabel: string;
  group: "Global" | "Empresa" | "Subusuario";
  description: string;
  defaultPath: string;
  allowedPaths: readonly string[];
}

export const ROLES: readonly RoleMeta[] = [
  {
    id: "SUPER_ADMIN",
    label: "Superadmin",
    shortLabel: "Superadmin",
    group: "Global",
    description: "Administración global de empresas, activaciones, pagos anulados y auditoría.",
    defaultPath: "/admin",
    allowedPaths: [
      "/",
      "/inicio",
      "/admin",
      "/activaciones",
      "/pagos-anulados",
      "/pagos-saas",
      "/usuarios",
      "/bitacora",
      "/respaldos",
      "/config",
      "/perfil",
    ],
  },
  {
    id: "EMPRESA",
    label: "Empresa",
    shortLabel: "Empresa",
    group: "Empresa",
    description: "Gestión completa de su empresa, ventas, caja, inventario, reportes y subusuarios.",
    defaultPath: "/",
    allowedPaths: [
      "/",
      "/inicio",
      "/pos",
      "/ventas",
      "/cxc",
      "/caja",
      "/inventario",
      "/movimientos",
      "/proveedores",
      "/visor",
      "/clientes",
      "/cotizaciones",
      "/reportes",
      "/ganancias",
      "/tasa",
      "/usuarios",
      "/config",
      "/fiscal",
      "/respaldos",
      "/bitacora",
      "/pagos-saas",
      "/perfil",
    ],
  },
  {
    id: "CAJA",
    label: "Subusuario · Caja",
    shortLabel: "Caja",
    group: "Subusuario",
    description: "Punto de venta, apertura y cierre de su propia caja, ventas y cobros.",
    defaultPath: "/pos",
    allowedPaths: ["/", "/inicio", "/pos", "/caja", "/ventas", "/cxc", "/clientes", "/visor", "/perfil"],
  },
  {
    id: "INVENTARIO",
    label: "Subusuario · Inventario",
    shortLabel: "Inventario",
    group: "Subusuario",
    description: "Control de productos, precios, existencias, proveedores y movimientos de stock.",
    defaultPath: "/inventario",
    allowedPaths: [
      "/",
      "/inicio",
      "/inventario",
      "/movimientos",
      "/proveedores",
      "/visor",
      "/cotizaciones",
      "/perfil",
    ],
  },
  {
    id: "VISOR",
    label: "Subusuario · Visor",
    shortLabel: "Visor",
    group: "Subusuario",
    description: "Consulta de precios y catálogo sin modificar registros.",
    defaultPath: "/visor",
    allowedPaths: ["/", "/inicio", "/visor", "/perfil"],
  },
] as const;

interface RoleContextValue {
  role: RoleMeta;
  setRoleId: (id: RoleId) => void;
  /** Catálogo de permisos (modulo + accion) consumido desde el backend: GET /api/roles/permisos. */
  permisos: Permiso[];
  cargandoPermisos: boolean;
  errorPermisos: unknown;
  /** Acceso a nivel de módulo derivado del catálogo del backend + rutas permitidas del rol. */
  puedeModulo: (modulo: string) => boolean;
}

const RoleContext = createContext<RoleContextValue>({
  role: ROLES[1]!,
  setRoleId: () => {},
  permisos: [],
  cargandoPermisos: false,
  errorPermisos: null,
  puedeModulo: () => false,
});

/** Rutas que componen cada módulo del catálogo de permisos del backend. */
const MODULOS_ACCESO: Record<string, readonly string[]> = {
  facturas: ["/pos", "/ventas", "/cxc"],
  productos: ["/inventario", "/movimientos", "/proveedores", "/visor"],
  caja: ["/caja", "/pos"],
  clientes: ["/clientes", "/cxc"],
  cotizaciones: ["/cotizaciones", "/inventario"],
  reportes: ["/reportes", "/ganancias", "/ganancias-report"],
};

export function RoleProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const role = ROLES.find((r) => r.id === user?.rol) ?? ROLES[1]!;
  const { data: permisosBackend, isLoading: cargandoPermisos, error: errorPermisos } = useQuery({
    queryKey: qk.permisos(),
    queryFn: () => API.getPermisos(),
  });
  const permisos = permisosBackend ?? [];

  const puedeModulo = useCallback(
    (modulo: string): boolean => {
      if (role.id === "SUPER_ADMIN" || role.id === "EMPRESA") return true;
      const paths = MODULOS_ACCESO[modulo] ?? [];
      const moduloHabilitado = paths.some((p) => role.allowedPaths.includes(p));
      if (!moduloHabilitado) return false;
      // El catálogo del backend agrupa permisos por modulo: si el modulo tiene
      // al menos un permiso asignado, el rol puede acceder a las rutas del módulo.
      const relacionados = permisos.filter((p) => p.modulo === modulo);
      return relacionados.length > 0;
    },
    [role, permisos],
  );

  const value = useMemo(
    () => ({
      role,
      setRoleId: () => {},
      permisos,
      cargandoPermisos,
      errorPermisos,
      puedeModulo,
    }),
    [role, permisos, cargandoPermisos, errorPermisos, puedeModulo],
  );

  return <RoleContext.Provider value={value}>{children}</RoleContext.Provider>;
}

export function useRole() {
  return useContext(RoleContext);
}