import { createContext, useContext, type ReactNode } from "react";
import { useAuth } from "@/lib/auth";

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
    description: "Consulta de precios, catálogo y reportes sin modificar registros.",
    defaultPath: "/visor",
    allowedPaths: ["/", "/inicio", "/visor", "/inventario", "/reportes", "/perfil"],
  },
] as const;

interface RoleContextValue {
  role: RoleMeta;
  setRoleId: (id: RoleId) => void;
}

const RoleContext = createContext<RoleContextValue>({
  role: ROLES[1]!,
  setRoleId: () => {},
});

export function RoleProvider({ children }: { children: ReactNode }) {
  // El rol efectivo lo define la sesión del backend, nunca un selector local.
  const { user } = useAuth();
  const role = ROLES.find((r) => r.id === user?.rol) ?? ROLES[1]!;
  return (
    <RoleContext.Provider value={{ role, setRoleId: () => {} }}>
      {children}
    </RoleContext.Provider>
  );
}

export function useRole() {
  return useContext(RoleContext);
}