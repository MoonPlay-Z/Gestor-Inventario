import { Link } from "@tanstack/react-router";
import { useMemo } from "react";
import {
  ArrowDownUp,
  Building2,
  ChartNoAxesCombined,
  CreditCard,
  Eye,
  Landmark,
  Package,
  Plus,
  ReceiptText,
  ShieldCheck,
  ShoppingCart,
  Truck,
  UserCircle2,
  type LucideIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { useRole } from "./roles";

type QuickCard = {
  path: string;
  title: string;
  description: string;
  icon: LucideIcon;
};

/** Mapa ruta → módulo del catálogo de permisos consumido desde el backend. */
const MODULO_POR_RUTA: Record<string, string> = {
  "/pos": "facturas",
  "/ventas": "facturas",
  "/cxc": "facturas",
  "/caja": "caja",
  "/inventario": "productos",
  "/movimientos": "productos",
  "/proveedores": "productos",
  "/visor": "productos",
  "/clientes": "clientes",
  "/cotizaciones": "cotizaciones",
  "/reportes": "reportes",
  "/ganancias": "reportes",
  "/ganancias-report": "reportes",
};

const QUICK_CARDS: readonly QuickCard[] = [
  {
    path: "/pos",
    title: "Punto de venta",
    description: "Registrar venta rápida",
    icon: ShoppingCart,
  },
  {
    path: "/ventas",
    title: "Ventas y facturas",
    description: "Historial de cobros",
    icon: ReceiptText,
  },
  {
    path: "/caja",
    title: "Caja",
    description: "Apertura y arqueo",
    icon: Landmark,
  },
  {
    path: "/inventario",
    title: "Inventario",
    description: "Consultar existencias",
    icon: Package,
  },
  {
    path: "/movimientos",
    title: "Movimientos",
    description: "Entradas y salidas",
    icon: ArrowDownUp,
  },
  {
    path: "/proveedores",
    title: "Proveedores",
    description: "Directorio comercial",
    icon: Truck,
  },
  {
    path: "/visor",
    title: "Visor de precios",
    description: "Consulta de catálogo",
    icon: Eye,
  },
  {
    path: "/reportes",
    title: "Reportes",
    description: "Ventas e indicadores",
    icon: ChartNoAxesCombined,
  },
  {
    path: "/admin",
    title: "Empresas",
    description: "Gestión de empresas",
    icon: Building2,
  },
  {
    path: "/activaciones",
    title: "Activaciones",
    description: "Suscripciones y pagos",
    icon: ShieldCheck,
  },
  {
    path: "/pagos-saas",
    title: "Suscripción",
    description: "Plan y facturación",
    icon: CreditCard,
  },
  {
    path: "/usuarios",
    title: "Usuarios y roles",
    description: "Cuentas y permisos",
    icon: UserCircle2,
  },
];

export function InicioPage() {
  const { empresa } = useAuth();
  const { role, puedeModulo } = useRole();

  const puedeVer = (path: string) => role.allowedPaths.includes(path);

  const accesos = useMemo(
    () =>
      QUICK_CARDS.filter((card) => {
        if (!puedeVer(card.path)) return false;
        const modulo = MODULO_POR_RUTA[card.path];
        return modulo ? puedeModulo(modulo) : true;
      }).slice(0, 4),
    [role, puedeModulo],
  );

  const accionSecundaria =
    role.id === "SUPER_ADMIN"
      ? { to: "/admin", label: "Empresas" }
      : puedeVer("/")
        ? { to: "/", label: "Resumen general" }
        : { to: "/ayuda", label: "Centro de ayuda" };

  const accionPrincipal = puedeVer("/pos")
    ? { to: "/pos", label: "Nueva venta", icon: Plus }
    : puedeVer("/activaciones")
      ? { to: "/activaciones", label: "Activaciones", icon: ShieldCheck }
      : puedeVer("/admin")
        ? { to: "/admin", label: "Panel de empresas", icon: Building2 }
        : { to: "/perfil", label: "Mi perfil", icon: UserCircle2 };

  return (
    <>
      <div className="wt-welcome">
        <div className="wt-welcome__text">
          <h1>Bienvenido{empresa?.nombre ? ` a ${empresa.nombre}` : ""}</h1>
          <p>Selecciona un módulo para comenzar tu jornada en WindyTech POS.</p>
        </div>

        <div className="wt-welcome__actions">
          <Button variant="outline" asChild>
            <Link to={accionSecundaria.to}>{accionSecundaria.label}</Link>
          </Button>
          <Button asChild>
            <Link to={accionPrincipal.to}>
              <accionPrincipal.icon size={16} />
              {accionPrincipal.label}
            </Link>
          </Button>
        </div>
      </div>

      <div className="wt-showcase">
        <img src="/branding/logo2.png" alt="WindyTech POS" width={856} height={650} />
      </div>

      <section className="wt-cards" aria-label="Accesos rápidos">
        {accesos.map((card, indice) => {
          const Icon = card.icon;
          return (
            <Link key={card.path} to={card.path} className="wt-card">
              <span
                className={`wt-card__icon ${indice === 0 ? "wt-card__icon--filled" : ""}`}
                aria-hidden="true"
              >
                <Icon size={20} strokeWidth={1.75} />
              </span>
              <span className="wt-card__body">
                <h2>{card.title}</h2>
                <p>{card.description}</p>
              </span>
            </Link>
          );
        })}
      </section>
    </>
  );
}
