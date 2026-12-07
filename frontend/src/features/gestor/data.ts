import {
  LayoutDashboard,
  ShoppingCart,
  ReceiptText,
  Wallet,
  Package,
  Users,
  ClipboardList,
  ChartNoAxesCombined,
  TrendingUp,
  ArrowLeftRight,
  Settings2,
  ShieldCheck,
  Landmark,
  DatabaseBackup,
  Building2,
  ScrollText,
  CreditCard,
  Smartphone,
  CircleHelp,
  FileX2,
  Truck,
  ArrowDownUp,
  Eye,
  UserCircle2,
  Home,
} from "lucide-react";

// Catálogo de navegación de la app. Los datos de negocio (productos, ventas,
// clientes, proveedores, movimientos y gráficas) viven en el backend y se
// consumen desde `src/lib/api.ts`; aquí solo se definen las rutas y sus iconos.
export const navigation = [
  {
    title: "PRINCIPAL",
    items: [
      { path: "/inicio", label: "Inicio", icon: Home },
      { path: "/", label: "Resumen general", icon: LayoutDashboard },
      { path: "/pos", label: "Punto de venta", icon: ShoppingCart },
      { path: "/ventas", label: "Ventas y facturas", icon: ReceiptText },
      { path: "/cxc", label: "Cuentas por cobrar", icon: Wallet },
      { path: "/caja", label: "Caja", icon: Landmark },
    ],
  },
  {
    title: "GESTIÓN",
    items: [
      { path: "/inventario", label: "Inventario", icon: Package },
      { path: "/movimientos", label: "Movimientos", icon: ArrowDownUp },
      { path: "/proveedores", label: "Proveedores", icon: Truck },
      { path: "/clientes", label: "Clientes", icon: Users },
      { path: "/visor", label: "Visor de precios", icon: Eye },
      { path: "/cotizaciones", label: "Cotizaciones", icon: ClipboardList },
      { path: "/reportes", label: "Reportes", icon: ChartNoAxesCombined },
      { path: "/ganancias", label: "Ganancias", icon: TrendingUp },
    ],
  },
  {
    title: "ADMINISTRACIÓN",
    items: [
      { path: "/tasa", label: "Tasa de cambio", icon: ArrowLeftRight },
      { path: "/usuarios", label: "Usuarios y roles", icon: ShieldCheck },
      { path: "/config", label: "Configuración", icon: Settings2 },
      { path: "/fiscal", label: "Fiscal", icon: ReceiptText },
      { path: "/respaldos", label: "Respaldos", icon: DatabaseBackup },
      { path: "/bitacora", label: "Bitácora", icon: ScrollText },
      { path: "/pagos-anulados", label: "Pagos anulados", icon: FileX2 },
      { path: "/admin", label: "Empresas", icon: Building2 },
      { path: "/activaciones", label: "Activaciones", icon: ShieldCheck },
      { path: "/pagos-saas", label: "Suscripción", icon: CreditCard },
    ],
  },
] as const;
export type NavigationItem = (typeof navigation)[number]["items"][number];
export const navigationItems = navigation.flatMap<NavigationItem>((group) => [...group.items]);
export const extraNavigation = [
  { path: "/perfil", label: "Mi perfil y rol", icon: UserCircle2 },
  { path: "/descargar", label: "Aplicación móvil", icon: Smartphone },
  { path: "/ayuda", label: "Centro de ayuda", icon: CircleHelp },
] as const;
export const moduleNames: Record<string, string> = Object.fromEntries(
  [...navigationItems, ...extraNavigation].map((n) => [n.path, n.label]),
);
