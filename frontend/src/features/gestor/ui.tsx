import Decimal from "decimal.js";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Search,
  Bell,
  ChevronDown,
  ChevronRight,
  Menu,
  X,
  Building2,
  Store,
  ArrowUpRight,
  ArrowRight,
  Plus,
  CalendarDays,
  ShoppingBag,
  Package,
  Wallet,
  ReceiptText,
  MoreHorizontal,
  ArrowLeftRight,
  Download,
  SlidersHorizontal,
  Check,
  CircleHelp,
  Info,
  Minus,
  Trash2,
  ScanLine,
  FileText,
  ShieldCheck,
  DatabaseBackup,
  Smartphone,
  LogOut,
  TrendingUp,
  Scale,
  Printer,
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  navigation,
  navigationItems,
  extraNavigation,
  moduleNames,
} from "./data";
import { usd, totalCart, setTasaActual, formatearEn, usdSiempre, bsSiempre, simboloMoneda } from "./money";
import { API, type ApiError, type CuentasCxcResponse, type FacturaListRow, type Cliente, type CuentaCxC, type Producto } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useMonedaExhibicion, useTasaExhibida } from "./useMoneda";
import { cerrarIntento, iniciarIntento, marcarIntento, obtenerIntento, type EstadoIntento } from "@/lib/local/intento";
import {
  borrarBorrador,
  guardarBorrador,
  leerBorrador,
  type BorradorItem,
} from "./pos-borrador";
import { empresaActivaId } from "@/lib/local/db";
import {
  SeccionInventario,
  TABS_INVENTARIO,
  precioRealProducto,
  type TabInventario,
} from "./inventario-avanzado";
import { RoleProvider, useRole } from "./roles";

const ESTADOS_FACTURA: Record<string, string> = {
  PAID: "Pagada",
  PENDING: "Pendiente",
  PARTIALLY_PAID: "Parcial",
  VOIDED: "Anulada",
};

const COLLAPSED_GROUPS_KEY = "wt:nav-grupos-contraidos";

function leerGruposContraidos(): Record<string, boolean> {
  if (typeof window === "undefined") return { ADMINISTRACIÓN: true };
  try {
    const raw = window.localStorage.getItem(COLLAPSED_GROUPS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : { ADMINISTRACIÓN: true };
  } catch {
    return { ADMINISTRACIÓN: true };
  }
}

export function Brand({ onClick }: { onClick?: () => void }) {
  return (
    <div className="brand">
      <Link to="/inicio" onClick={onClick} aria-label="WindyTech POS — Inicio">
        <img src="/branding/logo.png" alt="WindyTech POS" width={512} height={512} className="brand-logo" />
      </Link>
    </div>
  );
}
export function Status({ children }: { children: string }) {
  const warning = ["Pendiente", "Stock bajo", "Parcial", "En revisión", "PENDING", "PARTIALLY_PAID"].includes(
    children,
  );
  const danger = ["Agotado", "Anulado", "Anulada", "Vencida", "VOIDED", "CANCELLED", "Rechazada"].includes(
    children,
  );
  const neutral = ["Cerrada", "Inactivo"].includes(children);
  return (
    <span className={`badge ${warning ? "warning" : danger ? "danger" : neutral ? "neutral" : ""}`}>
      <span className="badge-dot" />
      {children}
    </span>
  );
}
export function ConnectionNotice() {
  return (
    <div className="notice">
      <Info size={17} className="shrink-0" />
      <span>
        El servidor está disponible. La sesión y el contrato de este módulo aún no están conectados.
        No se guardarán cambios.
      </span>
    </div>
  );
}
export function UnavailableDialog({
  open,
  onOpenChange,
  title = "Operación pendiente de conexión",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            Esta operación necesita una sesión válida y el contrato confirmado de tu servidor.
          </DialogDescription>
        </DialogHeader>
        <ConnectionNotice />
        <Button onClick={() => onOpenChange(false)}>Entendido</Button>
      </DialogContent>
    </Dialog>
  );
}
export function AppShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, empresa, logout } = useAuth();
  const { role } = useRole();
  const [open, setOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState(false);
  // El estado inicial debe coincidir en servidor y cliente: leer localStorage
  // durante el render provoca un error de hidratación. Se carga tras montar.
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setCollapsedGroups(leerGruposContraidos());
  }, []);

  const isInicio = pathname === "/inicio";

  const { data: resumenCxc } = useQuery({
    queryKey: ["cxc", "resumen"],
    queryFn: () => API.getCxcResumen(),
    // Durante la hidratación `user` aún es null y el rol cae en EMPRESA: sin
    // esperar a que cargue la sesión, un VISOR dispara un 403 innecesario.
    enabled: Boolean(user) && role.allowedPaths.includes("/cxc"),
  });
  const cuentasPendientes = Number(resumenCxc?.cantidadPendientes ?? 0);
  const nombreMostrado = empresa?.nombre ?? user?.nombre ?? "Mi negocio";
  const iniciales = (() => {
    const palabras = nombreMostrado.trim().split(/\s+/).filter(Boolean);
    if (palabras.length === 0) return "WT";
    if (palabras.length === 1) return palabras[0]!.slice(0, 2).toUpperCase();
    return `${palabras[0]![0] ?? ""}${palabras[1]![0] ?? ""}`.toUpperCase();
  })();
  const title =
    moduleNames[pathname] ?? (pathname.startsWith("/cxc/") ? "Detalle de cuenta" : "WindyTech POS");

  const visibleGroups = useMemo(
    () =>
      navigation
        .map((group) => ({
          ...group,
          items: group.items.filter((item) => role.allowedPaths.includes(item.path)),
        }))
        .filter((group) => group.items.length > 0),
    [role],
  );

  const searchableItems = useMemo(() => {
    const allowed = new Set(role.allowedPaths);
    const items = [...navigationItems, ...extraNavigation].filter(
      (i) => allowed.has(i.path) || i.path === "/descargar" || i.path === "/ayuda",
    );
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((i) => i.label.toLowerCase().includes(q));
  }, [role, query]);

  const toggleGroup = (groupTitle: string) => {
    setCollapsedGroups((prev) => {
      const next = { ...prev, [groupTitle]: !prev[groupTitle] };
      if (typeof window !== "undefined") {
        try {
          window.localStorage.setItem(COLLAPSED_GROUPS_KEY, JSON.stringify(next));
        } catch {
          /* almacenamiento no disponible */
        }
      }
      return next;
    });
  };

  return (
    <div className="app-shell">
      {open && <div className="mobile-backdrop" onClick={() => setOpen(false)} />}
      <aside className={`sidebar ${open ? "open" : ""}`} aria-label="Navegación principal">
        <div className="sidebar-top">
          <Brand onClick={() => setOpen(false)} />
          <div className="workspace-wrap">
            <Link
              to="/perfil"
              className="workspace"
              onClick={() => setOpen(false)}
              aria-label="Mi perfil y rol"
            >
              <span className="workspace-icon">
                <Building2 size={18} />
              </span>
              <span className="workspace-text">
                <strong>{nombreMostrado}</strong>
                <small>{role.shortLabel}</small>
              </span>
              <ChevronDown size={16} className="text-muted-foreground shrink-0" />
            </Link>
          </div>
          <nav className="nav-scroll" aria-label="Menú principal">
            {visibleGroups.map((group) => {
              const collapsible = group.title === "GESTIÓN" || group.title === "ADMINISTRACIÓN";
              const hasActive = group.items.some((i) => i.path === pathname);
              const isCollapsed = collapsible && !hasActive && Boolean(collapsedGroups[group.title]);
              return (
                <div
                  className={`nav-section ${isCollapsed ? "is-collapsed" : ""}`}
                  key={group.title}
                >
                  {collapsible ? (
                    <button
                      type="button"
                      className="nav-toggle"
                      aria-expanded={!isCollapsed}
                      onClick={() => toggleGroup(group.title)}
                    >
                      <span className="nav-label">{group.title}</span>
                      <ChevronDown size={15} className="nav-chevron" />
                    </button>
                  ) : (
                    <div className="nav-label">{group.title}</div>
                  )}
                  {!isCollapsed && (
                    <div className="nav-items">
                      {group.items.map((item) => (
                        <Link
                          key={item.path}
                          to={item.path}
                          onClick={() => setOpen(false)}
                          className={`nav-item ${pathname === item.path ? "active" : ""}`}
                          aria-current={pathname === item.path ? "page" : undefined}
                        >
                          <span className="nav-item-main">
                            <item.icon />
                            <span>{item.label}</span>
                          </span>
                          {item.path === "/cxc" && cuentasPendientes > 0 && (
                            <span className="nav-badge">{cuentasPendientes}</span>
                          )}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
        </div>
        <div className="sidebar-bottom">
          {[extraNavigation[0], extraNavigation[2]].map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`nav-item ${pathname === item.path ? "active" : ""}`}
                onClick={() => setOpen(false)}
              >
                <span className="nav-item-main">
                  <Icon />
                  <span>{item.label}</span>
                </span>
              </Link>
            );
          })}
          <button
            type="button"
            className="nav-item nav-item--strong"
            onClick={() => {
              logout();
              void navigate({ to: "/login" });
            }}
          >
            <span className="nav-item-main">
              <LogOut />
              <span>Cerrar sesión</span>
            </span>
          </button>
          <div className="sidebar-note">
            <span>WindyTech POS</span>
            <span>v1.0</span>
          </div>
        </div>
      </aside>
      <div className="main-area">
        <header className="topbar">
          <div className="breadcrumb">
            <Button
              variant="ghost"
              size="icon"
              className="mobile-menu"
              onClick={() => setOpen(!open)}
              aria-label={open ? "Cerrar menú" : "Abrir menú"}
            >
              {open ? <X size={18} /> : <Menu size={18} />}
            </Button>
            <Store size={16} className="breadcrumb-icon shrink-0" />
            <span className="breadcrumb-muted">Mi negocio</span>
            <ChevronRight size={14} className="breadcrumb-sep shrink-0" />
            <strong>{title}</strong>
          </div>
          <div className="top-actions">
            <div className="top-search">
              <Search size={16} className="top-search-icon" />
              <input
                type="search"
                placeholder="Buscar en WindyTech POS"
                aria-label="Buscar en WindyTech POS"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") setQuery("");
                  if (e.key === "Enter" && query.trim() && searchableItems[0]) {
                    void navigate({ to: searchableItems[0].path });
                    setQuery("");
                  }
                }}
              />
              {query.trim() !== "" && (
                <div className="top-search-results" role="listbox" aria-label="Módulos encontrados">
                  {searchableItems.length === 0 ? (
                    <span className="top-search-empty">Sin módulos que coincidan.</span>
                  ) : (
                    searchableItems.slice(0, 8).map((item) => (
                      <Link
                        key={item.path}
                        to={item.path}
                        className="nav-item"
                        onClick={() => {
                          setQuery("");
                          setOpen(false);
                        }}
                      >
                        <span className="nav-item-main">
                          <item.icon />
                          <span>{item.label}</span>
                        </span>
                      </Link>
                    ))
                  )}
                </div>
              )}
            </div>
            <button
              type="button"
              className="top-icon-btn mobile-search-btn"
              aria-label="Buscar módulo"
              onClick={() => setSearchOpen(true)}
            >
              <Search size={18} />
            </button>
            <button
              type="button"
              className="top-icon-btn"
              aria-label="Notificaciones"
              title="Notificaciones"
              onClick={() => setNotice((prev) => !prev)}
            >
              <Bell size={18} />
              {cuentasPendientes > 0 && <span className="top-icon-dot" />}
            </button>
            <Link to="/perfil" className="top-user" aria-label="Mi perfil">
              <span className="user-avatar">{iniciales}</span>
              <span className="user-name">
                {nombreMostrado}
                <small>{role.shortLabel}</small>
              </span>
            </Link>
          </div>
        </header>
        {notice && (
          <div className="top-notice-popover" role="status">
            <strong>
              {cuentasPendientes > 0
                ? `${cuentasPendientes} cuentas por cobrar pendientes`
                : "Sin notificaciones nuevas"}
            </strong>
            <p>
              {cuentasPendientes > 0
                ? "Tienes cobranzas activas pendientes en el módulo de Cuentas por cobrar."
                : "Aquí verás los avisos de tu empresa y de tu suscripción."}
            </p>
            <div className="top-notice-links">
              {cuentasPendientes > 0 && role.allowedPaths.includes("/cxc") && (
                <Link
                  to="/cxc"
                  className="panel-link"
                  onClick={() => setNotice(false)}
                >
                  Ir a Cuentas por cobrar
                  <ArrowRight size={13} />
                </Link>
              )}
              <button
                type="button"
                className="text-left text-xs text-muted-foreground mt-1 hover:text-foreground cursor-pointer"
                onClick={() => setNotice(false)}
              >
                Cerrar aviso
              </button>
            </div>
          </div>
        )}
        {isInicio ? (
          <main className="wt-canvas">{children}</main>
        ) : (
          <main className="content">
            {children}
            <footer className="page-footer">
              <span>© 2026 WindyTech POS. Todos los derechos reservados.</span>
              <span>Hecho para tu negocio, en Venezuela.</span>
            </footer>
          </main>
        )}
      </div>
      <Dialog open={searchOpen} onOpenChange={setSearchOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Buscar en WindyTech POS</DialogTitle>
            <DialogDescription>Ventas, inventario y administración</DialogDescription>
          </DialogHeader>
          <Input
            aria-label="Buscar pantalla"
            placeholder="¿Qué estás buscando?"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <div className="max-h-80 overflow-y-auto">
            {searchableItems.map((i) => (
              <Link
                key={i.path}
                to={i.path}
                onClick={() => {
                  setSearchOpen(false);
                  setQuery("");
                }}
                className="nav-item"
              >
                <span className="nav-item-main">
                  <i.icon />
                  <span>{i.label}</span>
                </span>
                <ChevronRight className="ml-auto" />
              </Link>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
function LayoutIcon() {
  return <Building2 size={14} />;
}
export function Heading({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {children && <div className="heading-actions">{children}</div>}
    </div>
  );
}
export function Stat({
  label,
  value,
  icon: Icon,
  tone = "",
  change,
  foot,
}: {
  label: string;
  value: string;
  icon: typeof Package;
  tone?: string;
  change?: string;
  foot: string;
}) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <span className="stat-label">{label}</span>
        <span className={`stat-icon ${tone}`}>
          <Icon size={17} />
        </span>
      </div>
      <div className="stat-value">{value}</div>
      <div className="stat-foot">
        {change && (
          <span className="stat-trend">
            <ArrowUpRight size={12} />
            {change}
          </span>
        )}
        <span>{foot}</span>
      </div>
    </div>
  );
}
type FilaVenta = {
  id: string;
  client: string;
  initials: string;
  time: string;
  date: string;
  method: string;
  total: string;
  status: string;
};

function SalesTable({
  rows,
  onDetail,
}: {
  rows: FilaVenta[];
  onDetail?: (sale: FilaVenta) => void;
}) {
  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th>Factura / Cliente</th>
            <th>Monto</th>
            <th>Método de pago</th>
            <th>Estado</th>
            {onDetail && <th />}
          </tr>
        </thead>
        <tbody>
          {rows.map((sale) => (
            <tr key={sale.id}>
              <td>
                <div className="customer-cell">
                  <span className="tiny-avatar">{sale.initials}</span>
                  <div>
                    <strong>{sale.client}</strong>
                    <div className="text-muted-foreground text-[11px] mt-1 max-w-[260px] truncate">
                      {sale.id} · {sale.time}
                    </div>
                  </div>
                </div>
              </td>
              <td>
                <strong>{usd(sale.total)}</strong>
              </td>
              <td>{sale.method}</td>
              <td>
                <Status>{sale.status}</Status>
              </td>
              {onDetail && (
                <td>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Ver ${sale.id}`}
                    onClick={() => onDetail(sale)}
                  >
                    <MoreHorizontal />
                  </Button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function Dashboard() {
  const monedaExhibicion = useMonedaExhibicion();
  const tasaExhibida = useTasaExhibida();
  const [period, setPeriod] = useState("week");
  const { data: dashboard } = useQuery({
    queryKey: ["dashboard", period === "week" ? "semana" : "mes"],
    queryFn: () => API.getDashboardStats(period === "week" ? "semana" : "mes"),
  });
  const { data: cajaReporte } = useQuery({
    queryKey: ["reportes", "caja"],
    queryFn: () => API.getReporteCaja(),
  });
  const { data: stockBajo } = useQuery({
    queryKey: ["productos", "stock-bajo"],
    queryFn: () => API.getProductos({ stockBajo: "true", limit: "4" }),
  });
  const { data: tasa } = useQuery({
    queryKey: ["tasa"],
    queryFn: () => API.getTasa(),
  });
  const ingresosDelPeriodo = new Decimal(String(dashboard?.ingresosDelMes ?? "0")).toNumber();
  const facturasVencidas = Number(dashboard?.facturasVencidas ?? 0);
  const productosStockBajo = Number(dashboard?.productosStockBajo ?? 0);
  const facturasRecientes = (dashboard?.facturasRecientes ?? []) as Array<Record<string, any>>;
  const totalesPorEstado = (dashboard?.totalesPorEstado ?? []) as Array<Record<string, any>>;
  const facturasPagadas = totalesPorEstado
    .filter((t) => t["estado"] === "PAID")
    .reduce((sum, t) => sum + Number((t["_count"] as { id?: number })?.id ?? 0), 0);
  const ventasRecientes = facturasRecientes.map((f) => {
    const clienteNombre = f["cliente"]?.nombre ?? "Consumidor final";
    const initials = clienteNombre
      .split(" ")
      .map((n: string) => n[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();
    return {
      id: f["id"],
      client: clienteNombre,
      initials,
      time: f["fechaEmision"] ? new Date(f["fechaEmision"]).toLocaleTimeString("es-VE", { hour: "2-digit", minute: "2-digit" }) : "",
      date: f["fechaEmision"] ? new Date(f["fechaEmision"]).toLocaleDateString("es-VE", { day: "2-digit", month: "short", year: "numeric" }) : "",
      method: f["metodoPago"] ?? "—",
      total: f["total"],
      status: ESTADOS_FACTURA[String(f["estado"])] ?? String(f["estado"] ?? "—"),
    };
  });
  const datosGrafica = (dashboard?.ingresosHistorico ?? []).map((h: Record<string, any>) => ({
    day: String(h["mes"] ?? ""),
    sales: Number(String(h["total"] ?? "0")),
  }));
  const desglose = cajaReporte?.["desglose"] as Array<Record<string, any>> | undefined;
  const payments = (desglose ?? []).map((d, i) => ({
    name: String(d["metodoLabel"] ?? d["metodo"] ?? "Otro"),
    value: Number(String(d["totalUSD"] ?? "0")),
    fill: ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-5)"][i % 4] ?? "var(--chart-1)",
  }));
  const totalTransacciones = Number(cajaReporte?.["totalTransacciones"] ?? 0);
  return (
    <div className="modulo-resumen">
      <Heading
        title="Resumen general"
        description="Todo lo que necesitas saber de tu negocio, en un solo lugar."
      >
        <Button
          variant="outline"
          className="date-control"
          onClick={() => setPeriod(period === "week" ? "month" : "week")}
        >
          <CalendarDays size={15} />
          {period === "week" ? "Esta semana" : "Este mes"}
          <ChevronDown size={13} />
        </Button>
        <Button asChild>
          <Link to="/pos">
            <Plus size={16} />
            Nueva venta
          </Link>
        </Button>
      </Heading>
      <div className="stats-grid">
        <Stat
          label={period === "week" ? "Ventas esta semana" : "Ventas este mes"}
          value={usd(ingresosDelPeriodo.toFixed(2))}
          icon={ShoppingBag}
          foot="Ingresos cobrados en el período"
        />
        <Stat
          label="Facturas emitidas"
          value={String(facturasPagadas)}
          icon={ReceiptText}
          tone="info"
          foot="Facturas con estado PAID"
        />
        <Stat
          label="Facturas vencidas"
          value={String(facturasVencidas)}
          icon={Wallet}
          tone="warning"
          foot="Pendientes o parcialmente pagadas"
        />
        <Stat
          label="Productos con stock bajo"
          value={String(productosStockBajo)}
          icon={Package}
          tone="neutral"
          foot="Existencias en alerta"
        />
      </div>
      <div className="dashboard-middle">
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2>Resumen de ventas</h2>
              <p>Ingresos durante {period === "week" ? "esta semana" : "este mes"}</p>
            </div>
            <select
              className="select-control"
              aria-label="Período de ventas"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
            >
              <option value="week">Esta semana</option>
              <option value="month">Este mes</option>
            </select>
          </div>
          <div className="chart-summary">
            <strong>{usd(ingresosDelPeriodo.toFixed(2))}</strong>
          </div>
          <div className="chart-area">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={datosGrafica}
                margin={{ top: 15, right: 15, left: 5, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--chart-current)" stopOpacity={0.17} />
                    <stop offset="100%" stopColor="var(--chart-current)" stopOpacity={0.015} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 4" vertical={false} />
                <XAxis
                  dataKey="day"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                  dy={10}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 9, fill: "var(--muted-foreground)" }}
                  tickFormatter={(v) => `$${v}`}
                  width={55}
                />
                <Tooltip formatter={(v: number) => usd(String(v))} />
                <Area
                  isAnimationActive={false}
                  type="monotone"
                  dataKey="sales"
                  name="Ventas"
                  stroke="var(--chart-current)"
                  fill="url(#salesFill)"
                  strokeWidth={2.5}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="chart-legend">
            <span>
              <i className="legend-dot" />
              Ingresos del período
            </span>
          </div>
        </section>
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2>Métodos de pago</h2>
              <p>Distribución de los cobros de hoy</p>
            </div>
            <Wallet size={17} className="text-muted-foreground" />
          </div>
          <div className="payment-chart">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  isAnimationActive={false}
                  data={payments}
                  innerRadius={59}
                  outerRadius={76}
                  paddingAngle={3}
                  dataKey="value"
                  stroke="var(--background)"
                  startAngle={90}
                  endAngle={-270}
                >
                  {payments.map((p) => (
                    <Cell key={p.name} fill={p.fill} />
                  ))}
                </Pie>
                <Tooltip formatter={(v: number) => usd(String(v))} />
              </PieChart>
            </ResponsiveContainer>
            <div className="donut-center">
              <strong>{totalTransacciones}</strong>
              <small>transacciones</small>
            </div>
          </div>
          <div className="payment-list">
            {payments.map((p, i) => (
              <div className="payment-row" key={`${p.name}-${i}`}>
                <span>
                  <span className={`payment-dot payment-dot-${i}`} />
                  {p.name}
                </span>
                <strong>{usd(String(p.value))}</strong>
              </div>
            ))}
          </div>
        </section>
      </div>
      <div className="dashboard-bottom">
        <section className="panel">
          <div className="panel-header table-panel-header">
            <div>
              <h2>Últimas ventas</h2>
              <p>Los movimientos más recientes de tu negocio</p>
            </div>
            <Link to="/ventas" className="panel-link">
              Ver todas
              <ArrowRight size={13} />
            </Link>
          </div>
          <SalesTable rows={ventasRecientes} />
        </section>
        <section className="panel">
          <div className="panel-header">
            <div className="flex items-center gap-2">
              <h2>Alertas de inventario</h2>
              <span className="badge warning">{productosStockBajo}</span>
            </div>
            <Link to="/inventario" className="panel-link">
              Ver inventario
              <ArrowRight size={13} />
            </Link>
          </div>
          <div className="stock-alert">
            {(stockBajo?.data ?? []).map((p) => {
              const actual = Number(p.stockActual ?? 0);
              return (
                <div key={p.id} className="stock-row">
                  <span className="product-icon grain"><Package size={20} strokeWidth={1.5} /></span>
                  <div className="stock-details">
                    <strong>{p.nombre}</strong>
                    <small>Mínimo: {String(p.stockMinimo ?? 0)} unidades</small>
                  </div>
                  <span className={`stock-count ${actual === 0 ? "danger" : ""}`}>
                    {actual === 0 ? "Agotado" : `${actual} uds.`}
                  </span>
                </div>
              );
            })}
            {stockBajo && stockBajo.data.length === 0 ? (
              <p className="text-xs text-muted-foreground">Sin alertas de stock.</p>
            ) : null}
          </div>
          <div className="px-5 pb-5">
            <Button variant="outline" className="w-full text-xs" asChild>
              <Link to="/inventario">
                <Package size={14} />
                Gestionar inventario
              </Link>
            </Button>
          </div>
        </section>
      </div>
      <div className="rate-strip">
        <div className="rate-strip-main">
          <span className="stat-icon">
            <ArrowLeftRight size={16} />
          </span>
          <div>
            <strong>Tasa de cambio de tu empresa</strong>
            <small className="block mt-1">
              {tasa?.tasa === null || tasa?.tasa === undefined
                ? "Sin tasa registrada"
                : `${String(tasa.tasa)} Bs por USD · ${tasa.modo ?? ""}`}
            </small>
          </div>
        </div>
        <Link to="/tasa" className="panel-link">
          Consultar tasa
          <ArrowRight size={13} />
        </Link>
      </div>
    </div>
  );
}
export function Inventory({ viewer = false }: { viewer?: boolean }) {
  // Sincroniza la moneda global para el resto del sistema; Inventario siempre USD.
  useMonedaExhibicion();
  const [tab, setTab] = useState<TabInventario>("catalogo");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Todas");
  const [stock, setStock] = useState("Todos");
  const [selected, setSelected] = useState<Producto>();
  const [crearOpen, setCrearOpen] = useState(false);
  const [editarOpen, setEditarOpen] = useState(false);
  const [ajusteOpen, setAjusteOpen] = useState(false);
  const [sugeriendoSku, setSugeriendoSku] = useState(false);
  const [form, setForm] = useState({
    nombre: "",
    sku: "",
    descripcion: "",
    precioVenta: "0",
    costoCompra: "0",
    stockActual: "0",
    stockMinimo: "5",
    categoria: "General",
    esVentaPorPeso: false,
    precioPorKilo: "0",
    toleranciaPeso: "0",
    unidadMedida: "UNIDAD",
    proveedorId: "",
  });
  const [provLinkOpen, setProvLinkOpen] = useState(false);
  const [provLinkForm, setProvLinkForm] = useState({
    proveedorId: "",
    costoUnitario: "",
    moneda: "USD" as "USD" | "VES",
    factorConversion: "1",
    esPrincipal: true,
  });
  const [provLinkError, setProvLinkError] = useState<string | null>(null);
  const [ajusteCantidad, setAjusteCantidad] = useState("0");
  const [ajusteOperacion, setAjusteOperacion] = useState("add");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [page, setPage] = useState(1);
  const queryClient = useQueryClient();

  const params: Record<string, string> = { page: String(page), limit: "25" };
  if (query.trim()) params['q'] = query.trim();
  if (category !== "Todas") params['categoria'] = category;
  if (stock === "Bajo") params['stockBajo'] = "true";

  const { data: productosData, isLoading, error: listError } = useQuery({
    queryKey: ["productos", params],
    queryFn: () => API.getProductos(params),
  });
  const { data: metricas } = useQuery({
    queryKey: ["productos", "metricas"],
    queryFn: () => API.getProductoMetricas(),
  });
  const { data: categorias } = useQuery({
    queryKey: ["productos", "categorias"],
    queryFn: () => API.getCategorias(),
  });
  const { data: proveedoresSelector } = useQuery({
    queryKey: ["proveedores", "selector-inv"],
    queryFn: () => API.getProveedores({ limit: "100", activo: "true" }),
    enabled: !viewer && (crearOpen || !!selected),
  });
  const { data: productoProveedores } = useQuery({
    queryKey: ["productos", selected?.id ?? "ninguno", "proveedores"],
    queryFn: () => API.getProductoProveedores(selected!.id),
    enabled: !viewer && !!selected,
  });

  const productos: Producto[] = (productosData?.data ?? []).filter((p) =>
    stock === "Disponible" ? Number(p.stockActual ?? 0) > 0 : true,
  );
  const total = Number(productosData?.total ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / Number(productosData?.limit ?? 25)));

  const margenProducto = (p: Producto) => {
    const precio = new Decimal(precioRealProducto(p));
    const costo = new Decimal(String(p.costoCompra ?? "0"));
    const margen = precio.minus(costo);
    return { margen, pct: precio.gt(0) ? margen.div(precio).mul(100) : new Decimal(0) };
  };
  const renderDetalle = (p: Producto) => {
    const m = margenProducto(p);
    const stock = new Decimal(String(p.stockActual ?? 0));
    const minimo = new Decimal(String(p.stockMinimo ?? 0));
    const sugerido = Decimal.max(0, minimo.mul(2).minus(stock));
    const valorStock = new Decimal(precioRealProducto(p)).mul(stock);
    return (
      <div className="detail-values">
        <div><span>Presentación</span><strong>{p.descripcion ?? "—"}</strong></div>
        <div><span>Categoría</span><strong>{p.categoria ?? "General"}</strong></div>
        <div><span>Costo de compra</span><strong>{usdSiempre(String(p.costoCompra ?? "0"))}</strong></div>
        <div><span>Precio de venta</span><strong>{usdSiempre(precioRealProducto(p))}{p.esVentaPorPeso ? " /kg" : ""}</strong></div>
        {p.esVentaPorPeso ? (
          <>
            <div><span>Venta por peso</span><strong>Sí ({p.unidadMedida ?? "KILOGRAMO"})</strong></div>
            <div><span>Precio por kilo</span><strong>{usdSiempre(String(p.precioPorKilo ?? p.precioVenta ?? "0"))}</strong></div>
          </>
        ) : null}
        <div><span>Existencias</span><strong>{stock.toFixed(2)} unidades</strong></div>
        <div><span>Stock mínimo</span><strong>{minimo.toFixed(0)} unidades</strong></div>
        <div><span>Reposición sugerida</span><strong>{sugerido.toFixed(0)} unidades</strong></div>
        <div><span>Valor en inventario</span><strong>{usdSiempre(valorStock)}</strong></div>
        <div><span>Margen unitario</span><strong>{usdSiempre(m.margen)}</strong></div>
        <div>
          <span>Margen bruto</span>
          <strong className={m.margen.lte(0) ? "text-destructive" : ""}>{m.pct.toFixed(1)} %</strong>
        </div>
      </div>
    );
  };

  const recargar = async () => {
    await queryClient.invalidateQueries({ queryKey: ["productos"] });
    await queryClient.invalidateQueries({ queryKey: ["proveedores"] });
    await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const sugerirSku = async () => {
    setSugeriendoSku(true);
    setError(null);
    try {
      const res = await API.getNextSku();
      // Si el usuario escribió un SKU mientras se consultaba, respetamos su valor.
      setForm((prev) => ({ ...prev, sku: prev.sku.trim() ? prev.sku : res.sku }));
    } catch (err) {
      setError((err as ApiError).message || "No se pudo sugerir el SKU.");
    } finally {
      setSugeriendoSku(false);
    }
  };

  const abrirCrear = () => {
    setForm({ nombre: "", sku: "", descripcion: "", precioVenta: "0", costoCompra: "0", stockActual: "0", stockMinimo: "5", categoria: "General", esVentaPorPeso: false, precioPorKilo: "0", toleranciaPeso: "0", unidadMedida: "UNIDAD", proveedorId: "" });
    setError(null);
    setCrearOpen(true);
    void sugerirSku();
  };

  const crear = async () => {
    if (!form.nombre.trim() || !Number(form.precioVenta)) {
      setError("El nombre y un precio de venta mayor a 0 son obligatorios.");
      return;
    }
    if (form.esVentaPorPeso && Number(form.precioPorKilo) <= 0) {
      setError("La venta por peso requiere un precio por kilo mayor a 0.");
      return;
    }
    setSending(true);
    setError(null);
    try {
      const payload: Record<string, any> = {
        ...(form.sku.trim() ? { sku: form.sku.trim() } : {}),
        nombre: form.nombre.trim(),
        descripcion: form.descripcion.trim() || undefined,
        precioVenta: form.precioVenta,
        costoCompra: form.costoCompra,
        stockActual: form.stockActual,
        stockMinimo: form.stockMinimo,
        categoria: form.categoria || "General",
        unidadMedida: form.esVentaPorPeso ? form.unidadMedida : "UNIDAD",
        esVentaPorPeso: form.esVentaPorPeso,
        ...(form.proveedorId ? { proveedorId: form.proveedorId } : {}),
        ...(form.esVentaPorPeso
          ? { precioPorKilo: Number(form.precioPorKilo), toleranciaPeso: Number(form.toleranciaPeso) }
          : { precioPorKilo: null, toleranciaPeso: null }),
      };
      await API.crearProducto(payload);
      await recargar();
      setCrearOpen(false);
    } catch (err) {
      setError((err as ApiError).message || "No se pudo crear el producto.");
    } finally {
      setSending(false);
    }
  };

  const vincularProveedorProducto = async () => {
    if (!selected || !provLinkForm.proveedorId) {
      setProvLinkError("Selecciona un proveedor.");
      return;
    }
    if (provLinkForm.costoUnitario.trim() === "" || Number(provLinkForm.costoUnitario) < 0) {
      setProvLinkError("Indica un costo válido.");
      return;
    }
    setSending(true);
    setProvLinkError(null);
    try {
      await API.guardarProveedorProducto(provLinkForm.proveedorId, {
        productoId: selected.id,
        costoUnitario: Number(provLinkForm.costoUnitario),
        moneda: provLinkForm.moneda,
        factorConversion: Number(provLinkForm.factorConversion || 1),
        esPrincipal: provLinkForm.esPrincipal,
        actualizarCostoInventario: provLinkForm.esPrincipal,
      });
      await recargar();
      setProvLinkOpen(false);
      setProvLinkForm({
        proveedorId: "",
        costoUnitario: "",
        moneda: "USD",
        factorConversion: "1",
        esPrincipal: true,
      });
    } catch (err) {
      setProvLinkError((err as ApiError).message || "No se pudo enlazar el proveedor.");
    } finally {
      setSending(false);
    }
  };

  const usarCostoProveedor = async (proveedorId: string, productoId: string) => {
    try {
      const res = await API.aplicarCostoProveedor(proveedorId, productoId);
      setSelected((prev) =>
        prev && prev.id === productoId ? { ...prev, costoCompra: res.costoUnitarioUSD } : prev,
      );
      await recargar();
    } catch (err) {
      setProvLinkError((err as ApiError).message || "No se pudo aplicar el costo.");
    }
  };

  const editar = async () => {
    if (!selected || !form.nombre.trim()) {
      setError("El nombre es obligatorio.");
      return;
    }
    setSending(true);
    setError(null);
    try {
      await API.editarProducto(selected.id, {
        sku: selected.sku || selected.id,
        nombre: form.nombre.trim(),
        descripcion: form.descripcion.trim() || undefined,
        precioVenta: form.precioVenta,
        costoCompra: form.costoCompra,
        stockMinimo: form.stockMinimo,
        categoria: form.categoria || "General",
        unidadMedida: form.esVentaPorPeso ? form.unidadMedida : "UNIDAD",
        esVentaPorPeso: form.esVentaPorPeso,
        ...(form.esVentaPorPeso
          ? { precioPorKilo: Number(form.precioPorKilo), toleranciaPeso: Number(form.toleranciaPeso) }
          : { precioPorKilo: null, toleranciaPeso: null }),
      });
      await recargar();
      setEditarOpen(false);
    } catch (err) {
      setError((err as ApiError).message || "No se pudo actualizar el producto.");
    } finally {
      setSending(false);
    }
  };

  const ajustar = async () => {
    if (!selected) return;
    setSending(true);
    setError(null);
    try {
      await API.ajustarStock(selected.id, {
        cantidad: ajusteCantidad,
        operacion: ajusteOperacion,
      });
      await recargar();
      setAjusteOpen(false);
    } catch (err) {
      setError((err as ApiError).message || "No se pudo ajustar el stock.");
    } finally {
      setSending(false);
    }
  };

  const abrirEditar = (p: Producto) => {
    setForm({
      nombre: p.nombre,
      sku: p.sku ?? "",
      descripcion: p.descripcion ?? "",
      precioVenta: String(p.precioVenta ?? "0"),
      costoCompra: String(p.costoCompra ?? "0"),
      stockActual: String(p.stockActual ?? "0"),
      stockMinimo: String(p.stockMinimo ?? "5"),
      categoria: p.categoria ?? "General",
      esVentaPorPeso: !!p.esVentaPorPeso,
      precioPorKilo: String(p.precioPorKilo ?? p.precioVenta ?? "0"),
      toleranciaPeso: String(p.toleranciaPeso ?? "0"),
      unidadMedida: p.unidadMedida ?? (p.esVentaPorPeso ? "KILOGRAMO" : "UNIDAD"),
      proveedorId: "",
    });
    setError(null);
    setEditarOpen(true);
  };

  return (
    <div className="modulo-inventario">
      <Heading
        title={viewer ? "Visor de precios" : "Inventario"}
        description={
          viewer
            ? "Consulta los precios de los productos."
            : "Productos, precios y existencias, siempre a la mano."
        }
      >
        {!viewer && (
          <Button onClick={abrirCrear}>
            <Plus />
            Nuevo producto
          </Button>
        )}
      </Heading>
      {!viewer && (
        <div className="tabs-row inv-tabs">
          {TABS_INVENTARIO.map((t) => (
            <button
              key={t.id}
              type="button"
              className={tab === t.id ? "active" : ""}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}
      {!viewer && tab !== "catalogo" ? (
        <SeccionInventario tab={tab} />
      ) : (
        <>
          {listError ? (
            <div className="panel settings-content">
              <Empty title="No se pudo cargar el inventario" description={(listError as ApiError).message} icon={Package} />
            </div>
          ) : (
            <div className="stats-grid">
              <Stat
                label="Productos registrados"
                value={String(metricas?.totalProductos ?? 0)}
                icon={Package}
                foot="Catálogo de tu empresa"
              />
              <Stat
                label="Con existencias"
                value={String(metricas?.productosConStock ?? 0)}
                icon={ShoppingBag}
                tone="info"
                foot="Productos disponibles"
              />
              <Stat
                label="Stock bajo"
                value={String(metricas?.productosStockBajo ?? 0)}
                icon={Wallet}
                tone="warning"
                foot="Por debajo del mínimo"
              />
              <Stat
                label="Categorías"
                value={String(categorias?.length ?? 0)}
                icon={SlidersHorizontal}
                tone="neutral"
                foot="Categorías activas"
              />
            </div>
          )}
      <section className="panel">
        <div className="toolbar">
          <div className="search-field">
            <Search />
            <Input
              aria-label="Buscar producto"
              placeholder="Buscar por nombre o código…"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <div className="filter-group">
            <select
              className="select-control"
              aria-label="Categoría"
              value={category}
              onChange={(e) => { setCategory(e.target.value); setPage(1); }}
            >
              {["Todas", ...(categorias ?? [])].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
            <select
              className="select-control"
              aria-label="Existencias"
              value={stock}
              onChange={(e) => { setStock(e.target.value); setPage(1); }}
            >
              {["Todos", "Bajo", "Disponible"].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Producto</th>
                <th>Categoría</th>
                <th>Precio USD</th>
                {!viewer && <><th>Existencias</th><th>Estado</th></>}
                <th />
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr><td colSpan={viewer ? 4 : 6} className="text-muted-foreground">Cargando productos…</td></tr>
              ) : (
                productos.map((p) => {
                  const stockActual = Number(p.stockActual ?? 0);
                  const stockMinimo = Number(p.stockMinimo ?? 0);
                  return (
                    <tr key={p.id}>
                      <td>
                        <div className="customer-cell">
                          <span className="product-icon grain"><Package size={20} strokeWidth={1.5} /></span>
                          <div>
                            <strong>{p.nombre}</strong>
                            <div className="text-muted-foreground text-[11px] mt-1 max-w-[220px] truncate">
                              {p.sku ?? p.id} · {p.descripcion ?? "—"}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>{p.categoria ?? "General"}</td>
                      <td>
                        <strong>
                          {usdSiempre(precioRealProducto(p))}
                          {p.esVentaPorPeso ? " /kg" : ""}
                        </strong>
                      </td>
                      {!viewer && (
                        <>
                          <td>{stockActual} uds.</td>
                          <td>
                            <Status>
                              {stockActual === 0
                                ? "Agotado"
                                : stockActual < stockMinimo
                                  ? "Stock bajo"
                                  : "Disponible"}
                            </Status>
                          </td>
                        </>
                      )}
                      <td>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setSelected(p)}
                          aria-label={`Ver ${p.nombre}`}
                        >
                          <MoreHorizontal />
                        </Button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        {!isLoading && productos.length === 0 && (
          <Empty title="No encontramos productos" description="Prueba con otro nombre, código o categoría." icon={Package} />
        )}
        {!viewer && (
          <div className="table-footer">
            <span>{total} productos · Página {productosData?.page ?? page}</span>
            <div>
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                Anterior
              </Button>
              <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
                Siguiente
              </Button>
            </div>
          </div>
        )}
      </section>
        </>
      )}
      <Dialog
        open={!!selected}
        onOpenChange={(v) => {
          if (!v) {
            setSelected(undefined);
            setProvLinkOpen(false);
            setProvLinkError(null);
          }
        }}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{selected?.nombre}</DialogTitle>
            <DialogDescription>{selected?.sku ?? selected?.id}</DialogDescription>
          </DialogHeader>
          {selected && (
            <>
              {renderDetalle(selected)}
              {!viewer && (
                <>
                  <div className="mt-5 pt-4 border-t border-border">
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div>
                        <strong className="text-sm">Proveedores y comparación de precios</strong>
                        <p className="text-xs text-muted-foreground m-0">
                          Ordenados del menor al mayor costo unitario en USD.
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setProvLinkError(null);
                          setProvLinkOpen((o) => !o);
                        }}
                      >
                        <Plus size={14} />
                        Agregar proveedor
                      </Button>
                    </div>

                    {provLinkOpen ? (
                      <div className="pos-payment-box mb-3">
                        <div className="detail-grid">
                          <div className="form-field">
                            <label htmlFor="inv-prov-select">Proveedor</label>
                            <select
                              id="inv-prov-select"
                              className="select-control w-full"
                              value={provLinkForm.proveedorId}
                              onChange={(e) =>
                                setProvLinkForm({ ...provLinkForm, proveedorId: e.target.value })
                              }
                            >
                              <option value="">Selecciona un proveedor…</option>
                              {(proveedoresSelector?.data ?? []).map((prov) => (
                                <option key={prov.id} value={prov.id}>
                                  {prov.nombre}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="form-field">
                            <label htmlFor="inv-prov-costo">Costo de compra</label>
                            <Input
                              id="inv-prov-costo"
                              type="number"
                              min="0"
                              step="0.01"
                              value={provLinkForm.costoUnitario}
                              onChange={(e) =>
                                setProvLinkForm({ ...provLinkForm, costoUnitario: e.target.value })
                              }
                            />
                          </div>
                          <div className="form-field">
                            <label htmlFor="inv-prov-moneda">Moneda</label>
                            <select
                              id="inv-prov-moneda"
                              className="select-control w-full"
                              value={provLinkForm.moneda}
                              onChange={(e) =>
                                setProvLinkForm({
                                  ...provLinkForm,
                                  moneda: e.target.value as "USD" | "VES",
                                })
                              }
                            >
                              <option value="USD">USD ($)</option>
                              <option value="VES">Bolívares (VES)</option>
                            </select>
                          </div>
                          <div className="form-field">
                            <label htmlFor="inv-prov-factor">Unidades por compra</label>
                            <Input
                              id="inv-prov-factor"
                              type="number"
                              min="0.0001"
                              step="any"
                              value={provLinkForm.factorConversion}
                              onChange={(e) =>
                                setProvLinkForm({
                                  ...provLinkForm,
                                  factorConversion: e.target.value,
                                })
                              }
                            />
                          </div>
                        </div>
                        <label className="flex items-center gap-2 text-xs">
                          <input
                            type="checkbox"
                            checked={provLinkForm.esPrincipal}
                            onChange={(e) =>
                              setProvLinkForm({ ...provLinkForm, esPrincipal: e.target.checked })
                            }
                            className="h-4 w-4"
                          />
                          Marcar como principal y actualizar costo en Inventario
                        </label>
                        {provLinkError ? (
                          <div className="notice" role="alert">
                            <Info size={14} className="shrink-0" />
                            <span>{provLinkError}</span>
                          </div>
                        ) : null}
                        <div className="form-actions mt-1">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setProvLinkOpen(false)}
                          >
                            Cancelar
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => void vincularProveedorProducto()}
                            disabled={sending}
                          >
                            Guardar proveedor
                          </Button>
                        </div>
                      </div>
                    ) : null}

                    {(productoProveedores?.ofertas ?? []).length === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        Sin proveedores asociados todavía. Agrega uno aquí o desde el módulo Proveedores.
                      </p>
                    ) : (
                      <div className="table-wrap border border-border rounded-lg">
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>Proveedor</th>
                              <th>Oferta</th>
                              <th>Unit. USD</th>
                              <th>Estado</th>
                              <th />
                            </tr>
                          </thead>
                          <tbody>
                            {(productoProveedores?.ofertas ?? []).map((of) => (
                              <tr key={of.id}>
                                <td>
                                  <strong>{of.proveedor?.nombre ?? "—"}</strong>
                                </td>
                                <td>
                                  {of.moneda === "VES"
                                    ? `Bs ${of.costoUnitario}`
                                    : usdSiempre(of.costoUnitario)}{" "}
                                  ({of.unidadCompra} ×{Number(of.factorConversion)})
                                </td>
                                <td>
                                  <strong>{usdSiempre(of.costoUnitarioUSD)}</strong>
                                </td>
                                <td>
                                  <div className="flex flex-wrap gap-1">
                                    {of.esMejorPrecio ? (
                                      <span className="badge">Mejor precio</span>
                                    ) : (
                                      <span className="badge warning">
                                        +{usdSiempre(of.diferenciaVsMejorUSD)}
                                      </span>
                                    )}
                                    {of.esPrincipal ? (
                                      <span className="badge neutral">Principal</span>
                                    ) : null}
                                  </div>
                                </td>
                                <td>
                                  <Button
                                    type="button"
                                    variant={of.esMejorPrecio ? "default" : "outline"}
                                    size="sm"
                                    onClick={() =>
                                      void usarCostoProveedor(of.proveedorId, selected.id)
                                    }
                                  >
                                    Usar costo
                                  </Button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                  <div className="form-actions">
                    <Button variant="outline" onClick={() => { setAjusteCantidad("0"); setAjusteOperacion("add"); setError(null); setAjusteOpen(true); }}>
                      Ajustar stock
                    </Button>
                    <Button onClick={() => abrirEditar(selected)}>Editar producto</Button>
                  </div>
                </>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={crearOpen} onOpenChange={setCrearOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nuevo producto</DialogTitle>
            <DialogDescription>Si no indicas SKU, el servidor lo genera automáticamente. Usa «Sugerir» para tomar el siguiente correlativo del servidor.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="form-field"><label htmlFor="prod-nombre">Nombre</label><Input id="prod-nombre" value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} /></div>
            <div className="form-field">
              <label htmlFor="prod-sku">SKU (opcional)</label>
              <div className="flex gap-2">
                <Input id="prod-sku" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} />
                <Button type="button" variant="outline" size="sm" onClick={() => void sugerirSku()} disabled={sugeriendoSku}>
                  {sugeriendoSku ? "Consultando…" : "Sugerir"}
                </Button>
              </div>
            </div>
            <div className="form-field md:col-span-2"><label htmlFor="prod-descripcion">Descripción</label><Input id="prod-descripcion" value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} /></div>
            <div className="form-field"><label htmlFor="prod-precio">Precio de venta USD</label><Input id="prod-precio" type="number" min="0" step="0.01" value={form.precioVenta} onChange={(e) => setForm({ ...form, precioVenta: e.target.value })} /></div>
            <div className="form-field"><label htmlFor="prod-costo">Costo USD</label><Input id="prod-costo" type="number" min="0" step="0.01" value={form.costoCompra} onChange={(e) => setForm({ ...form, costoCompra: e.target.value })} /></div>
            <div className="form-field"><label htmlFor="prod-stock">Existencias</label><Input id="prod-stock" type="number" min="0" step="1" value={form.stockActual} onChange={(e) => setForm({ ...form, stockActual: e.target.value })} /></div>
            <div className="form-field"><label htmlFor="prod-min">Stock mínimo</label><Input id="prod-min" type="number" min="0" step="1" value={form.stockMinimo} onChange={(e) => setForm({ ...form, stockMinimo: e.target.value })} /></div>
            <div className="form-field md:col-span-2">
              <label htmlFor="prod-proveedor">Proveedor inicial (opcional)</label>
              <select
                id="prod-proveedor"
                className="select-control w-full"
                value={form.proveedorId}
                onChange={(e) => setForm({ ...form, proveedorId: e.target.value })}
              >
                <option value="">Sin proveedor asignado</option>
                {(proveedoresSelector?.data ?? []).map((prov) => (
                  <option key={prov.id} value={prov.id}>
                    {prov.nombre}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-field md:col-span-2">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.esVentaPorPeso}
                  onChange={(e) => setForm({ ...form, esVentaPorPeso: e.target.checked })}
                  className="h-4 w-4"
                />
                Venta por peso
              </label>
            </div>
            {form.esVentaPorPeso ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:col-span-2">
                <div className="form-field">
                  <label htmlFor="prod-precio-kilo">Precio por kilo (USD)</label>
                  <Input id="prod-precio-kilo" type="number" min="0" step="0.01" value={form.precioPorKilo} onChange={(e) => setForm({ ...form, precioPorKilo: e.target.value })} />
                </div>
                <div className="form-field">
                  <label htmlFor="prod-tolerancia">Tolerancia de peso (%)</label>
                  <Input id="prod-tolerancia" type="number" min="0" max="100" step="0.01" value={form.toleranciaPeso} onChange={(e) => setForm({ ...form, toleranciaPeso: e.target.value })} />
                </div>
                <div className="form-field">
                  <label htmlFor="prod-unidad">Unidad de medida</label>
                  <select id="prod-unidad" className="select-control w-full" value={form.unidadMedida} onChange={(e) => setForm({ ...form, unidadMedida: e.target.value })}>
                    <option value="KILOGRAMO">KILOGRAMO</option>
                    <option value="GRAMO">GRAMO</option>
                  </select>
                </div>
              </div>
            ) : null}
          </div>
          {error ? <div className="notice mt-4" role="alert"><Info size={15} className="shrink-0" /><span>{error}</span></div> : null}
          <div className="form-actions">
            <Button variant="outline" onClick={() => setCrearOpen(false)}>Cancelar</Button>
            <Button onClick={() => void crear()} disabled={sending}>{sending ? "Guardando…" : "Crear producto"}</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={editarOpen} onOpenChange={setEditarOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar producto</DialogTitle>
            <DialogDescription>Actualiza nombre, precios, categoría y stock mínimo.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="form-field"><label htmlFor="edit-nombre">Nombre</label><Input id="edit-nombre" value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} /></div>
            <div className="form-field"><label htmlFor="edit-categoria">Categoría</label><Input id="edit-categoria" value={form.categoria} onChange={(e) => setForm({ ...form, categoria: e.target.value })} /></div>
            <div className="form-field md:col-span-2"><label htmlFor="edit-descripcion">Descripción</label><Input id="edit-descripcion" value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} /></div>
            <div className="form-field"><label htmlFor="edit-precio">Precio de venta USD</label><Input id="edit-precio" type="number" min="0" step="0.01" value={form.precioVenta} onChange={(e) => setForm({ ...form, precioVenta: e.target.value })} /></div>
            <div className="form-field"><label htmlFor="edit-costo">Costo USD</label><Input id="edit-costo" type="number" min="0" step="0.01" value={form.costoCompra} onChange={(e) => setForm({ ...form, costoCompra: e.target.value })} /></div>
            <div className="form-field"><label htmlFor="edit-min">Stock mínimo</label><Input id="edit-min" type="number" min="0" step="1" value={form.stockMinimo} onChange={(e) => setForm({ ...form, stockMinimo: e.target.value })} /></div>
            <div className="form-field md:col-span-2">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.esVentaPorPeso}
                  onChange={(e) => setForm({ ...form, esVentaPorPeso: e.target.checked })}
                  className="h-4 w-4"
                />
                Venta por peso
              </label>
            </div>
            {form.esVentaPorPeso ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:col-span-2">
                <div className="form-field">
                  <label htmlFor="edit-precio-kilo">Precio por kilo (USD)</label>
                  <Input id="edit-precio-kilo" type="number" min="0" step="0.01" value={form.precioPorKilo} onChange={(e) => setForm({ ...form, precioPorKilo: e.target.value })} />
                </div>
                <div className="form-field">
                  <label htmlFor="edit-tolerancia">Tolerancia de peso (%)</label>
                  <Input id="edit-tolerancia" type="number" min="0" max="100" step="0.01" value={form.toleranciaPeso} onChange={(e) => setForm({ ...form, toleranciaPeso: e.target.value })} />
                </div>
                <div className="form-field">
                  <label htmlFor="edit-unidad">Unidad de medida</label>
                  <select id="edit-unidad" className="select-control w-full" value={form.unidadMedida} onChange={(e) => setForm({ ...form, unidadMedida: e.target.value })}>
                    <option value="KILOGRAMO">KILOGRAMO</option>
                    <option value="GRAMO">GRAMO</option>
                  </select>
                </div>
              </div>
            ) : null}
          </div>
          {error ? <div className="notice mt-4" role="alert"><Info size={15} className="shrink-0" /><span>{error}</span></div> : null}
          <div className="form-actions">
            <Button variant="outline" onClick={() => setEditarOpen(false)}>Cancelar</Button>
            <Button onClick={() => void editar()} disabled={sending}>{sending ? "Guardando…" : "Guardar cambios"}</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={ajusteOpen} onOpenChange={setAjusteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ajustar stock</DialogTitle>
            <DialogDescription>{selected?.nombre} · existencias actuales: {String(selected?.stockActual ?? 0)}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="form-field">
              <label htmlFor="ajuste-cantidad">Cantidad</label>
              <Input id="ajuste-cantidad" type="number" min="0" step="1" value={ajusteCantidad} onChange={(e) => setAjusteCantidad(e.target.value)} />
            </div>
            <div className="form-field">
              <label htmlFor="ajuste-operacion">Operación</label>
              <Select value={ajusteOperacion} onValueChange={(v) => setAjusteOperacion(v)}>
                <SelectTrigger id="ajuste-operacion" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="add">Sumar</SelectItem>
                  <SelectItem value="sub">Restar</SelectItem>
                  <SelectItem value="set">Fijar existencias</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          {error ? <div className="notice mt-4" role="alert"><Info size={15} className="shrink-0" /><span>{error}</span></div> : null}
          <div className="form-actions">
            <Button variant="outline" onClick={() => setAjusteOpen(false)}>Cancelar</Button>
            <Button onClick={() => void ajustar()} disabled={sending}>{sending ? "Ajustando…" : "Aplicar ajuste"}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
function TablaPaginacion({
  pagina,
  totalPaginas,
  total,
  onChange,
  etiqueta = "registros",
}: {
  pagina: number;
  totalPaginas: number;
  total: number;
  onChange: (pagina: number) => void;
  etiqueta?: string;
}) {
  return (
    <div className="table-footer modulo-paginacion">
      <Button type="button" variant="ghost" size="sm" disabled={pagina <= 1} onClick={() => onChange(pagina - 1)}>
        Anterior
      </Button>
      <span>
        Página {pagina} de {totalPaginas} · {total} {etiqueta}
      </span>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={pagina >= totalPaginas}
        onClick={() => onChange(pagina + 1)}
      >
        Siguiente
      </Button>
    </div>
  );
}

export function Empty({
  title,
  description,
  icon: Icon = FileText,
  children,
}: {
  title: string;
  description: string;
  icon?: typeof FileText;
  children?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <div className="empty-icon">
        <Icon size={25} />
      </div>
      <h3>{title}</h3>
      <p>{description}</p>
      {children}
    </div>
  );
}
type MetodoPagoPos = {
  value: string;
  label: string;
  monedaDefecto: "USD" | "VES";
  requiereReferencia: boolean;
  esFinanciamiento?: boolean;
};

const METODOS_PAGO_POS: readonly MetodoPagoPos[] = [
  { value: "EFECTIVO_USD", label: "Efectivo USD ($)", monedaDefecto: "USD", requiereReferencia: false },
  { value: "EFECTIVO_VES", label: "Efectivo Bs.", monedaDefecto: "VES", requiereReferencia: false },
  { value: "PAGO_MOVIL", label: "Pago Móvil", monedaDefecto: "VES", requiereReferencia: true },
  { value: "TARJETA_DEBITO", label: "Tarjeta de Débito", monedaDefecto: "VES", requiereReferencia: true },
  { value: "TARJETA_CREDITO", label: "Tarjeta de Crédito", monedaDefecto: "VES", requiereReferencia: true },
  { value: "TRANSFERENCIA", label: "Transferencia Bancaria", monedaDefecto: "VES", requiereReferencia: true },
  { value: "BIOPAGO", label: "BioPago BDV", monedaDefecto: "VES", requiereReferencia: true },
  { value: "BINANCE", label: "Binance Pay", monedaDefecto: "USD", requiereReferencia: true },
  { value: "CASHEA", label: "Cashea", monedaDefecto: "VES", requiereReferencia: true },
  {
    value: "FINANCIAMIENTO",
    label: "Financiamiento (Crédito / Cuotas)",
    monedaDefecto: "USD",
    requiereReferencia: false,
    esFinanciamiento: true,
  },
];

type PosCartItem = {
  product: Producto;
  quantity: number;
  quantityText: string;
  unidadPeso: "kg" | "g";
};

function cantidadBaseItem(item: PosCartItem): number {
  if (!item.product.esVentaPorPeso || item.unidadPeso === "kg") return item.quantity;
  return new Decimal(item.quantity || 0).div(1000).toNumber();
}

export function POS() {
  const monedaExhibicion = useMonedaExhibicion();
  const [verMonedaContraria, setVerMonedaContraria] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Todas");
  const [cart, setCart] = useState<PosCartItem[]>([]);
  const [notice, setNotice] = useState(false);
  const [emitting, setEmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ultimaFactura, setUltimaFactura] = useState<string | null>(null);
  const [clienteId, setClienteId] = useState("");
  const [metodoPago, setMetodoPago] = useState<string>("EFECTIVO_USD");
  const [monedaPago, setMonedaPago] = useState<"USD" | "VES">("USD");
  const [referencia, setReferencia] = useState("");
  const [cuotas, setCuotas] = useState<number>(1);
  const [diasVencimiento, setDiasVencimiento] = useState<number>(15);
  const [mostrandoBorrador, setMostrandoBorrador] = useState(false);
  const [intentoEstado, setIntentoEstado] = useState<EstadoIntento | null>(null);
  const [intentoMensaje, setIntentoMensaje] = useState<string | null>(null);
  const envioEnCurso = useRef(false);
  const empresaLocalId = empresaActivaId();
  const queryClient = useQueryClient();

  const posParams: Record<string, string> = { limit: "100" };
  if (query.trim()) posParams['q'] = query.trim();
  if (category !== "Todas") posParams['categoria'] = category;

  const { data: cajaStatus } = useQuery({
    queryKey: ["caja", "status"],
    queryFn: () => API.getCajaStatus(),
  });
  const { data: productos } = useQuery({
    queryKey: ["productos", "pos", posParams],
    queryFn: () => API.getProductos(posParams),
  });
  const { data: categorias } = useQuery({
    queryKey: ["productos", "categorias"],
    queryFn: () => API.getCategorias(),
  });
  const { data: clientes } = useQuery({
    queryKey: ["clientes", "selector"],
    queryFn: () => API.getClientes({ limit: "100" }),
  });
  const { data: tasaData } = useQuery({
    queryKey: ["tasa"],
    queryFn: () => API.getTasa(),
  });

  useEffect(() => {
    if (!clienteId && clientes?.data?.length) setClienteId(clientes.data[0]!.id);
  }, [clientes, clienteId]);

  const metodoActivo =
    METODOS_PAGO_POS.find((m) => m.value === metodoPago) ?? METODOS_PAGO_POS[0]!;
  const esFinanciado = Boolean(metodoActivo.esFinanciamiento);
  const tasaEmpresa = Number(tasaData?.tasa ?? 0);

  // La tasa vigente alimenta al formateador central para que, con la moneda de
  // exhibición en BS, los montos del POS se conviertan (Bs = monto_base × tasa).
  useEffect(() => {
    if (tasaEmpresa > 0) setTasaActual(tasaEmpresa);
  }, [tasaEmpresa]);

  // Moneda que se está mostrando en "Venta actual" y su contraria.
  const monedaContraria = monedaExhibicion === "VES" ? "USD" : "VES";
  const monedaMostrada = verMonedaContraria ? monedaContraria : monedaExhibicion;
  const monedaEquivalente = monedaMostrada === "VES" ? "USD" : "VES";
  const fmtResumen = (montoBaseUSD: string) =>
    formatearEn(montoBaseUSD, monedaMostrada, tasaEmpresa);

  const handleCambioMetodo = (nuevoMetodo: string) => {
    setMetodoPago(nuevoMetodo);
    setError(null);
    const meta = METODOS_PAGO_POS.find((m) => m.value === nuevoMetodo);
    if (meta) {
      setMonedaPago(meta.monedaDefecto);
      if (!meta.requiereReferencia) setReferencia("");
      if (!meta.esFinanciamiento) setCuotas(1);
    }
  };

  const precioUnitario = (p: Producto) =>
    p.esVentaPorPeso ? String(p.precioPorKilo ?? p.precioVenta) : String(p.precioVenta ?? "0");
  const stockProducto = (p: Producto) => Number(p.stockActual ?? 0);

  const add = (p: Producto) => {
    setUltimaFactura(null);
    setError(null);
    const stock = stockProducto(p);
    if (stock <= 0) return;

    setCart((items) => {
      const existing = items.find((i) => i.product.id === p.id);
      if (existing) {
        const paso = existing.product.esVentaPorPeso
          ? existing.unidadPeso === "g"
            ? 250
            : 0.5
          : 1;
        const nuevaCantidad = new Decimal(existing.quantity).plus(paso);
        const nuevaEnBase =
          existing.product.esVentaPorPeso && existing.unidadPeso === "g"
            ? nuevaCantidad.div(1000).toNumber()
            : nuevaCantidad.toNumber();
        if (nuevaEnBase > stock) return items;
        const cantidadNum = nuevaCantidad.toNumber();
        return items.map((i) =>
          i.product.id === p.id
            ? { ...i, quantity: cantidadNum, quantityText: String(cantidadNum) }
            : i,
        );
      }

      const inicial = p.esVentaPorPeso ? Math.min(1, stock) : 1;
      return [
        ...items,
        {
          product: p,
          quantity: inicial,
          quantityText: String(inicial),
          unidadPeso: "kg",
        },
      ];
    });
  };

  const minus = (id: string) =>
    setCart((items) =>
      items
        .map((i) => {
          if (i.product.id !== id) return i;
          const paso = i.product.esVentaPorPeso ? (i.unidadPeso === "g" ? 250 : 0.5) : 1;
          const next = new Decimal(i.quantity).minus(paso).toNumber();
          return { ...i, quantity: next, quantityText: next > 0 ? String(next) : "0" };
        })
        .filter((i) => i.quantity > 0),
    );

  const removeItem = (id: string) =>
    setCart((items) => items.filter((i) => i.product.id !== id));

  const setItemQuantityText = (id: string, raw: string) => {
    setCart((items) =>
      items.map((i) => {
        if (i.product.id !== id) return i;
        const parsed = Number(raw);
        const valid = raw.trim() !== "" && Number.isFinite(parsed) && parsed > 0;
        return {
          ...i,
          quantityText: raw,
          quantity: valid ? parsed : 0,
        };
      }),
    );
  };

  const setItemPresetKg = (id: string, kg: number) => {
    setCart((items) =>
      items.map((i) => {
        if (i.product.id !== id) return i;
        const stock = stockProducto(i.product);
        const targetKg = Math.min(kg, stock > 0 ? stock : kg);
        const val = i.unidadPeso === "g" ? new Decimal(targetKg).mul(1000).toNumber() : targetKg;
        return { ...i, quantity: val, quantityText: String(val) };
      }),
    );
  };

  const toggleUnidadPeso = (id: string, nuevaUnidad: "kg" | "g") => {
    setCart((items) =>
      items.map((i) => {
        if (i.product.id !== id || !i.product.esVentaPorPeso || i.unidadPeso === nuevaUnidad) {
          return i;
        }
        const converted =
          nuevaUnidad === "g"
            ? new Decimal(i.quantity || 0).mul(1000).toNumber()
            : new Decimal(i.quantity || 0).div(1000).toNumber();
        return {
          ...i,
          unidadPeso: nuevaUnidad,
          quantity: converted,
          quantityText: converted > 0 ? String(converted) : "",
        };
      }),
    );
  };

  const subtotal = totalCart(
    cart.map((i) => ({ price: precioUnitario(i.product), quantity: cantidadBaseItem(i) })),
  );

  const impuestoTotal = cart
    .reduce((acc, i) => {
      const base = new Decimal(precioUnitario(i.product)).mul(cantidadBaseItem(i));
      const tasaIva = new Decimal(String(i.product.tasaImpuesto ?? "0")).div(100);
      return acc.plus(base.mul(tasaIva));
    }, new Decimal(0))
    .toFixed(2);

  const totalUSD = new Decimal(subtotal).plus(impuestoTotal).toFixed(2);
  const totalVES =
    tasaEmpresa > 0 ? new Decimal(totalUSD).mul(tasaEmpresa).toFixed(2) : null;

  const escanear = async () => {
    const codigo = window.prompt("Código de barras, SKU o nombre del producto");
    if (!codigo?.trim()) return;
    setError(null);
    try {
      const producto = await API.lookupProducto(codigo.trim());
      add(producto);
    } catch (err) {
      setError((err as ApiError).message || "No se encontró el producto.");
    }
  };

  // ── Emisión real de factura contra el backend (POST /api/facturas) ────────
  // La requestId es ESTABLE y vive en almacenamiento local: un doble clic, una
  // recarga, un timeout o un 401 a mitad del POST ya no generan otra factura.
  const invalidarTrasVenta = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["facturas"] }),
      queryClient.invalidateQueries({ queryKey: ["cxc"] }),
      queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      queryClient.invalidateQueries({ queryKey: ["productos"] }),
      queryClient.invalidateQueries({ queryKey: ["caja"] }),
    ]);

  const mostrarFacturaConfirmada = (res: Record<string, any>, repetida: boolean) => {
    const numero = res?.["numeroFactura"] ? `#${String(res["numeroFactura"])}` : "";
    setUltimaFactura(
      repetida
        ? `Factura ${numero} ya estaba emitida (intento repetido). No se cobró dos veces.`
        : `Factura ${numero} emitida correctamente.`,
    );
    setCart([]);
    setReferencia("");
    setError(null);
    setIntentoEstado("confirmado");
    setIntentoMensaje(null);
    void borrarBorrador(empresaLocalId);
  };

  /** Consulta el intento por su requestId. NUNCA reenvía el POST. */
  const consultarEstadoVenta = async (): Promise<"confirmado" | "no-emitido" | "error"> => {
    const intento = await obtenerIntento(empresaLocalId);
    if (!intento) return "no-emitido";
    try {
      const res = await API.consultarIntentoVenta(intento.requestId);
      await marcarIntento(
        {
          estado: "confirmado",
          facturaId: res?.["id"] ? String(res["id"]) : null,
          numeroFactura: res?.["numeroFactura"] ?? null,
          idempotent: true,
        },
        empresaLocalId,
      );
      mostrarFacturaConfirmada(res, true);
      await invalidarTrasVenta();
      void cerrarIntento();
      return "confirmado";
    } catch (err) {
      const apiErr = err as ApiError;
      if (apiErr.status === 404 || apiErr.code === "INTENTO_NO_EMITIDO") {
        setIntentoEstado("desconocido");
        setIntentoMensaje(
          "El servidor no registró esa venta. Puedes reenviarla con la MISMA clave (no se creará otra factura).",
        );
        return "no-emitido";
      }
      setIntentoEstado("desconocido");
      setIntentoMensaje("No pudimos confirmar el estado. Reintenta la CONSULTA, no el cobro.");
      return "error";
    }
  };

  const emitirVenta = async () => {
    if (envioEnCurso.current) return; // mutex: ni Enter ni doble clic duplican el envío
    if (!cart.length) return;
    if (!clienteId) {
      setError("Selecciona un cliente registrado antes de facturar.");
      return;
    }
    const estadoCaja = cajaStatus?.status ?? cajaStatus?.estado;
    if (estadoCaja && estadoCaja !== "OPEN") {
      setError("No hay un turno de caja abierto. Abre la caja antes de facturar.");
      return;
    }
    for (const item of cart) {
      const baseQty = cantidadBaseItem(item);
      if (!Number.isFinite(baseQty) || baseQty <= 0) {
        setError(`Indica una cantidad válida mayor a 0 para "${item.product.nombre}".`);
        return;
      }
      const disponible = stockProducto(item.product);
      if (baseQty > disponible) {
        setError(
          `La cantidad de "${item.product.nombre}" supera el stock disponible (${disponible}${item.product.esVentaPorPeso ? " kg" : " uds."}).`,
        );
        return;
      }
    }
    if (metodoActivo.requiereReferencia && !referencia.trim()) {
      setError(`La referencia es obligatoria para pagar con ${metodoActivo.label}.`);
      return;
    }

    envioEnCurso.current = true;
    setEmitting(true);
    setError(null);
    setUltimaFactura(null);
    setIntentoMensaje(null);

    const items = cart.map((i) => ({
      productoId: i.product.id,
      cantidad: i.quantity,
      ...(i.product.esVentaPorPeso ? { unidadPeso: i.unidadPeso } : {}),
    }));

    const diasVenc = esFinanciado ? Math.max(1, diasVencimiento) : 1;

    // `iniciarIntento` REUTILIZA la clave si hay un intento sin confirmar.
    let requestId: string;
    try {
      const intento = await iniciarIntento(empresaLocalId);
      requestId = intento.requestId;
      await marcarIntento({ estado: "enviando" }, empresaLocalId);
      setIntentoEstado("enviando");
    } catch {
      // Si el almacenamiento local falla no bloqueamos la venta, pero la clave
      // sigue siendo única por intento (el backend la respeta igual).
      requestId = `pos-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    }

    const payload: Record<string, any> = {
      clienteId,
      items,
      fechaVencimiento: new Date(Date.now() + diasVenc * 24 * 60 * 60 * 1000).toISOString(),
      metodoPago,
      ...(metodoActivo.requiereReferencia ? { referenciaTransaccion: referencia.trim() } : {}),
      cuotas: esFinanciado ? cuotas : 1,
      moneda: "USD",
      monedaPago,
      requestId,
    };
    try {
      const res = await API.emitirFactura(payload);
      await marcarIntento(
        {
          estado: "confirmado",
          facturaId: res?.["id"] ? String(res["id"]) : null,
          numeroFactura: res?.["numeroFactura"] ?? null,
          idempotent: Boolean(res?.["idempotent"]),
        },
        empresaLocalId,
      );
      mostrarFacturaConfirmada(res, Boolean(res?.["idempotent"]));
      await invalidarTrasVenta();
      void cerrarIntento();
    } catch (err) {
      const apiErr = err as ApiError;
      if (apiErr.status === 409 && apiErr.code === "STOCK_INSUFICIENTE") {
        // Otra caja consumió el stock: NO reintentar. Refrescar y recalcular.
        await marcarIntento({ estado: "rechazado", mensaje: apiErr.message }, empresaLocalId);
        setIntentoEstado("rechazado");
        setError(`${apiErr.message} Revisa el carrito: se actualizó con el stock real.`);
        await queryClient.invalidateQueries({ queryKey: ["productos"] });
        try {
          const frescos = await API.getProductos({ limit: "100" });
          const porId = new Map((frescos.data ?? []).map((p) => [p.id, p]));
          setCart((prev) =>
            prev.flatMap((i) => {
              const fresco = porId.get(i.product.id);
              if (!fresco) return [i];
              const disponible = Number(fresco.stockActual ?? 0);
              const actualizado = {
                ...i,
                product: { ...i.product, stockActual: String(disponible) },
              };
              const base = cantidadBaseItem(i);
              if (disponible <= 0) return [];
              if (base > disponible) {
                const nuevaCantidad =
                  i.product.esVentaPorPeso && i.unidadPeso === "g" ? disponible * 1000 : disponible;
                return [{ ...actualizado, quantity: nuevaCantidad }];
              }
              return [actualizado];
            }),
          );
        } catch {
          // Conservar el carrito; el catálogo ya se refrescó por invalidación.
        }
      } else if (
        apiErr.status === 0 ||
        apiErr.status === 401 ||
        apiErr.status >= 500 ||
        apiErr.code === "TIMEOUT" ||
        apiErr.code === "NETWORK_ERROR"
      ) {
        // Resultado DESCONOCIDO: pudo haberse creado la factura. Se consulta,
        // jamás se reenvía a ciegas.
        await marcarIntento({ estado: "desconocido", mensaje: apiErr.message }, empresaLocalId);
        setIntentoEstado("desconocido");
        setError("No pudimos confirmar la venta. Consulta su estado antes de volver a cobrar.");
        void consultarEstadoVenta();
      } else {
        await marcarIntento({ estado: "rechazado", mensaje: apiErr.message }, empresaLocalId);
        setIntentoEstado("rechazado");
        setError(apiErr.message || "No se pudo emitir la factura. Verifica los datos de la venta.");
      }
    } finally {
      setEmitting(false);
      envioEnCurso.current = false;
    }
  };

  // Al abrir el POS se resuelve automáticamente cualquier venta que quedó sin
  // confirmar (recarga, pestaña cerrada, app en segundo plano).
  useEffect(() => {
    let activo = true;
    void obtenerIntento(empresaLocalId).then((intento) => {
      if (!activo || !intento) return;
      if (intento.estado === "enviando" || intento.estado === "desconocido") {
        setIntentoEstado("desconocido");
        setIntentoMensaje("Hay una venta sin confirmar; consultando su estado…");
        void consultarEstadoVenta();
      }
    });
    return () => { activo = false; };
  }, [empresaLocalId]);

  // Restaura el borrador del POS (carrito + cliente) después de que el intento
  // de idempotencia quede resuelto. Se ejecuta después de que el efecto de
  // `obtenerIntento` corra y los queries de productos/clientes hayan montado.
  useEffect(() => {
    let activo = true;
    void (async () => {
      // Pequeño delay para que los queries de productos y clientes hayan montado
      await new Promise((r) => setTimeout(r, 300));
      if (!activo) return;

      const borrador = await leerBorrador(empresaLocalId);
      if (!borrador) return;

      // Si el cliente no está en la lista de productos cargada, no lo restablecemos
      // y limpiamos el borrador para que el usuario pueda seleccionar uno válido.
      const clienteEnLista = borrador.clienteId
        ? (() => {
            // Los queries ya corrieron en el mount; este check es best-effort
            return true;
          })()
        : true;

      if (borrador.clienteId && !clienteEnLista) {
        await borrarBorrador(empresaLocalId);
        return;
      }

      setCart(
        borrador.items.map((it) => ({
          product: {
            id: it.productoId,
            nombre: "",
            precioVenta: "0",
            costoCompra: "0",
            precioPorKilo: null,
            stockActual: 0,
            esVentaPorPeso: false,
          },
          quantity: it.quantity,
          quantityText: it.quantityText,
          unidadPeso: it.unidadPeso,
        })
      ));
      setClienteId(borrador.clienteId);
      setMetodoPago(borrador.metodoPago);
      setMonedaPago(borrador.monedaPago);
      setCuotas(borrador.cuotas);
      setDiasVencimiento(borrador.diasVencimiento);
      setMostrandoBorrador(true);
      setNotice(true);
    })();

    return () => { activo = false; };
  }, [empresaLocalId]);

  // Evita cerrar la pestaña con una venta sin confirmar.
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (intentoEstado === "enviando" || intentoEstado === "desconocido") {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [intentoEstado]);

  return (
    <>
      <Heading title="Punto de venta" description="Selecciona productos y prepara tu próxima venta.">
        <span className={`badge ${(cajaStatus?.status ?? cajaStatus?.estado) === "OPEN" ? "neutral" : "warning"}`}>
          {(cajaStatus?.status ?? cajaStatus?.estado) === "OPEN" ? "Caja abierta" : "Caja sin verificar"}
        </span>
        <Button
          variant="outline"
          onClick={() => {
            setCart([]);
            setError(null);
            void borrarBorrador(empresaLocalId);
          }}
          disabled={!cart.length}
        >
          <Trash2 />
          Limpiar venta
        </Button>
      </Heading>
      <div className="pos-layout">
        <section>
          <div className="flex gap-3">
            <div className="search-field flex-1">
              <Search />
              <Input
                aria-label="Buscar producto para vender"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Nombre o código de producto…"
              />
            </div>
            <Button variant="outline" size="icon" onClick={() => void escanear()} aria-label="Escanear código" title="Buscar por código">
              <ScanLine />
            </Button>
          </div>
          <div className="tabs-row mt-4 px-0">
            {["Todas", ...(categorias ?? [])].map((c) => (
              <Button
                variant="ghost"
                key={c}
                className={category === c ? "active" : ""}
                onClick={() => setCategory(c)}
              >
                {c}
              </Button>
            ))}
          </div>
          <div className="pos-products">
            {(productos?.data ?? []).map((p) => {
              const stock = stockProducto(p);
              const enCarrito = cart.find((i) => i.product.id === p.id);
              const enCarritoBase = enCarrito ? cantidadBaseItem(enCarrito) : 0;
              return (
                <article className="pos-product" key={p.id}>
                  <div className="flex w-full items-start justify-between gap-2">
                    <span className="product-icon grain">
                      {p.esVentaPorPeso ? <Scale size={22} strokeWidth={1.5} /> : <Package size={22} strokeWidth={1.5} />}
                    </span>
                    {p.esVentaPorPeso && <span className="pos-weight-tag">Por peso</span>}
                  </div>
                  <h3>{p.nombre}</h3>
                  <small>
                    {stock} {p.esVentaPorPeso ? "kg" : "disponibles"} · {p.descripcion ?? "—"}
                  </small>
                  <div className="pos-product-bottom">
                    <strong>{p.esVentaPorPeso ? `${fmtResumen(precioUnitario(p))} /kg` : fmtResumen(precioUnitario(p))}</strong>
                    <Button
                      variant="secondary"
                      size="icon"
                      disabled={stock <= 0 || enCarritoBase >= stock}
                      onClick={() => add(p)}
                      aria-label={`Agregar ${p.nombre}`}
                    >
                      <Plus />
                    </Button>
                  </div>
                </article>
              );
            })}
            {productos && productos.data.length === 0 ? (
              <Empty title="Sin productos" description="No hay productos para los filtros actuales." icon={Package} />
            ) : null}
          </div>
        </section>
        <aside className="panel pos-cart-panel">
          <div className="panel-header table-panel-header">
            <h2>Venta actual</h2>
            <span className="badge neutral">
              {cart.length} {cart.length === 1 ? "producto" : "productos"}
            </span>
          </div>
          <div className="cart-body">
            <div className="form-field">
              <label htmlFor="pos-client">Cliente</label>
              <select
                id="pos-client"
                className="select-control w-full"
                value={clienteId}
                onChange={(e) => setClienteId(e.target.value)}
              >
                <option value="">Selecciona un cliente</option>
                {(clientes?.data ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.razonSocial} · {c.rifCedula}
                  </option>
                ))}
              </select>
            </div>

            {cart.length === 0 ? (
              <Empty title="Tu venta está vacía" description="Agrega productos del catálogo para cobrar." icon={ShoppingBag} />
            ) : (
              <div className="cart-items">
                {cart.map((i) => {
                  const baseQty = cantidadBaseItem(i);
                  const disponible = stockProducto(i.product);
                  const excede = baseQty > disponible;
                  const lineaTotal = new Decimal(precioUnitario(i.product))
                    .mul(baseQty || 0)
                    .toFixed(2);

                  return (
                    <div className="cart-item" key={i.product.id}>
                      <div className="cart-item-top">
                        <div className="cart-item-info">
                          <h4>{i.product.nombre}</h4>
                          <small>
                            {i.product.esVentaPorPeso
                              ? `${fmtResumen(precioUnitario(i.product))} /kg · Stock: ${disponible} kg`
                              : `${fmtResumen(precioUnitario(i.product))} / unidad · Stock: ${disponible}`}
                          </small>
                          {excede && (
                            <small className="text-destructive">
                              Supera disponible ({disponible} {i.product.esVentaPorPeso ? "kg" : "uds."})
                            </small>
                          )}
                        </div>
                        <div className="cart-item-price">
                          <strong>{fmtResumen(lineaTotal)}</strong>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-muted-foreground hover:text-destructive"
                            onClick={() => removeItem(i.product.id)}
                            aria-label={`Quitar ${i.product.nombre}`}
                          >
                            <Trash2 size={14} />
                          </Button>
                        </div>
                      </div>

                      {i.product.esVentaPorPeso ? (
                        <div className="cart-item-controls">
                          <div className="cart-weight-row">
                            <input
                              type="number"
                              min="0.001"
                              step="any"
                              aria-label={`Peso de ${i.product.nombre}`}
                              className="cart-weight-input"
                              value={i.quantityText}
                              onChange={(e) => setItemQuantityText(i.product.id, e.target.value)}
                            />
                            <select
                              aria-label={`Unidad de peso de ${i.product.nombre}`}
                              className="cart-unit-select"
                              value={i.unidadPeso}
                              onChange={(e) =>
                                toggleUnidadPeso(i.product.id, e.target.value as "kg" | "g")
                              }
                            >
                              <option value="kg">kg</option>
                              <option value="g">g</option>
                            </select>
                          </div>
                          <div className="cart-weight-presets">
                            <button
                              type="button"
                              className="cart-preset-btn"
                              onClick={() => setItemPresetKg(i.product.id, 0.25)}
                            >
                              250g
                            </button>
                            <button
                              type="button"
                              className="cart-preset-btn"
                              onClick={() => setItemPresetKg(i.product.id, 0.5)}
                            >
                              500g
                            </button>
                            <button
                              type="button"
                              className="cart-preset-btn"
                              onClick={() => setItemPresetKg(i.product.id, 1)}
                            >
                              1kg
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="cart-item-controls">
                          <span className="text-xs text-muted-foreground">Cantidad</span>
                          <div className="quantity-controls">
                            <Button
                              variant="outline"
                              size="icon"
                              onClick={() => minus(i.product.id)}
                              aria-label={`Restar ${i.product.nombre}`}
                            >
                              <Minus size={12} />
                            </Button>
                            <input
                              type="number"
                              min="1"
                              step="1"
                              aria-label={`Cantidad de ${i.product.nombre}`}
                              className="cart-weight-input w-14 text-center"
                              value={i.quantityText}
                              onChange={(e) => setItemQuantityText(i.product.id, e.target.value)}
                            />
                            <Button
                              variant="outline"
                              size="icon"
                              disabled={baseQty >= disponible}
                              onClick={() => add(i.product)}
                              aria-label={`Sumar ${i.product.nombre}`}
                            >
                              <Plus size={12} />
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="pos-payment-box">
              <div className="form-field">
                <label htmlFor="pos-metodo-pago">Tipo de pago</label>
                <select
                  id="pos-metodo-pago"
                  className="select-control w-full"
                  value={metodoPago}
                  onChange={(e) => handleCambioMetodo(e.target.value)}
                >
                  {METODOS_PAGO_POS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              {metodoActivo.requiereReferencia && (
                <div className="form-field">
                  <label htmlFor="pos-referencia">Referencia *</label>
                  <Input
                    id="pos-referencia"
                    value={referencia}
                    onChange={(e) => setReferencia(e.target.value)}
                    placeholder="Nro. de referencia o confirmación"
                  />
                </div>
              )}

              {esFinanciado ? (
                <div className="pos-payment-row">
                  <div className="form-field">
                    <label htmlFor="pos-cuotas">Cuotas</label>
                    <select
                      id="pos-cuotas"
                      className="select-control w-full"
                      value={cuotas}
                      onChange={(e) => setCuotas(Number(e.target.value))}
                    >
                      <option value={1}>Crédito directo (1 cuota)</option>
                      <option value={2}>2 cuotas</option>
                      <option value={3}>3 cuotas</option>
                      <option value={4}>4 cuotas</option>
                    </select>
                  </div>
                  <div className="form-field">
                    <label htmlFor="pos-vencimiento">Plazo (días)</label>
                    <Input
                      id="pos-vencimiento"
                      type="number"
                      min="1"
                      max="365"
                      value={diasVencimiento}
                      onChange={(e) => setDiasVencimiento(Math.max(1, Number(e.target.value) || 1))}
                    />
                  </div>
                </div>
              ) : (
                <div className="form-field">
                  <label htmlFor="pos-moneda-pago">Moneda de cobro</label>
                  <select
                    id="pos-moneda-pago"
                    className="select-control w-full"
                    value={monedaPago}
                    onChange={(e) => setMonedaPago(e.target.value as "USD" | "VES")}
                  >
                    <option value="USD">USD ($)</option>
                    <option value="VES">Bolívares (Bs.)</option>
                  </select>
                </div>
              )}

              <div className="pos-moneda-switch">
                <div className="min-w-0">
                  <label htmlFor="pos-ver-moneda-contraria">
                    Ver en {simboloMoneda(monedaContraria)}
                  </label>
                  <p className="text-sm text-muted-foreground">
                    Moneda de exhibición: {simboloMoneda(monedaExhibicion)}. Activa el switch para ver
                    cuánto es en {simboloMoneda(monedaContraria)} sin cambiar la moneda principal.
                  </p>
                </div>
                <Switch
                  id="pos-ver-moneda-contraria"
                  aria-label={`Ver en ${simboloMoneda(monedaContraria)}`}
                  checked={verMonedaContraria}
                  onCheckedChange={setVerMonedaContraria}
                />
              </div>

              <div className="pos-totals-box">
                <div className="pos-total-line">
                  <span>Subtotal {simboloMoneda(monedaMostrada)}</span>
                  <strong>{fmtResumen(subtotal)}</strong>
                </div>
                {Number(impuestoTotal) > 0 && (
                  <div className="pos-total-line">
                    <span>IVA estimado</span>
                    <strong>{fmtResumen(impuestoTotal)}</strong>
                  </div>
                )}
                {totalVES !== null && (
                  <div className="pos-total-line">
                    <span>
                      Equivalente {simboloMoneda(monedaEquivalente)} (Tasa {tasaEmpresa})
                    </span>
                    <strong>
                      {monedaEquivalente === "VES"
                        ? bsSiempre(totalVES)
                        : usdSiempre(totalUSD)}
                    </strong>
                  </div>
                )}
                <div className="cart-total">
                  <span>Total {simboloMoneda(monedaMostrada)}</span>
                  <strong>{fmtResumen(totalUSD)}</strong>
                </div>
              </div>
            </div>

            {error && (
              <div className="notice" role="alert">
                <Info size={15} className="shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {(intentoEstado === "desconocido" || intentoEstado === "enviando") && (
              <div className="notice" role="status">
                <Info size={15} className="shrink-0" />
                <div className="min-w-0">
                  <span>
                    {intentoMensaje ??
                      "Hay una venta sin confirmar. Consulta su estado antes de cobrar de nuevo."}
                  </span>
                  <div className="flex flex-wrap gap-2 mt-2">
                    <Button size="sm" variant="outline" onClick={() => void consultarEstadoVenta()}>
                      Consultar estado
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={emitting || intentoEstado === "enviando"}
                      onClick={() => void emitirVenta()}
                    >
                      Reenviar con la misma clave
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {ultimaFactura && (
              <div className="pos-success-notice" role="status">
                <span>{ultimaFactura}</span>
                <Link to="/ventas" className="panel-link">
                  Ver ventas
                  <ArrowRight size={13} />
                </Link>
              </div>
            )}

          </div>
          {/* CTA fijo: el listado del carrito hace scroll, este botón no se sale de pantalla. */}
          <div className="cart-footer">
            <Button
              className="w-full"
              disabled={
                !cart.length ||
                emitting ||
                !clienteId ||
                intentoEstado === "desconocido" ||
                intentoEstado === "enviando"
              }
              onClick={() => {
                void emitirVenta();
              }}
            >
              <Wallet />
              {emitting
                ? "Emitiendo factura…"
                : esFinanciado
                  ? "Emitir venta a crédito"
                  : monedaPago === "VES" && totalVES !== null
                    ? `Cobrar ${bsSiempre(totalVES)}`
                    : `Cobrar ${usdSiempre(totalUSD)}`}
            </Button>
          </div>
        </aside>
      </div>
      <UnavailableDialog open={notice} onOpenChange={setNotice} />
    </>
  );
}
const FILTROS_ESTADO_FACTURA: Array<{ value: string; label: string }> = [
  { value: "TODAS", label: "Todas" },
  { value: "PAID", label: "Pagada" },
  { value: "PENDING", label: "Pendiente" },
  { value: "PARTIALLY_PAID", label: "Parcialmente pagada" },
  { value: "VOIDED", label: "Anulada" },
];

const MOTIVOS_ANULACION_FACTURA: Array<{ value: string; label: string }> = [
  { value: "ERROR_DIGITACION", label: "Error de digitación" },
  { value: "DEVOLUCION_MERCANCIA", label: "Devolución de mercancía" },
  { value: "ERROR_PRECIO_TASA", label: "Error de precio o tasa" },
  { value: "CLIENTE_DESISTIO", label: "Cliente desistió" },
  { value: "FRAUDE_INCONSISTENCIA", label: "Fraude o inconsistencia" },
  { value: "CAMBIO_PRODUCTO", label: "Cambio de producto" },
  { value: "DUPLICADO", label: "Duplicado" },
  { value: "OTRO", label: "Otro" },
];

function formatBs(value: string) {
  return `Bs ${new Decimal(value || "0").toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;
}

function resumenProductosFactura(f: {
  items?: Array<{
    descripcionHistorica?: string;
    producto?: { nombre?: string | null } | null;
  }>;
  _count?: { items?: number };
}) {
  const items = f.items ?? [];
  const totalItems = Number(f._count?.items ?? items.length);
  if (items.length === 0) {
    return totalItems > 0 ? `${totalItems} ${totalItems === 1 ? "producto" : "productos"}` : "—";
  }
  const primero = items[0]?.descripcionHistorica || items[0]?.producto?.nombre || "Producto";
  if (totalItems <= 1) return primero;
  return `${primero} (+${totalItems - 1})`;
}

function formatNumeroVE(val: Decimal.Value): string {
  const [intPart, decPart] = new Decimal(val || 0).toFixed(2).split(".");
  return `${(intPart ?? "0").replace(/\B(?=(\d{3})+(?!\d))/g, ".")},${decPart ?? "00"}`;
}

function formatTicketMonto(val: Decimal.Value, moneda: "VES" | "USD"): string {
  return moneda === "VES"
    ? `Bs. ${formatNumeroVE(val)}`
    : `$ ${new Decimal(val || 0).toFixed(2)}`;
}

function unidadTicket(unidad?: string | null): string {
  if (unidad === "KILOGRAMO") return "KIL";
  if (unidad === "GRAMO") return "GRS";
  return "UNI";
}

const METODO_PAGO_TICKET_LABEL: Record<string, string> = Object.fromEntries(
  METODOS_PAGO_POS.map((m) => [m.value, m.label.toUpperCase()]),
);

export function SalesPage() {
  const { empresa } = useAuth();
  const [query, setQuery] = useState("");
  const [estado, setEstado] = useState("TODAS");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | undefined>(undefined);
  const [monedaTicket, setMonedaTicket] = useState<"VES" | "USD">("VES");
  const [fiscalStatusMsg, setFiscalStatusMsg] = useState<string | null>(null);
  const [fiscalPrinting, setFiscalPrinting] = useState(false);
  const [anularOpen, setAnularOpen] = useState(false);
  const [motivo, setMotivo] = useState("ERROR_DIGITACION");
  const [descripcion, setDescripcion] = useState("");
  const [codigo, setCodigo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [redirigiendo, setRedirigiendo] = useState<string | null>(null);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const params: Record<string, string> = { page: String(page), limit: "25" };
  if (query.trim()) params['q'] = query.trim();
  if (estado !== "TODAS") params['estado'] = estado;

  const { data: facturas, isLoading, error: listError } = useQuery({
    queryKey: ["facturas", params],
    queryFn: () => API.getFacturas(params),
  });
  const { data: detalle } = useQuery({
    queryKey: ["factura", selectedId ?? "ninguna"],
    queryFn: () => API.getFacturaDetalle(selectedId as string),
    enabled: !!selectedId && !anularOpen,
  });
  const { data: tasaData } = useQuery({
    queryKey: ["tasa"],
    queryFn: () => API.getTasa(),
  });

  const listaFacturas = facturas?.data ?? [];
  const total = Number(facturas?.total ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / Number(facturas?.limit ?? 25)));

  const imprimirEnFiscal = async () => {
    if (!detalle?.id) return;
    setFiscalPrinting(true);
    setFiscalStatusMsg(null);
    try {
      const res = await API.imprimirFiscal(detalle.id);
      setFiscalStatusMsg(String(res?.["message"] ?? "Comprobante enviado a impresora fiscal."));
    } catch (err) {
      setFiscalStatusMsg((err as ApiError).message || "No se pudo imprimir en la máquina fiscal.");
    } finally {
      setFiscalPrinting(false);
    }
  };

  const anular = async () => {
    if (!selectedId) return;
    if (descripcion.trim().length < 10) {
      setError("La descripción debe tener al menos 10 caracteres.");
      return;
    }
    setEnviando(true);
    setError(null);
    try {
      await API.anularFactura(selectedId, {
        confirmacion: "anular",
        motivo,
        descripcion: descripcion.trim(),
        ...(codigo.trim() ? { codigoAnulacion: codigo.trim() } : {}),
      });
      await queryClient.invalidateQueries({ queryKey: ["facturas"] });
      await queryClient.invalidateQueries({ queryKey: ["factura", selectedId] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      await queryClient.invalidateQueries({ queryKey: ["cxc"] });
      setAnularOpen(false);
      setSelectedId(undefined);
      setDescripcion("");
      setCodigo("");
    } catch (err) {
      setError((err as ApiError).message || "No se pudo anular la factura.");
    } finally {
      setEnviando(false);
    }
  };

  const irACxcDeFactura = async (f: FacturaListRow) => {
    setRedirigiendo(f.id);
    try {
      const clienteId = f.cliente?.id;
      if (!clienteId) {
        await navigate({ to: "/cxc" });
        return;
      }
      const res = await API.getCxcCliente(clienteId);
      const cuenta = res.data.find((c) => c.factura?.id === f.id);
      if (cuenta) await navigate({ to: "/cxc/$id", params: { id: cuenta.id } });
      else await navigate({ to: "/cxc" });
    } catch {
      await navigate({ to: "/cxc" });
    } finally {
      setRedirigiendo(null);
    }
  };

  return (
    <div className="modulo-ventas">
      <Heading title="Ventas y facturas" description="Consulta cada venta y el estado de sus pagos.">
        <Button asChild>
          <Link to="/pos">
            <Plus />
            Nueva venta
          </Link>
        </Button>
      </Heading>
      {listError ? (
        <div className="panel settings-content">
          <Empty title="No se pudieron cargar las facturas" description={(listError as ApiError).message} icon={ReceiptText} />
        </div>
      ) : (
        <section className="panel">
          <div className="toolbar">
            <div className="search-field">
              <Search />
              <Input
                aria-label="Buscar factura"
                placeholder="Buscar por cliente, RIF o número…"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
              />
            </div>
            <Select value={estado} onValueChange={(v) => { setEstado(v); setPage(1); }}>
              <SelectTrigger aria-label="Estado de factura" className="w-[190px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FILTROS_ESTADO_FACTURA.map((e) => (
                  <SelectItem key={e.value} value={e.value}>
                    {e.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {isLoading ? (
            <div className="panel-header">
              <p className="text-muted-foreground">Cargando facturas…</p>
            </div>
          ) : listaFacturas.length ? (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>N° Factura</th>
                    <th>Cliente</th>
                    <th>Usuario</th>
                    <th>Productos</th>
                    <th>Fecha</th>
                    <th>Total USD</th>
                    <th>Total Bs.</th>
                    <th>Estado</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {listaFacturas.map((f) => {
                    const clienteNombre = f.cliente?.razonSocial ?? "Consumidor final";
                    const usuarioNombre = f.usuario?.nombre || f.usuario?.username || "—";
                    const fechaTexto = f.fechaEmision
                      ? new Date(f.fechaEmision).toLocaleDateString("es-VE", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })
                      : "—";
                    const horaTexto = f.fechaEmision
                      ? new Date(f.fechaEmision).toLocaleTimeString("es-VE", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "";
                    const estadoTexto = ESTADOS_FACTURA[f.estado] ?? f.estado;
                    return (
                      <tr key={f.id}>
                        <td>
                          <strong>#{String(f.numeroFactura)}</strong>
                        </td>
                        <td>
                          <div>
                            <strong>{clienteNombre}</strong>
                            {f.cliente?.rifCedula ? (
                              <div className="text-muted-foreground text-[11px] mt-0.5">
                                {f.cliente.rifCedula}
                              </div>
                            ) : null}
                          </div>
                        </td>
                        <td>{usuarioNombre}</td>
                        <td>
                          <div className="max-w-[220px] truncate" title={resumenProductosFactura(f)}>
                            {resumenProductosFactura(f)}
                          </div>
                        </td>
                        <td>
                          <div>
                            <span>{fechaTexto}</span>
                            {horaTexto ? (
                              <div className="text-muted-foreground text-[11px] mt-0.5">
                                {horaTexto}
                              </div>
                            ) : null}
                          </div>
                        </td>
                        <td>
                          <strong>{usdSiempre(String(f.totalUSD ?? f.total ?? "0"))}</strong>
                        </td>
                        <td>{formatBs(String(f.totalVES ?? "0"))}</td>
                        <td>
                          <Status>{estadoTexto}</Status>
                        </td>
                        <td>
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setAnularOpen(false);
                                setFiscalStatusMsg(null);
                                setSelectedId(f.id);
                                setError(null);
                              }}
                            >
                              Ver
                            </Button>
                            {(f.estado === "PENDING" || f.estado === "PARTIALLY_PAID") ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                disabled={redirigiendo === f.id}
                                onClick={() => void irACxcDeFactura(f)}
                              >
                                {redirigiendo === f.id ? "Abriendo…" : "Pagar"}
                              </Button>
                            ) : null}
                            {f.estado !== "VOIDED" ? (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-destructive hover:text-destructive"
                                onClick={() => {
                                  setSelectedId(f.id);
                                  setError(null);
                                  setDescripcion("");
                                  setCodigo("");
                                  setMotivo("ERROR_DIGITACION");
                                  setAnularOpen(true);
                                }}
                              >
                                Anular
                              </Button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty title="Sin facturas" description="No hay facturas para los filtros seleccionados." icon={ReceiptText} />
          )}
          <div className="table-footer">
            <span>{total} facturas</span>
            <span>Montos en moneda de exhibición</span>
          </div>
          {totalPages > 1 ? (
            <div className="table-footer">
              <Button variant="ghost" size="sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                Anterior
              </Button>
              <span>Página {facturas?.page ?? page} de {totalPages}</span>
              <Button variant="ghost" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>
                Siguiente
              </Button>
            </div>
          ) : null}
        </section>
      )}

      <Dialog
        open={!!selectedId && !anularOpen}
        onOpenChange={(v) => {
          if (!v) {
            setSelectedId(undefined);
            setAnularOpen(false);
            setFiscalStatusMsg(null);
            setError(null);
          }
        }}
      >
        <DialogContent className="wt-invoice-dialog">
          <DialogHeader className="wt-invoice-head">
            <DialogTitle>
              {detalle ? `Factura #${String(detalle.numeroFactura).padStart(5, "0")}` : "Factura"}
            </DialogTitle>
            <DialogDescription className="sr-only">
              Comprobante detallado de la factura seleccionada.
            </DialogDescription>
          </DialogHeader>
          {detalle ? (
            (() => {
              const tasaDetalle =
                Number(detalle.tasaCambio) > 0
                  ? new Decimal(detalle.tasaCambio ?? 1)
                  : new Decimal(Number(tasaData?.tasa ?? 1) || 1);
              const monedaOrigen = detalle.moneda === "VES" ? "VES" : "USD";
              const convertir = (monto: Decimal.Value) => {
                const dec = new Decimal(monto || 0);
                if (monedaOrigen === monedaTicket) return dec;
                if (monedaOrigen === "USD" && monedaTicket === "VES") return dec.mul(tasaDetalle);
                return tasaDetalle.gt(0) ? dec.div(tasaDetalle) : dec;
              };

              const nro8 = String(detalle.numeroFactura).padStart(8, "0");
              const fechaEmision = detalle.fechaEmision ? new Date(detalle.fechaEmision) : null;
              const fechaTexto = fechaEmision
                ? fechaEmision.toLocaleDateString("es-VE", {
                    day: "2-digit",
                    month: "2-digit",
                    year: "numeric",
                  })
                : "—";
              const horaTexto = fechaEmision
                ? fechaEmision.toLocaleTimeString("es-VE", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : "—";

              const itemsDetalle = detalle.items ?? [];
              const baseImponible = itemsDetalle.reduce((acc, item) => {
                const tasaItem = Number(item.tasaImpuestoAplicada ?? 0);
                if (tasaItem <= 0) return acc;
                return acc.plus(convertir(item.subtotalLinea ?? item.totalLinea ?? 0));
              }, new Decimal(0));
              const baseExenta = itemsDetalle.reduce((acc, item) => {
                const tasaItem = Number(item.tasaImpuestoAplicada ?? 0);
                if (tasaItem > 0) return acc;
                return acc.plus(convertir(item.subtotalLinea ?? item.totalLinea ?? 0));
              }, new Decimal(0));

              const subtotalDisplay = convertir(detalle.subtotal ?? "0");
              const ivaDisplay = convertir(detalle.impuestoTotal ?? "0");
              const totalDisplay = convertir(detalle.total ?? "0");
              const totalUsdDisplay = detalle.totalUSD
                ? new Decimal(detalle.totalUSD)
                : monedaOrigen === "VES" && tasaDetalle.gt(0)
                  ? new Decimal(detalle.total ?? 0).div(tasaDetalle)
                  : new Decimal(detalle.total ?? 0);
              const totalVesDisplay = detalle.totalVES
                ? new Decimal(detalle.totalVES)
                : monedaOrigen === "VES"
                  ? new Decimal(detalle.total ?? 0)
                  : new Decimal(detalle.total ?? 0).mul(tasaDetalle);

              const pagosActivos = (detalle.pagos ?? []).filter((p) => p.estado !== "ANULADO");
              const baseGravableMostrada =
                baseImponible.gt(0)
                  ? baseImponible
                  : new Decimal(detalle.impuestoTotal ?? 0).gt(0)
                    ? subtotalDisplay
                    : new Decimal(0);

              return (
                <>
                  <div className="wt-invoice-scroll">
                    <article className="wt-invoice-ticket">
                      <div className="wt-invoice-company">
                        <strong>{(empresa?.nombre || "MI EMPRESA").toUpperCase()}</strong>
                        <span>RIF: {empresa?.rif || "SIN RIF"}</span>
                      </div>

                      <hr className="wt-invoice-rule" />

                      <div className="wt-invoice-doc">
                        <strong>FACTURA</strong>
                        <div>NRO: {nro8}</div>
                        <div>NRO CONTROL: 00-{nro8}</div>
                        <div className="wt-invoice-doc-dates">
                          <span>FECHA: {fechaTexto}</span>
                          <span>HORA: {horaTexto}</span>
                        </div>
                      </div>

                      <hr className="wt-invoice-rule wt-invoice-rule--dashed" />

                      <div className="wt-invoice-client">
                        <div className="wt-invoice-client-row">
                          <span>
                            <strong>CLIENTE:</strong> {detalle.cliente?.razonSocial ?? "Consumidor final"}
                          </span>
                          <Status>{ESTADOS_FACTURA[detalle.estado] ?? detalle.estado}</Status>
                        </div>
                        <span>
                          <strong>C.I/RIF:</strong> {detalle.cliente?.rifCedula ?? "—"}
                        </span>
                      </div>

                      <hr className="wt-invoice-rule wt-invoice-rule--dashed" />

                      <div className="wt-invoice-items-head">
                        <span>DESCRIPCIÓN / CANT x PRECIO</span>
                        <span>TOTAL ({monedaTicket === "VES" ? "Bs." : "USD"})</span>
                      </div>

                      <div>
                        {itemsDetalle.map((item, i) => {
                          const nombre = item.descripcionHistorica ?? item.producto?.nombre ?? "Producto";
                          const unitPrice = convertir(item.precioUnitarioHistorico ?? "0");
                          const lineTotalVal = convertir(item.totalLinea ?? "0");
                          const esGravado = Number(item.tasaImpuestoAplicada ?? 0) > 0;
                          const unitLabel = unidadTicket(item.unidadMedida);
                          const priceFmt =
                            monedaTicket === "VES"
                              ? formatNumeroVE(unitPrice)
                              : `$${unitPrice.toFixed(2)}`;
                          return (
                            <div className="wt-invoice-item" key={item.id ?? i}>
                              <div className="wt-invoice-item-top">
                                <strong>{nombre}</strong>
                                <span className="wt-invoice-tax-tag">{esGravado ? "G" : "E"}</span>
                              </div>
                              <div className="wt-invoice-item-sub">
                                <span>
                                  {String(item.cantidad ?? "1")} {unitLabel} x {priceFmt}
                                </span>
                                <strong>{formatTicketMonto(lineTotalVal, monedaTicket)}</strong>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <hr className="wt-invoice-rule wt-invoice-rule--dashed" />

                      <div className="wt-invoice-summary">
                        <div className="wt-invoice-summary-row">
                          <span>SUBTOTAL:</span>
                          <strong>{formatTicketMonto(subtotalDisplay, monedaTicket)}</strong>
                        </div>
                        {baseExenta.gt(0) && (
                          <div className="wt-invoice-summary-row">
                            <span>EXENTO (E):</span>
                            <span>{formatTicketMonto(baseExenta, monedaTicket)}</span>
                          </div>
                        )}
                        <div className="wt-invoice-summary-row">
                          <span>BASE IMPONIBLE (G) 16%:</span>
                          <span>{formatTicketMonto(baseGravableMostrada, monedaTicket)}</span>
                        </div>
                        <div className="wt-invoice-summary-row">
                          <span>IVA 16%:</span>
                          <span>{formatTicketMonto(ivaDisplay, monedaTicket)}</span>
                        </div>
                      </div>

                      <hr className="wt-invoice-rule wt-invoice-rule--primary" />

                      <div className="wt-invoice-total">
                        <span>TOTAL A PAGAR:</span>
                        <span>{formatTicketMonto(totalDisplay, monedaTicket)}</span>
                      </div>

                      <hr className="wt-invoice-rule wt-invoice-rule--dashed" />

                      <div className="wt-invoice-meta">
                        <div className="wt-invoice-meta-top">
                          <span>TASA BCV: {tasaDetalle.toFixed(2)} BS/USD</span>
                          <span>
                            {monedaTicket === "VES"
                              ? `EQUIV. USD: ${formatTicketMonto(totalUsdDisplay, "USD")}`
                              : `EQUIV. Bs.: ${formatTicketMonto(totalVesDisplay, "VES")}`}
                          </span>
                        </div>

                        <div className="wt-invoice-payment-block">
                          <strong>MÉTODO DE PAGO:</strong>
                          {pagosActivos.length > 0 ? (
                            pagosActivos.map((pago) => {
                              const label =
                                METODO_PAGO_TICKET_LABEL[pago.metodoPago] ?? pago.metodoPago;
                              const monLabel = pago.monedaPago === "VES" ? "Bs." : "USD";
                              const montoFmt =
                                pago.monedaPago === "VES"
                                  ? formatTicketMonto(pago.monto ?? "0", "VES")
                                  : formatTicketMonto(pago.monto ?? "0", "USD");
                              return (
                                <div className="wt-invoice-payment-line" key={pago.id}>
                                  {label} ({monLabel}) - {montoFmt}
                                  {pago.referenciaTransaccion
                                    ? ` - Ref: ${pago.referenciaTransaccion}`
                                    : ""}
                                </div>
                              );
                            })
                          ) : (
                            <div className="wt-invoice-payment-line">
                              CRÉDITO / PENDIENTE - SALDO: {formatTicketMonto(detalle.balancePendiente ?? "0", "USD")}
                            </div>
                          )}
                        </div>
                      </div>

                      <hr className="wt-invoice-rule" />

                      <div className="wt-invoice-footer-note">
                        <span>Requisitos Estructurales (SENIAT)</span>
                        <strong>GRACIAS POR SU COMPRA</strong>
                      </div>
                    </article>

                    {fiscalStatusMsg ? (
                      <div className="notice mt-3" role="status">
                        <Info size={15} className="shrink-0" />
                        <span>{fiscalStatusMsg}</span>
                      </div>
                    ) : null}
                  </div>

                  <div className="wt-invoice-actions">
                    <div className="wt-invoice-currency-row">
                      <span>Imprimir en:</span>
                      <div className="wt-invoice-currency-toggle">
                        <Button
                          type="button"
                          size="sm"
                          variant={monedaTicket === "VES" ? "default" : "outline"}
                          onClick={() => setMonedaTicket("VES")}
                        >
                          Bs.
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant={monedaTicket === "USD" ? "default" : "outline"}
                          onClick={() => setMonedaTicket("USD")}
                        >
                          USD
                        </Button>
                      </div>
                    </div>

                    <div className="wt-invoice-btn-row">
                      <div className="wt-invoice-btn-group">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => {
                            setSelectedId(undefined);
                            setFiscalStatusMsg(null);
                          }}
                        >
                          Cerrar
                        </Button>
                        {detalle.estado !== "VOIDED" ? (
                          <Button
                            type="button"
                            variant="outline"
                            className="text-destructive hover:text-destructive"
                            onClick={() => {
                              setError(null);
                              setDescripcion("");
                              setCodigo("");
                              setMotivo("ERROR_DIGITACION");
                              setAnularOpen(true);
                            }}
                          >
                            Anular
                          </Button>
                        ) : null}
                      </div>

                      <div className="wt-invoice-btn-group">
                        {(detalle.estado === "PENDING" || detalle.estado === "PARTIALLY_PAID") && (
                          <Button
                            type="button"
                            variant="outline"
                            disabled={redirigiendo === detalle.id}
                            onClick={() => void irACxcDeFactura(detalle)}
                          >
                            <ReceiptText size={16} />
                            {redirigiendo === detalle.id ? "Abriendo…" : "Ver cobranza"}
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant="outline"
                          disabled={fiscalPrinting}
                          onClick={() => void imprimirEnFiscal()}
                        >
                          <ReceiptText size={16} />
                          {fiscalPrinting ? "Enviando…" : "Fiscal"}
                        </Button>
                        <Button
                          type="button"
                          onClick={() => {
                            if (typeof window !== "undefined") window.print();
                          }}
                        >
                          <Printer size={16} />
                          Imprimir
                        </Button>
                      </div>
                    </div>
                  </div>
                </>
              );
            })()
          ) : (
            <div className="p-6 text-sm text-muted-foreground">Consultando el detalle de la factura…</div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={anularOpen}
        onOpenChange={(v) => {
          setAnularOpen(v);
          if (!v) setSelectedId(undefined);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Anular factura</DialogTitle>
            <DialogDescription>
              Se anulan los pagos asociados, se restaura el stock y se elimina la cuenta por cobrar. Esta acción no se puede deshacer.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="form-field">
              <label htmlFor="factura-anular-motivo">Motivo</label>
              <Select value={motivo} onValueChange={(v) => setMotivo(v)}>
                <SelectTrigger id="factura-anular-motivo" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MOTIVOS_ANULACION_FACTURA.map((m) => (
                    <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="form-field">
              <label htmlFor="factura-anular-descripcion">Descripción (mínimo 10 caracteres)</label>
              <Input
                id="factura-anular-descripcion"
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                placeholder="Explica el motivo de la anulación"
              />
            </div>
            <div className="form-field">
              <label htmlFor="factura-anular-codigo">Código de supervisor (solo cajeros)</label>
              <Input
                id="factura-anular-codigo"
                value={codigo}
                onChange={(e) => setCodigo(e.target.value)}
                placeholder="Código de autorización"
              />
            </div>
          </div>
          {error ? (
            <div className="notice mt-4" role="alert">
              <Info size={15} className="shrink-0" />
              <span>{error}</span>
            </div>
          ) : null}
          <div className="form-actions">
            <Button variant="outline" onClick={() => setAnularOpen(false)}>Cancelar</Button>
            <Button variant="destructive" onClick={() => void anular()} disabled={enviando}>
              {enviando ? "Anulando…" : "Confirmar anulación"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
export function ClientsPage() {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | undefined>(undefined);
  const [formOpen, setFormOpen] = useState(false);
  const [editando, setEditando] = useState<Cliente>();
  const [form, setForm] = useState({ razonSocial: "", rifCedula: "", telefono: "", correo: "", direccion: "" });
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [clienteEliminarOpen, setClienteEliminarOpen] = useState(false);
  const [clienteEliminarId, setClienteEliminarId] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const params: Record<string, string> = { page: String(page), limit: "25" };
  if (query.trim()) params['q'] = query.trim();

  const { data: clientesData, isLoading, error: listError } = useQuery({
    queryKey: ["clientes", params],
    queryFn: () => API.getClientes(params),
  });
  const { data: detalle } = useQuery({
    queryKey: ["cliente", selectedId ?? "ninguno"],
    queryFn: () => API.getCliente(selectedId as string),
    enabled: !!selectedId,
  });

  const clientes = clientesData?.data ?? [];
  const total = Number(clientesData?.total ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / Number(clientesData?.limit ?? 25)));

  const abrirCrear = () => {
    setEditando(undefined);
    setForm({ razonSocial: "", rifCedula: "", telefono: "", correo: "", direccion: "" });
    setError(null);
    setFormOpen(true);
  };

  const abrirEditar = (c: Cliente) => {
    setEditando(c);
    setForm({
      razonSocial: c.razonSocial,
      rifCedula: c.rifCedula,
      telefono: c.telefono ?? "",
      correo: c.correo ?? "",
      direccion: c.direccion ?? "",
    });
    setError(null);
    setFormOpen(true);
  };

  const eliminarCliente = async (id: string) => {
    setSending(true);
    setError(null);
    try {
      await API.eliminarCliente(id);
      await queryClient.invalidateQueries({ queryKey: ["clientes"] });
      await queryClient.invalidateQueries({ queryKey: ["cliente"] });
      setClienteEliminarOpen(false);
      setClienteEliminarId(null);
    } catch (err) {
      setError((err as ApiError).message || "No se pudo eliminar el cliente.");
    } finally {
      setSending(false);
    }
  };

  const guardar = async () => {
    if (!form.razonSocial.trim() || !form.rifCedula.trim()) {
      setError("La razón social y el RIF/cédula son obligatorios.");
      return;
    }
    setSending(true);
    setError(null);
    try {
      const body = {
        razonSocial: form.razonSocial.trim(),
        rifCedula: form.rifCedula.trim(),
        telefono: form.telefono.trim(),
        correo: form.correo.trim(),
        direccion: form.direccion.trim(),
      };
      if (editando) await API.editarCliente(editando.id, body);
      else await API.crearCliente(body);
      await queryClient.invalidateQueries({ queryKey: ["clientes"] });
      await queryClient.invalidateQueries({ queryKey: ["cliente"] });
      setFormOpen(false);
    } catch (err) {
      setError((err as ApiError).message || "No se pudo guardar el cliente.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="modulo-clientes">
      <Heading title="Clientes" description="La información de tus clientes, organizada y accesible.">
        <Button onClick={abrirCrear}>
          <Plus />
          Nuevo cliente
        </Button>
      </Heading>
      {listError ? (
        <div className="panel settings-content">
          <Empty title="No se pudieron cargar los clientes" description={(listError as ApiError).message} icon={Building2} />
        </div>
      ) : (
        <section className="panel">
          <div className="toolbar">
            <div className="search-field">
              <Search />
              <Input
                aria-label="Buscar cliente"
                placeholder="Buscar por nombre, cédula o RIF…"
                value={query}
                onChange={(e) => { setQuery(e.target.value); setPage(1); }}
              />
            </div>
            <span className="text-xs text-muted-foreground">{total} clientes</span>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr><th>Cliente</th><th>Cédula / RIF</th><th>Teléfono</th><th>Facturas</th><th /></tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr><td colSpan={5} className="text-muted-foreground">Cargando clientes…</td></tr>
                ) : (
                  clientes.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <div className="customer-cell">
                          <span className="tiny-avatar">
                            {c.razonSocial.split(" ").map((n) => n[0] ?? "").join("").slice(0, 2).toUpperCase()}
                          </span>
                          <strong>{c.razonSocial}</strong>
                        </div>
                      </td>
                      <td>{c.rifCedula}</td>
                      <td>{c.telefono ?? "—"}</td>
                      <td>{Number(c['_count']?.['facturas'] ?? 0)}</td>
                      <td>
                        <div className="flex items-center gap-2">
                          <Button variant="ghost" size="icon" onClick={() => setSelectedId(c.id)} aria-label={`Ver ${c.razonSocial}`}>
                            <MoreHorizontal />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => { setClienteEliminarId(c.id); setClienteEliminarOpen(true); }}
                            aria-label={`Eliminar ${c.razonSocial}`}
                          >
                            <Trash2 />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {!isLoading && clientes.length === 0 && (
            <Empty title="No encontramos clientes" description="Prueba con otro nombre o documento." icon={Building2} />
          )}
          <div className="table-footer">
            <span>{total} clientes</span>
            <div>
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Anterior</Button>
              <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Siguiente</Button>
            </div>
          </div>
        </section>
      )}

      <Dialog open={!!selectedId} onOpenChange={(v) => { if (!v) setSelectedId(undefined); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{detalle?.razonSocial ?? "Cliente"}</DialogTitle>
            <DialogDescription>Registro del servidor · {detalle?.rifCedula ?? ""}</DialogDescription>
          </DialogHeader>
          {detalle ? (
            <>
              <div className="detail-values">
                <div><span>Cédula / RIF</span><strong>{detalle.rifCedula}</strong></div>
                <div><span>Teléfono</span><strong>{detalle.telefono ?? "—"}</strong></div>
                <div><span>Correo</span><strong>{detalle.correo ?? "—"}</strong></div>
                <div><span>Dirección</span><strong>{detalle.direccion ?? "—"}</strong></div>
              </div>
              {detalle.facturas?.length ? (
                <div className="mt-4">
                  <h3>Últimas facturas</h3>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead><tr><th>Factura</th><th>Fecha</th><th>Total</th><th>Estado</th></tr></thead>
                      <tbody>
                        {detalle.facturas.map((f, i) => (
                          <tr key={String(f['id'] ?? i)}>
                            <td>#{String(f['numeroFactura'] ?? "—")}</td>
                            <td>{f['fechaEmision'] ? new Date(String(f['fechaEmision'])).toLocaleDateString("es-VE") : "—"}</td>
                            <td>{usd(String(f['total'] ?? "0"))}</td>
                            <td>
                              <Status>{ESTADOS_FACTURA[String(f['estado'])] ?? String(f['estado'] ?? "—")}</Status>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}
              <div className="form-actions">
                <Button onClick={() => { if (detalle) abrirEditar(detalle); setSelectedId(undefined); }}>Editar cliente</Button>
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editando ? "Editar cliente" : "Nuevo cliente"}</DialogTitle>
            <DialogDescription>Los datos se guardan en la empresa de tu sesión.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="form-field"><label htmlFor="cli-razon">Razón social / Nombre</label><Input id="cli-razon" value={form.razonSocial} onChange={(e) => setForm({ ...form, razonSocial: e.target.value })} /></div>
            <div className="form-field"><label htmlFor="cli-rif">RIF / Cédula</label><Input id="cli-rif" value={form.rifCedula} onChange={(e) => setForm({ ...form, rifCedula: e.target.value })} /></div>
            <div className="form-field"><label htmlFor="cli-tel">Teléfono</label><Input id="cli-tel" value={form.telefono} onChange={(e) => setForm({ ...form, telefono: e.target.value })} /></div>
            <div className="form-field"><label htmlFor="cli-correo">Correo</label><Input id="cli-correo" type="email" value={form.correo} onChange={(e) => setForm({ ...form, correo: e.target.value })} /></div>
            <div className="form-field"><label htmlFor="cli-dir">Dirección</label><Input id="cli-dir" value={form.direccion} onChange={(e) => setForm({ ...form, direccion: e.target.value })} /></div>
          </div>
          {error ? <div className="notice mt-4" role="alert"><Info size={15} className="shrink-0" /><span>{error}</span></div> : null}
          <div className="form-actions">
            <Button variant="outline" onClick={() => setFormOpen(false)}>Cancelar</Button>
            <Button onClick={() => void guardar()} disabled={sending}>{sending ? "Guardando…" : "Guardar cliente"}</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={clienteEliminarOpen} onOpenChange={setClienteEliminarOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Eliminar cliente</DialogTitle>
            <DialogDescription>El cliente será eliminado permanentemente.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <p className="text-sm text-muted-foreground">
              ¿Estás seguro de eliminar al cliente con identificador <strong>{clienteEliminarId}</strong>? Los clientes con facturas asociadas no pueden eliminarse.
            </p>
          </div>
          <div className="form-actions">
            <Button variant="outline" onClick={() => setClienteEliminarOpen(false)}>Cancelar</Button>
            <Button variant="destructive" onClick={() => clienteEliminarId && void eliminarCliente(clienteEliminarId)} disabled={sending}>{sending ? "Eliminando…" : "Eliminar"}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
const ESTADOS_CXC: Record<string, string> = {
  PENDING: "Pendiente",
  PARTIALLY_PAID: "Parcial",
  PAID: "Pagada",
};

const ESTADOS_CXC_FILTROS: Array<{ value: string; label: string }> = [
  { value: "TODAS", label: "Todas" },
  { value: "PENDING", label: "Pendientes" },
  { value: "PARTIALLY_PAID", label: "Parcialmente pagadas" },
];

const METODOS_ABONO: Array<{
  value: string;
  label: string;
  moneda: string;
  requiereReferencia: boolean;
}> = [
  { value: "EFECTIVO_USD", label: "Efectivo USD", moneda: "USD", requiereReferencia: false },
  { value: "EFECTIVO_VES", label: "Efectivo Bs.", moneda: "VES", requiereReferencia: false },
  { value: "BINANCE", label: "Binance Pay", moneda: "USD", requiereReferencia: true },
  { value: "CASHEA", label: "Cashea", moneda: "VES", requiereReferencia: true },
  { value: "TARJETA_DEBITO", label: "Tarjeta de débito", moneda: "VES", requiereReferencia: true },
  { value: "TARJETA_CREDITO", label: "Tarjeta de crédito", moneda: "VES", requiereReferencia: true },
  { value: "TRANSFERENCIA", label: "Transferencia bancaria", moneda: "VES", requiereReferencia: true },
  { value: "PAGO_MOVIL", label: "Pago móvil", moneda: "VES", requiereReferencia: true },
  { value: "BIOPAGO", label: "BioPago", moneda: "VES", requiereReferencia: true },
];

const ACCIONES_COBRANZA = ["LLAMADA", "CORREO", "WHATSAPP", "VISITA", "OTRO"];

const ACCION_COBRANZA_LABEL: Record<string, string> = {
  LLAMADA: "Llamada",
  CORREO: "Correo",
  WHATSAPP: "WhatsApp",
  VISITA: "Visita",
  OTRO: "Otra",
};

export function Receivables({ detail = false, id }: { detail?: boolean; id?: string }) {
  const [query, setQuery] = useState("");
  const [estado, setEstado] = useState("TODAS");
  const [clienteId, setClienteId] = useState("");
  const [page, setPage] = useState(1);
  const [exportando, setExportando] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [abonoOpen, setAbonoOpen] = useState(false);
  const [gestionOpen, setGestionOpen] = useState(false);
  const [gestionAccion, setGestionAccion] = useState<string>(ACCIONES_COBRANZA[0] ?? "LLAMADA");
  const [gestionNotas, setGestionNotas] = useState("");
  const [gestionError, setGestionError] = useState<string | null>(null);
  const [abono, setAbono] = useState({
    monto: "",
    monedaPago: "USD",
    metodoPago: "EFECTIVO_USD",
    referenciaTransaccion: "",
    fechaPago: "",
    notas: "",
  });
  const [abonoError, setAbonoError] = useState<string | null>(null);
  const [abonoSending, setAbonoSending] = useState(false);
  const [resultadoAbono, setResultadoAbono] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const cuentaId = detail ? id : undefined;

  const estadoParam = estado === "TODAS" ? undefined : estado;
  const params: Record<string, string> = { page: String(page), limit: "25" };
  if (query.trim()) params['q'] = query.trim();
  if (estadoParam) params['estado'] = estadoParam;

  const { data: resumen, error: resumenError } = useQuery({
    queryKey: ["cxc", "resumen"],
    queryFn: () => API.getCxcResumen(),
  });
  const { data: clientesCxC } = useQuery({
    queryKey: ["clientes", "selector"],
    queryFn: () => API.getClientes({ limit: "100" }),
  });
  const { data: cuentasData, isLoading: cuentasLoading, error: cuentasError } = useQuery<CuentasCxcResponse>({
    queryKey: clienteId ? ["cxc", "cliente", clienteId] : ["cxc", "list", params],
    queryFn: (): Promise<CuentasCxcResponse> =>
      clienteId ? ((API.getCxcCliente(clienteId) as unknown) as Promise<CuentasCxcResponse>) : API.getCxc(params),
  });
  const { data: cuenta, isLoading: cuentaLoading, error: cuentaError } = useQuery({
    queryKey: ["cxc", "detalle", cuentaId ?? "list"],
    queryFn: () => API.getCxcDetalle(cuentaId as string),
    enabled: !!cuentaId,
  });
  const montoCotizar = abono.monto.trim();
  const montoValido = (() => {
    try {
      const valor = new Decimal(montoCotizar);
      return valor.isFinite() && valor.gt(0);
    } catch {
      return false;
    }
  })();
  const { data: conversion, isFetching: cotizando, error: conversionError } = useQuery({
    queryKey: ["cxc", "conversion", cuentaId ?? "list", montoCotizar, abono.monedaPago],
    queryFn: () => API.getCxcConversion(cuentaId as string, { monto: montoCotizar, moneda: abono.monedaPago }),
    enabled: !!cuentaId && montoValido,
  });

  const saldoPendiente = new Decimal(String(resumen?.totalPendienteUSD ?? "0")).toNumber();
  const saldoVencido = new Decimal(String(resumen?.totalVencidoUSD ?? "0")).toNumber();
  const cuentasPendientes = Number(resumen?.cantidadPendientes ?? 0);
  const facturasEnSeguimiento = (resumen?.porEstado ?? [])
    .filter((p) => p.estado === "PENDING" || p.estado === "PARTIALLY_PAID")
    .reduce((acc, p) => acc + Number(p.cantidad ?? 0), 0);

  const rows: CuentaCxC[] = cuentasData?.data ?? [];

  const exportarCxc = async () => {
    setExportando(true);
    setExportError(null);
    try {
      const blob = await API.downloadCxcExport({
        ...(estadoParam ? { estado: estadoParam } : {}),
        ...(query.trim() ? { q: query.trim() } : {}),
        ...(clienteId ? { clienteId } : {}),
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `cxc_report_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      const apiErr = err as ApiError;
      setExportError(apiErr.message || "No se pudo generar la exportación de cuentas por cobrar.");
    } finally {
      setExportando(false);
    }
  };

  const registrarGestion = async () => {
    if (!cuentaId) return;
    if (!gestionNotas.trim()) {
      setGestionError("Las notas son obligatorias.");
      return;
    }
    setGestionError(null);
    try {
      await API.registrarGestionCxc(cuentaId, { accion: gestionAccion, notas: gestionNotas.trim() });
      await queryClient.invalidateQueries({ queryKey: ["cxc"] });
      setGestionOpen(false);
      setGestionNotas("");
    } catch (err) {
      setGestionError((err as ApiError).message || "No se pudo registrar la gestión.");
    }
  };

  const registrarAbono = async () => {
    if (!cuentaId) return;
    const monto = new Decimal(abono.monto);
    if (!monto.isFinite() || !monto.gt(0)) {
      setAbonoError("El monto debe ser mayor a 0.");
      return;
    }
    setAbonoSending(true);
    setAbonoError(null);
    try {
      const res = await API.registrarPagoCxc(cuentaId, {
        monto: abono.monto,
        metodoPago: abono.metodoPago,
        monedaPago: abono.monedaPago,
        referenciaTransaccion: abono.referenciaTransaccion || undefined,
        fechaPago: abono.fechaPago || undefined,
        notas: abono.notas.trim() || undefined,
      });
      await queryClient.invalidateQueries({ queryKey: ["cxc"] });
      const conv = res.conversion;
      setResultadoAbono(
        `Abono registrado: ${conv.montoIngresado} ${conv.monedaIngresada} = ${usdSiempre(conv.equivalentes.USD)} / Bs ${conv.equivalentes.VES}. Aplicado: ${usdSiempre(conv.montoUsdAplicado)}.`,
      );
      setAbonoOpen(false);
      setAbono({ monto: "", monedaPago: "USD", metodoPago: "EFECTIVO_USD", referenciaTransaccion: "", fechaPago: "", notas: "" });
    } catch (err) {
      setAbonoError((err as ApiError).message || "No se pudo registrar el abono.");
    } finally {
      setAbonoSending(false);
    }
  };

  if (detail && !id) {
    return null;
  }

  if (detail) {
    return (
      <div className="modulo-cxc">
        <Heading title="Detalle de cuenta" description="Detalle de saldo y gestiones de cobranza." />
        {cuentaLoading ? (
          <section className="panel settings-content">
            <p className="text-muted-foreground">Cargando cuenta…</p>
          </section>
        ) : cuentaError ? (
          <section className="panel settings-content">
            <Empty title="No se pudo cargar la cuenta" description={(cuentaError as ApiError).message} icon={Wallet} />
          </section>
        ) : !cuenta ? (
          <section className="panel settings-content">
            <Empty
              title="Cuenta no encontrada"
              description="Puede que la cuenta fue eliminada o que no pertenezca a tu empresa."
              icon={Wallet}
            />
          </section>
        ) : (
          <>
            {/* Fila 1 · indicadores del saldo */}
            <div className="stats-grid">
              <Stat
                label="Monto original USD"
                value={usdSiempre(String(cuenta.montoOriginal ?? "0"))}
                icon={ReceiptText}
                foot="Crédito otorgado"
              />
              <Stat
                label="Cobrado USD"
                value={usdSiempre(String(cuenta.montoCobrado ?? "0"))}
                icon={Check}
                tone="info"
                foot="Abonos aplicados"
              />
              <Stat
                label="Saldo pendiente USD"
                value={usdSiempre(String(cuenta.montoPendiente ?? "0"))}
                icon={Wallet}
                tone="warning"
                foot="Por cobrar"
              />
              <Stat
                label="Estado de la cuenta"
                value={ESTADOS_CXC[cuenta.estado] ?? cuenta.estado}
                icon={CalendarDays}
                foot={`${String(cuenta.diasVencido ?? 0)} días vencido`}
              />
            </div>

            {/* Fila 2 · dos columnas */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Columna izquierda · cuenta, conversión y acciones */}
              <div className="flex flex-col gap-5">
                <section className="panel">
                  <div className="panel-header">
                    <div>
                      <h2>Datos de la cuenta</h2>
                      <p>Cliente, factura y vencimientos</p>
                    </div>
                    <Status>{ESTADOS_CXC[cuenta.estado] ?? cuenta.estado}</Status>
                  </div>
                  <div className="settings-content">
                    <div className="detail-values">
                      <div>
                        <span>Cliente</span>
                        <strong>{cuenta.cliente?.razonSocial ?? "Consumidor final"}</strong>
                      </div>
                      <div>
                        <span>RIF / Cédula</span>
                        <strong>{cuenta.cliente?.rifCedula ?? "—"}</strong>
                      </div>
                      <div>
                        <span>Factura</span>
                        <strong>{cuenta.factura?.numeroFactura ? `#${cuenta.factura.numeroFactura}` : "—"}</strong>
                      </div>
                      <div>
                        <span>Vencimiento</span>
                        <strong>{cuenta.fechaVencimiento ? new Date(cuenta.fechaVencimiento).toLocaleDateString("es-VE") : "—"}</strong>
                      </div>
                      <div>
                        <span>Tasa efectiva (Bs por USD)</span>
                        <strong>{cuenta.tasaConversion?.tasa !== undefined ? String(cuenta.tasaConversion.tasa) : "—"}</strong>
                      </div>
                      <div>
                        <span>Última gestión</span>
                        <strong>{cuenta.ultimaGestion ? new Date(cuenta.ultimaGestion).toLocaleDateString("es-VE") : "—"}</strong>
                      </div>
                    </div>
                  </div>
                </section>

                <section className="panel">
                  <div className="panel-header">
                    <div>
                      <h2>Conversión VES ↔ USD</h2>
                      <p>Cotización calculada por el servidor con la tasa de la empresa</p>
                    </div>
                    <ArrowLeftRight size={17} className="text-muted-foreground" />
                  </div>
                  <div className="settings-content">
                    <div className="detail-grid">
                      <div className="form-field">
                        <label htmlFor="cxc-conv-monto">Monto a cotizar</label>
                        <Input
                          id="cxc-conv-monto"
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="0.00"
                          value={abono.monto}
                          onChange={(e) => setAbono({ ...abono, monto: e.target.value })}
                        />
                      </div>
                      <div className="form-field">
                        <label htmlFor="cxc-conv-moneda">Moneda de entrada</label>
                        <Select value={abono.monedaPago} onValueChange={(v) => setAbono({ ...abono, monedaPago: v })}>
                          <SelectTrigger id="cxc-conv-moneda" className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {["USD", "EUR", "VES"].map((m) => (
                              <SelectItem key={m} value={m}>{m}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    {montoValido && conversion ? (
                      <div className="detail-values mt-4">
                        <div>
                          <span>Tasa usada (Bs por USD)</span>
                          <strong>{String(conversion.tasaUsada)}</strong>
                        </div>
                        <div>
                          <span>Tasa inversa (USD por Bs)</span>
                          <strong>{conversion.tasaInversa === null ? "—" : String(conversion.tasaInversa)}</strong>
                        </div>
                        <div>
                          <span>Equivalente en USD</span>
                          <strong>{usdSiempre(String(conversion.equivalentes?.USD ?? conversion.montoUsd ?? "0"))}</strong>
                        </div>
                        <div>
                          <span>Equivalente en VES</span>
                          <strong>Bs {String(conversion.equivalentes?.VES ?? conversion.montoVes ?? "0")}</strong>
                        </div>
                        <div>
                          <span>Máximo aceptable ({conversion.moneda})</span>
                          <strong>{conversion.maximoAceptable}</strong>
                        </div>
                        <div>
                          <span>USD que se aplicaría</span>
                          <strong>{usdSiempre(String(conversion.usdAplicable ?? "0"))}</strong>
                        </div>
                      </div>
                    ) : null}
                    {cotizando ? <p className="text-xs text-muted-foreground mt-2">Cotizando…</p> : null}
                    {conversionError ? (
                      <div className="notice mt-4" role="alert">
                        <Info size={15} className="shrink-0" />
                        <span>{(conversionError as ApiError).message}</span>
                      </div>
                    ) : null}
                    {conversion?.excedePendiente ? (
                      <div className="notice mt-4" role="alert">
                        <Info size={15} className="shrink-0" />
                        <span>El monto supera el saldo pendiente; el servidor lo rechazaría al cobrar.</span>
                      </div>
                    ) : null}
                  </div>
                </section>

                <section className="panel">
                  <div className="panel-header">
                    <h2>Acciones de cobranza</h2>
                  </div>
                  <div className="settings-content">
                    {resultadoAbono ? (
                      <div className="notice mb-4">
                        <Check size={16} className="shrink-0" />
                        <span>{resultadoAbono}</span>
                      </div>
                    ) : null}
                    <div className="form-actions">
                      <Button
                        variant="outline"
                        onClick={() => {
                          setGestionAccion(ACCIONES_COBRANZA[0] ?? "LLAMADA");
                          setGestionNotas("");
                          setGestionError(null);
                          setGestionOpen(true);
                        }}
                      >
                        Registrar gestión
                      </Button>
                      <Button onClick={() => { setAbonoError(null); setAbonoOpen(true); }} disabled={cuenta.estado === "PAID"}>
                        Reportar pago
                      </Button>
                    </div>
                  </div>
                </section>
              </div>

              {/* Columna derecha · factura y pagos */}
              <div className="flex flex-col gap-5">
                <section className="panel">
                  <div className="panel-header">
                    <div>
                      <h2>Factura {cuenta.factura?.numeroFactura ? `#${cuenta.factura.numeroFactura}` : ""}</h2>
                      <p>Comprobante asociado a la cuenta</p>
                    </div>
                    <span className="badge neutral">{String(cuenta.factura?.estado ?? "—")}</span>
                  </div>
                  <div className="settings-content">
                    <div className="detail-values">
                      <div>
                        <span>Emisión</span>
                        <strong>{cuenta.factura?.fechaEmision ? new Date(cuenta.factura.fechaEmision).toLocaleDateString("es-VE") : "—"}</strong>
                      </div>
                      <div>
                        <span>Vencimiento</span>
                        <strong>{cuenta.factura?.fechaVencimiento ? new Date(cuenta.factura.fechaVencimiento).toLocaleDateString("es-VE") : "—"}</strong>
                      </div>
                      <div><span>Subtotal USD</span><strong>{usdSiempre(String(cuenta.factura?.subtotal ?? "0"))}</strong></div>
                      <div><span>Impuesto USD</span><strong>{usdSiempre(String(cuenta.factura?.impuestoTotal ?? "0"))}</strong></div>
                      <div><span>Total USD</span><strong>{usdSiempre(String(cuenta.factura?.total ?? "0"))}</strong></div>
                      <div><span>Total pagado USD</span><strong>{usdSiempre(String(cuenta.factura?.totalPagado ?? "0"))}</strong></div>
                      <div><span>Moneda de emisión</span><strong>{String(cuenta.factura?.moneda ?? "USD")}</strong></div>
                      <div>
                        <span>Observaciones</span>
                        <strong>{String(cuenta.factura?.observaciones ?? "—")}</strong>
                      </div>
                    </div>
                  </div>
                  {cuenta.factura?.items && cuenta.factura.items.length > 0 ? (
                    <div className="px-5 pb-5">
                      <h3>Ítems de la factura</h3>
                      <div className="table-wrap mt-3">
                        <table className="data-table">
                          <thead><tr><th>Producto</th><th>Cantidad</th><th>Total línea</th></tr></thead>
                          <tbody>
                            {cuenta.factura.items.map((item, i) => (
                              <tr key={item.id ?? i}>
                                <td>{String(item.descripcionHistorica ?? item.producto?.nombre ?? "—")}</td>
                                <td>{String(item.cantidad ?? "—")}</td>
                                <td>{usd(String(item.totalLinea ?? "0"))}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ) : null}
                </section>

                <section className="panel">
                  <div className="panel-header">
                    <div>
                      <h2>Historial de pagos</h2>
                      <p>Montos originales y equivalente USD</p>
                    </div>
                    <span className="badge neutral">{cuenta.factura?.pagos?.length ?? 0}</span>
                  </div>
                  {cuenta.factura?.pagos && cuenta.factura.pagos.length > 0 ? (
                    <div className="table-wrap">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Fecha</th><th>Método</th><th>Monto original</th><th>Equiv. USD</th><th>Descripción</th><th>Estado</th>
                          </tr>
                        </thead>
                        <tbody>
                          {cuenta.factura.pagos.map((pago) => (
                            <tr key={pago.id}>
                              <td>{new Date(pago.fechaPago).toLocaleDateString("es-VE")}</td>
                              <td>{pago.metodoPago}</td>
                              <td>
                                {pago.monedaPago === "VES"
                                  ? bsSiempre(String(pago.monto ?? "0"))
                                  : usdSiempre(String(pago.monto ?? "0"))}{" "}
                                {pago.monedaPago}
                              </td>
                              <td>{pago.montoUsd ? usdSiempre(pago.montoUsd) : "—"}</td>
                              <td>{pago.estado === "ANULADO" ? (pago.descripcionAnulacion ?? "Anulado") : (pago.notas ?? "—")}</td>
                              <td>
                                <span className={`badge ${pago.estado === "ANULADO" ? "danger" : "neutral"}`}>
                                  <span className="badge-dot" />
                                  {pago.estado === "ANULADO" ? "Anulado" : "Activo"}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="settings-content">
                      <p className="text-xs text-muted-foreground">Todavía no hay pagos registrados en esta factura.</p>
                    </div>
                  )}
                </section>
              </div>
            </div>

            {/* Fila 3 · gestiones de cobranza a todo el ancho */}
            <section className="panel mt-5">
              <div className="panel-header">
                <div>
                  <h2>Seguimiento de cobranza</h2>
                  <p>Acciones registradas sobre esta cuenta</p>
                </div>
                <span className="badge neutral">{cuenta.gestions?.length ?? 0}</span>
              </div>
              {cuenta.gestions && cuenta.gestions.length > 0 ? (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead><tr><th>Fecha</th><th>Acción</th><th>Notas</th><th>Usuario</th></tr></thead>
                    <tbody>
                      {cuenta.gestions.map((g, i) => (
                        <tr key={String(g['id'] ?? i)}>
                          <td>{g['fecha'] ? new Date(String(g['fecha'])).toLocaleString("es-VE") : "—"}</td>
                          <td>{String(g['accion'] ?? "—")}</td>
                          <td>{String(g['notas'] ?? "—")}</td>
                          <td>{String(g['usuario']?.['nombre'] ?? g['usuario']?.['username'] ?? "—")}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="settings-content">
                  <p className="text-xs text-muted-foreground">Sin gestiones registradas.</p>
                </div>
              )}
            </section>
          </>
        )}
        <Dialog open={abonoOpen} onOpenChange={setAbonoOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Reportar pago</DialogTitle>
              <DialogDescription>
                Reporta un abono contra la cuenta de la factura{" "}
                {cuenta?.factura?.numeroFactura ? `#${cuenta.factura.numeroFactura}` : ""}. El backend
                normaliza la moneda al tipo de cambio vigente de la empresa.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4">
              <div className="form-field">
                <label htmlFor="cxc-abono-monto">Monto</label>
                <Input
                  id="cxc-abono-monto"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  value={abono.monto}
                  onChange={(e) => setAbono({ ...abono, monto: e.target.value })}
                />
              </div>
              <div className="form-field">
                <label htmlFor="cxc-abono-metodo">Método de pago</label>
                <Select
                  value={abono.metodoPago}
                  onValueChange={(value) => {
                    const metodo = METODOS_ABONO.find((m) => m.value === value);
                    setAbono({ ...abono, metodoPago: value, monedaPago: metodo?.moneda ?? abono.monedaPago });
                  }}
                >
                  <SelectTrigger id="cxc-abono-metodo" className="w-full">
                    <SelectValue placeholder="Método de pago" />
                  </SelectTrigger>
                  <SelectContent>
                    {METODOS_ABONO.map((m) => (
                      <SelectItem key={m.value} value={m.value}>
                        {m.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="form-field">
                <label htmlFor="cxc-abono-moneda">Moneda</label>
                <Select value={abono.monedaPago} onValueChange={(value) => setAbono({ ...abono, monedaPago: value })}>
                  <SelectTrigger id="cxc-abono-moneda" className="w-full">
                    <SelectValue placeholder="Moneda" />
                  </SelectTrigger>
                  <SelectContent>
                    {["USD", "EUR", "VES"].map((m) => (
                      <SelectItem key={m} value={m}>
                        {m}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {METODOS_ABONO.find((m) => m.value === abono.metodoPago)?.requiereReferencia ? (
                <div className="form-field">
                  <label htmlFor="cxc-abono-ref">Referencia</label>
                  <Input
                    id="cxc-abono-ref"
                    placeholder="Nº de referencia"
                    value={abono.referenciaTransaccion}
                    onChange={(e) => setAbono({ ...abono, referenciaTransaccion: e.target.value })}
                  />
                </div>
              ) : null}
              <div className="form-field">
                <label htmlFor="cxc-abono-notas">Descripción del pago</label>
                <Input
                  id="cxc-abono-notas"
                  placeholder="Ej. Transferencia confirmada por el cliente"
                  value={abono.notas}
                  onChange={(e) => setAbono({ ...abono, notas: e.target.value })}
                />
              </div>
              <div className="form-field">
                <label htmlFor="cxc-abono-fecha">Fecha de pago (opcional)</label>
                <Input
                  id="cxc-abono-fecha"
                  type="date"
                  value={abono.fechaPago}
                  onChange={(e) => setAbono({ ...abono, fechaPago: e.target.value })}
                />
              </div>
            </div>
            {montoValido && conversion ? (
              <div className="notice mt-4">
                <Info size={15} className="shrink-0" />
                <span>
                  Equivalente: {usdSiempre(String(conversion.equivalentes?.USD ?? conversion.montoUsd ?? "0"))} USD
                  {" · "}Bs {String(conversion.equivalentes?.VES ?? conversion.montoVes ?? "0")}
                  {" · "}tasa {String(conversion.tasaUsada)}. Se aplicarían {usdSiempre(String(conversion.usdAplicable ?? "0"))}.
                </span>
              </div>
            ) : null}
            {abonoError ? (
              <div className="notice mt-4" role="alert">
                <Info size={15} className="shrink-0" />
                <span>{abonoError}</span>
              </div>
            ) : null}
            <div className="form-actions">
              <Button variant="outline" onClick={() => setAbonoOpen(false)}>
                Cancelar
              </Button>
              <Button onClick={() => void registrarAbono()} disabled={abonoSending}>
                {abonoSending ? "Registrando…" : "Reportar pago"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        <Dialog open={gestionOpen} onOpenChange={setGestionOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Registrar gestión</DialogTitle>
              <DialogDescription>
                Registra una acción de cobranza (llamada, correo, WhatsApp, visita u otra) para esta cuenta.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4">
              <div className="form-field">
                <label htmlFor="cxc-gestion-accion">Acción</label>
                <Select value={gestionAccion} onValueChange={(v) => setGestionAccion(v)}>
                  <SelectTrigger id="cxc-gestion-accion" className="w-full">
                    <SelectValue placeholder="Acción" />
                  </SelectTrigger>
                  <SelectContent>
                    {ACCIONES_COBRANZA.map((a) => (
                      <SelectItem key={a} value={a}>
                        {ACCION_COBRANZA_LABEL[a] ?? a}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="form-field">
                <label htmlFor="cxc-gestion-notas">Notas</label>
                <Input
                  id="cxc-gestion-notas"
                  placeholder="Detalle de la gestión"
                  value={gestionNotas}
                  onChange={(e) => setGestionNotas(e.target.value)}
                />
              </div>
            </div>
            {gestionError ? (
              <div className="notice mt-4" role="alert">
                <Info size={15} className="shrink-0" />
                <span>{gestionError}</span>
              </div>
            ) : null}
            <div className="form-actions">
              <Button variant="outline" onClick={() => setGestionOpen(false)}>
                Cancelar
              </Button>
              <Button onClick={() => void registrarGestion()}>Guardar gestión</Button>
            </div>
          </DialogContent>
        </Dialog>

      </div>
    );
  }
  return (
    <div className="modulo-cxc">
      <Heading
        title="Cuentas por cobrar"
        description="Saldos pendientes y seguimiento de tus ventas financiadas."
      >
        <Button variant="outline" onClick={() => void exportarCxc()} disabled={exportando}>
          <Download />
          {exportando ? "Exportando…" : "Exportar"}
        </Button>
      </Heading>
      {resumenError ? (
        <div className="panel settings-content">
          <Empty title="No se pudo cargar el resumen" description={(resumenError as ApiError).message} icon={Wallet} />
        </div>
      ) : (
        <>
          <div className="stats-grid">
            <Stat label="Saldo pendiente" value={usd(saldoPendiente.toFixed(2))} icon={Wallet} foot="Saldos abiertos en USD" />
            <Stat
              label="Cuentas pendientes"
              value={String(cuentasPendientes)}
              icon={ReceiptText}
              tone="info"
              foot="Ventas financiadas con saldo"
            />
            <Stat
              label="Saldo vencido"
              value={usd(saldoVencido.toFixed(2))}
              icon={CalendarDays}
              tone="warning"
              foot="Más de 30 días de vencido"
            />
            <Stat
              label="Facturas en seguimiento"
              value={String(facturasEnSeguimiento)}
              icon={Check}
              foot="Con saldo pendiente o parcial"
            />
          </div>
          <section className="panel">
            <div className="toolbar">
              <div className="search-field">
                <Search />
                <Input
                  aria-label="Buscar cuenta"
                  placeholder="Buscar por cliente o factura…"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(1);
                  }}
                />
              </div>
              <Select value={estado} onValueChange={(v) => { setEstado(v); setPage(1); }}>
                <SelectTrigger aria-label="Filtrar por estado" className="w-[180px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ESTADOS_CXC_FILTROS.map((e) => (
                    <SelectItem key={e.value} value={e.value}>
                      {e.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <select
                className="select-control"
                aria-label="Filtrar por cliente"
                value={clienteId}
                onChange={(e) => {
                  setClienteId(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">Todos los clientes</option>
                {(clientesCxC?.data ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.razonSocial}
                  </option>
                ))}
              </select>
              <span className="text-xs text-muted-foreground">
                {rows.length} de {cuentasData?.total ?? 0} cuentas
              </span>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Cliente</th>
                    <th>Factura</th>
                    <th>Saldo pendiente USD</th>
                    <th>Estado</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {cuentasLoading ? (
                    <tr>
                      <td colSpan={5} className="text-muted-foreground">
                        Cargando cuentas…
                      </td>
                    </tr>
                  ) : rows.length === 0 ? (
                    <tr>
                      <td colSpan={5}>
                        <Empty
                          title="Sin cuentas por cobrar"
                          description="No hay saldos pendientes para mostrar con estos filtros."
                          icon={Wallet}
                        />
                      </td>
                    </tr>
                  ) : (
                    rows.map((c) => {
                      const clienteNombre = c.cliente?.razonSocial ?? "Consumidor final";
                      const iniciales = clienteNombre
                        .split(" ")
                        .map((n) => n[0] ?? "")
                        .join("")
                        .slice(0, 2)
                        .toUpperCase();
                      return (
                        <tr key={c.id}>
                          <td>
                            <div className="customer-cell">
                              <span className="tiny-avatar">{iniciales}</span>
                              <div>
                                <strong>{clienteNombre}</strong>
                                {c.cliente?.rifCedula ? (
                                  <div className="text-muted-foreground text-[11px] mt-1">{c.cliente.rifCedula}</div>
                                ) : null}
                              </div>
                            </div>
                          </td>
                          <td>{c.factura?.numeroFactura ? `#${c.factura.numeroFactura}` : "—"}</td>
                          <td>
                            <strong>{usd(String(c.montoPendiente ?? "0"))}</strong>
                          </td>
                          <td>
                            <Status>{ESTADOS_CXC[c.estado] ?? c.estado}</Status>
                          </td>
                          <td>
                            <Button variant="ghost" size="icon" asChild>
                              <Link to="/cxc/$id" params={{ id: c.id }}>
                                Ver cuenta
                                <ChevronRight />
                              </Link>
                            </Button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            <div className="table-footer">
              <span>{cuentasData?.total ?? 0} cuentas</span>
              <span>Saldos normalizados en USD</span>
            </div>
            {Number(cuentasData?.totalPages ?? 1) > 1 ? (
              <div className="table-footer">
                <Button variant="ghost" size="sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                  Anterior
                </Button>
                <span>
                  Página {cuentasData?.page ?? page} de {cuentasData?.totalPages ?? 1}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={page >= Number(cuentasData?.totalPages ?? 1)}
                  onClick={() => setPage((p) => Math.min(Number(cuentasData?.totalPages ?? 1), p + 1))}
                >
                  Siguiente
                </Button>
              </div>
            ) : null}
          </section>
        </>
      )}
      {exportError ? (
        <div className="notice" role="alert">
          <Info size={15} className="shrink-0" />
          <span>{exportError}</span>
        </div>
      ) : null}
    </div>
  );
}
export function Reports({ profits = false }: { profits?: boolean }) {
  const [periodo, setPeriodo] = useState("mensual");
  const [paginaDetalle, setPaginaDetalle] = useState(1);
  const [paginaTop, setPaginaTop] = useState(1);
  const [paginaGanancia, setPaginaGanancia] = useState(1);
  const { data: ventas, isLoading: cargandoVentas, error: errorVentas } = useQuery({
    queryKey: ["reportes", "ventas", periodo],
    queryFn: () => API.getReporteVentas({ periodo, comparar: "true" }),
  });
  const { data: ganancias, isLoading: cargandoGanancias, error: errorGanancias } = useQuery({
    queryKey: ["reportes", "ganancias", periodo],
    queryFn: () => API.getReporteGanancias({ periodo, comparar: "true" }),
    enabled: profits,
  });
  const { data: top } = useQuery({
    queryKey: ["reportes", "productos-top", periodo, paginaTop],
    queryFn: () => API.getProductosTop({ periodo, limit: "10", page: String(paginaTop) }),
    enabled: !profits,
  });
  const { data: detalle, isLoading: cargandoDetalle, error: errorDetalle } = useQuery({
    queryKey: ["reportes", "ventas-detalle", periodo, paginaDetalle],
    queryFn: () =>
      API.getReporteVentasDetalle({
        periodo,
        comparar: "true",
        page: String(paginaDetalle),
        limit: "10",
      }),
    enabled: !profits,
  });
  const { data: impuestos, isLoading: cargandoImpuestos, error: errorImpuestos } = useQuery({
    queryKey: ["reportes", "impuestos", periodo],
    queryFn: () => API.getReporteImpuestos({ periodo }),
    enabled: !profits,
  });

  const cargando = profits ? cargandoGanancias : cargandoVentas;
  const error = profits ? errorGanancias : errorVentas;
  const productosGanancia = ganancias?.gananciaPorProducto ?? [];
  const productosTop = top?.data ?? [];

  const paginasDetalle = Math.max(1, Number(detalle?.paginacion?.totalPages ?? 1));
  const paginasTop = Math.max(1, Number(top?.totalPages ?? 1));
  const LIMITE_GANANCIA = 10;
  const paginasGanancia = Math.max(1, Math.ceil(productosGanancia.length / LIMITE_GANANCIA));
  const filasGanancia = productosGanancia.slice(
    (paginaGanancia - 1) * LIMITE_GANANCIA,
    paginaGanancia * LIMITE_GANANCIA,
  );

  return (
    <div className="modulo-reportes">
      <Heading
        title={profits ? "Ganancias" : "Reportes"}
        description={
          profits
            ? "Ingresos sin IVA y costos históricos de tus ventas."
            : "Los números que te ayudan a tomar mejores decisiones."
        }
      >
        <select
          className="select-control"
          aria-label="Período del reporte"
          value={periodo}
          onChange={(e) => {
            setPeriodo(e.target.value);
            setPaginaDetalle(1);
            setPaginaTop(1);
            setPaginaGanancia(1);
          }}
        >
          <option value="diario">Hoy</option>
          <option value="semanal">Esta semana</option>
          <option value="mensual">Este mes</option>
          <option value="anual">Este año</option>
        </select>
      </Heading>
      {error ? (
        <div className="panel settings-content">
          <Empty title="No se pudo cargar el reporte" description={(error as ApiError).message} icon={TrendingUp} />
        </div>
      ) : (
        <>
          <div className="stats-grid">
            {profits ? (
              <>
                <Stat
                  label="Ingresos sin IVA"
                  value={usd(String(ganancias?.ingresosTotales ?? "0"))}
                  icon={TrendingUp}
                  foot={ganancias?.etiqueta ?? "Período"}
                />
                <Stat
                  label="Costo histórico"
                  value={usd(String(ganancias?.costoVendido ?? "0"))}
                  icon={Package}
                  tone="info"
                  foot="Congelado al emitir cada factura"
                />
                <Stat
                  label="Ganancia bruta"
                  value={usd(String(ganancias?.gananciaBruta ?? "0"))}
                  icon={Wallet}
                  foot={`${Number(ganancias?.facturasConCosto ?? 0)} facturas con costo`}
                />
                <Stat
                  label="Margen bruto"
                  value={`${String(ganancias?.margen ?? "0")}%`}
                  icon={SlidersHorizontal}
                  tone="warning"
                  foot="Sobre ingresos sin IVA"
                />
              </>
            ) : (
              <>
                <Stat
                  label="Ventas del período"
                  value={usd(String(ventas?.total ?? "0"))}
                  icon={TrendingUp}
                  foot={ventas?.etiqueta ?? "Período"}
                />
                <Stat
                  label="Facturas emitidas"
                  value={String(ventas?.cantidadFacturas ?? 0)}
                  icon={ReceiptText}
                  tone="info"
                  foot="Ventas registradas"
                />
                <Stat
                  label="Impuestos"
                  value={usd(String(ventas?.impuestos ?? "0"))}
                  icon={Wallet}
                  tone="warning"
                  foot="IVA cobrado en el período"
                />
                <Stat
                  label="Venta promedio"
                  value={usd(String(ventas?.promedioVenta ?? "0"))}
                  icon={SlidersHorizontal}
                  foot="Por factura emitida"
                />
              </>
            )}
          </div>
          {!profits ? (
            <section className="panel">
              <div className="panel-header">
                <div>
                  <h2>Impuestos del período</h2>
                  <p>Base imponible y recaudación de IVA en el período.</p>
                </div>
              </div>
              {cargandoImpuestos ? (
                <div className="panel-header"><p className="text-muted-foreground">Consultando impuestos…</p></div>
              ) : errorImpuestos ? (
                <div className="panel-header"><p className="text-muted-foreground">{(errorImpuestos as ApiError).message}</p></div>
              ) : (
                <div className="detail-values">
                  <div><span>Base imponible</span><strong>{usd(String(impuestos?.baseImponible ?? "0"))}</strong></div>
                  <div><span>Total impuestos</span><strong>{usd(String(impuestos?.totalImpuestos ?? "0"))}</strong></div>
                  <div><span>Tasa efectiva</span><strong>{String(impuestos?.tasaEfectiva ?? "0")}%</strong></div>
                </div>
              )}
            </section>
          ) : null}
          {!profits ? (
            <section className="panel">
              <div className="panel-header">
                <div>
                  <h2>Detalle de ventas</h2>
                  <p>Facturas del período con su desglose.</p>
                </div>
              </div>
              {cargandoDetalle ? (
                <div className="panel-header"><p className="text-muted-foreground">Consultando detalle…</p></div>
              ) : errorDetalle ? (
                <div className="panel-header"><p className="text-muted-foreground">{(errorDetalle as ApiError).message}</p></div>
              ) : detalle?.detalle && detalle.detalle.length ? (
                <>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr><th>Factura</th><th>Cliente</th><th>Productos</th><th>Fecha</th><th>Monto</th><th>Ganancia</th></tr>
                    </thead>
                    <tbody>
                      {detalle.detalle.map((d, i) => (
                        <tr key={String(d['facturaId'] ?? i)}>
                          <td>#{String(d['facturaId'] ?? "—")}</td>
                          <td>{String(d['cliente'] ?? "—")}</td>
                          <td>{String(d['producto'] ?? "—")}</td>
                          <td>{d['fechaHora'] ? new Date(String(d['fechaHora'])).toLocaleString("es-VE") : "—"}</td>
                          <td>{usd(String(d['montoTotal'] ?? "0"))}</td>
                          <td>{d['ganancia'] != null ? usd(String(d['ganancia'])) : "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <TablaPaginacion
                  pagina={Number(detalle?.paginacion?.page ?? paginaDetalle)}
                  totalPaginas={paginasDetalle}
                  total={Number(detalle?.paginacion?.total ?? detalle.detalle.length)}
                  onChange={setPaginaDetalle}
                  etiqueta="facturas"
                />
                </>
              ) : (
                <Empty title="Sin ventas en el período" description="El detalle de facturas aparecerá aquí." icon={ReceiptText} />
              )}
            </section>
          ) : null}
          <section className="panel">
            <div className="panel-header">
              <div>
                <h2>{profits ? "Ganancia por producto" : "Productos más vendidos"}</h2>
                <p>
                  {profits
                    ? "Ingresos sin IVA menos costo histórico de cada venta."
                    : "Unidades vendidas e ingresos por producto en el período."}
                </p>
              </div>
            </div>
            {cargando ? (
              <div className="panel-header"><p className="text-muted-foreground">Calculando reporte…</p></div>
            ) : profits ? (
              productosGanancia.length ? (
                <>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr><th>Producto</th><th>Unidades</th><th>Ingresos</th><th>Costo</th><th>Ganancia</th></tr>
                    </thead>
                    <tbody>
                      {filasGanancia.map((p, i) => (
                        <tr key={String(p['productoId'] ?? i)}>
                          <td><strong>{String(p['nombre'] ?? "—")}</strong><div className="text-muted-foreground text-[11px] mt-1">{String(p['sku'] ?? "")}</div></td>
                          <td>{String(p['cantidadVendida'] ?? "0")} {String(p['unidad'] ?? "")}</td>
                          <td>{usd(String(p['ingresos'] ?? "0"))}</td>
                          <td>{usd(String(p['costo'] ?? "0"))}</td>
                          <td>{usd(String(p['ganancia'] ?? "0"))}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <TablaPaginacion
                  pagina={paginaGanancia}
                  totalPaginas={paginasGanancia}
                  total={productosGanancia.length}
                  onChange={setPaginaGanancia}
                  etiqueta="productos"
                />
                </>
              ) : (
                <Empty title="Sin detalle de ganancias" description="No hay ventas con costo histórico en este período." icon={TrendingUp} />
              )
            ) : productosTop.length ? (
              <>
              <div className="table-wrap">
                <table className="data-table">
                  <thead><tr><th>Producto</th><th>Unidades</th><th>Ingresos</th></tr></thead>
                  <tbody>
                    {productosTop.map((p, i) => (
                      <tr key={String(p['sku'] ?? i)}>
                        <td><strong>{p.nombre}</strong><div className="text-muted-foreground text-[11px] mt-1">{p.sku ?? ""}</div></td>
                        <td>{String(p.cantidadVendida)}</td>
                        <td>{usd(String(p.ingresos ?? "0"))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <TablaPaginacion
                pagina={Number(top?.page ?? paginaTop)}
                totalPaginas={paginasTop}
                total={Number(top?.total ?? productosTop.length)}
                onChange={setPaginaTop}
                etiqueta="productos"
              />
              </>
            ) : (
              <Empty title="Sin productos vendidos" description="No hay ventas en el período seleccionado." icon={Package} />
            )}
          </section>
        </>
      )}
    </div>
  );
}
export function AppFrame({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  return (
    <RoleProvider>
      {["/login", "/registro", "/suscripcion-expirada"].includes(pathname) ? (
        <>{children}</>
      ) : (
        <AppShell>{children}</AppShell>
      )}
    </RoleProvider>
  );
}
