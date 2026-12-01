import Decimal from "decimal.js";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import {
  Search,
  Bell,
  ChevronDown,
  ChevronRight,
  Menu,
  X,
  Building2,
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
  Coffee,
  Milk,
  Wheat,
  Droplets,
  BottleWine,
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
  products,
  moduleNames,
  type Product,
} from "./data";
import { usd, totalCart } from "./money";
import { API, type ApiError, type Cliente, type CuentaCxC, type Producto } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { RoleProvider, useRole } from "./roles";

export function Brand() {
  return (
    <div className="brand">
      <span className="brand-mark">
        <Package size={23} strokeWidth={1.8} />
      </span>
      <span className="brand-name">
        Gestor<span>POS</span>
      </span>
    </div>
  );
}
export function Status({ children }: { children: string }) {
  const warning = ["Pendiente", "Stock bajo", "Parcial", "En revisión"].includes(children);
  const danger = ["Agotado", "Anulado", "Vencida"].includes(children);
  return (
    <span className={`badge ${warning ? "warning" : danger ? "danger" : ""}`}>
      <span className="badge-dot" />
      {children}
    </span>
  );
}
export function ProductIcon({ product }: { product: Product }) {
  const Icon =
    product.icon === "coffee"
      ? Coffee
      : product.icon === "milk"
        ? Milk
        : product.icon === "grain"
          ? Wheat
          : product.icon === "drink"
            ? BottleWine
            : Droplets;
  return (
    <span className={`product-icon ${product.icon}`}>
      <Icon size={24} strokeWidth={1.5} />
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
  const { data: resumenCxc } = useQuery({
    queryKey: ["cxc", "resumen"],
    queryFn: () => API.getCxcResumen(),
    enabled: role.allowedPaths.includes("/cxc"),
  });
  const cuentasPendientes = Number(resumenCxc?.cantidadPendientes ?? 0);
  const nombreMostrado = empresa?.nombre ?? user?.nombre ?? "Mi negocio";
  const iniciales =
    nombreMostrado
      .split(" ")
      .map((n) => n[0] ?? "")
      .join("")
      .slice(0, 2)
      .toUpperCase() || "GP";
  const title =
    moduleNames[pathname] ?? (pathname.startsWith("/cxc/") ? "Detalle de cuenta" : "GestorPOS");
  const visibleGroups = navigation
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => role.allowedPaths.includes(item.path)),
    }))
    .filter((group) => group.items.length > 0);
  return (
    <div className="app-shell">
      {open && <div className="mobile-backdrop" onClick={() => setOpen(false)} />}
      <aside className={`sidebar ${open ? "open" : ""}`} aria-label="Navegación principal">
        <Brand />
        <div className="workspace">
          <span className="workspace-icon">
            <Building2 size={17} />
          </span>
          <div>
            <strong>{nombreMostrado}</strong>
            <small>{role.shortLabel}</small>
          </div>
          <ChevronDown size={13} className="ml-auto text-muted-foreground" />
        </div>
        <nav className="nav-scroll">
          {visibleGroups.map((group) => (
            <div className="nav-section" key={group.title}>
              {group.title === "ADMINISTRACIÓN" ? (
                <details open={group.items.some((i) => i.path === pathname) || undefined}>
                  <summary className="nav-label">{group.title}</summary>
                  {group.items.map((item) => (
                    <Link
                      key={item.path}
                      to={item.path}
                      onClick={() => setOpen(false)}
                      className={`nav-item ${pathname === item.path ? "active" : ""}`}
                    >
                      <item.icon />
                      <span>{item.label}</span>
                    </Link>
                  ))}
                </details>
              ) : (
                <>
                  <div className="nav-label">{group.title}</div>
                  {group.items.map((item) => (
                    <Link
                      key={item.path}
                      to={item.path}
                      onClick={() => setOpen(false)}
                      className={`nav-item ${pathname === item.path ? "active" : ""}`}
                    >
                      <item.icon />
                      <span>{item.label}</span>
                      {item.path === "/cxc" && cuentasPendientes > 0 && (
                        <span className="ml-auto badge neutral">{cuentasPendientes}</span>
                      )}
                    </Link>
                  ))}
                </>
              )}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          {extraNavigation.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              onClick={() => setOpen(false)}
              className="nav-item"
            >
              <item.icon />
              {item.label}
            </Link>
          ))}
          <Button
            variant="ghost"
            className="w-full justify-start"
            onClick={() => {
              logout();
              void navigate({ to: "/login" });
            }}
          >
            <LogOut />
            Cerrar sesión
          </Button>
          <div className="sidebar-note">
            GestorPOS · Venezuela <span className="float-right">v1.0</span>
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
              {open ? <X /> : <Menu />}
            </Button>
            <LayoutIcon />
            <span>Mi negocio</span>
            <ChevronRight size={12} />
            <strong>{title}</strong>
          </div>
          <div className="top-actions">
            <Button
              variant="ghost"
              className="global-search"
              onClick={() => setSearchOpen(true)}
              aria-label="Buscar módulo"
            >
              <Search size={17} />
              <span>Buscar en GestorPOS</span>
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Notificaciones"
              title="Notificaciones"
              onClick={() => setNotice(true)}
            >
              <Bell size={18} />
            </Button>
            <span className="h-7 border-l border-border mx-2" />
            <Link to="/perfil" className="flex items-center gap-9" aria-label="Mi perfil">
              <span className="user-avatar">{iniciales}</span>
              <div className="user-name">
                {nombreMostrado}
                <small>{role.shortLabel}</small>
              </div>
            </Link>
          </div>
        </header>
        <main className="content">
          {children}
          <footer className="page-footer">
            <span>© 2026 GestorPOS. Todos los derechos reservados.</span>
            <span>Hecho para tu negocio, en Venezuela.</span>
          </footer>
        </main>
      </div>
      <Dialog open={searchOpen} onOpenChange={setSearchOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Buscar en GestorPOS</DialogTitle>
            <DialogDescription>Ventas, inventario y administración</DialogDescription>
          </DialogHeader>
          <Input
            aria-label="Buscar pantalla"
            placeholder="¿Qué estás buscando?"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <div className="max-h-80 overflow-y-auto">
            {navigationItems
              .filter((i) => i.label.toLowerCase().includes(query.toLowerCase()))
              .map((i) => (
                <Link
                  key={i.path}
                  to={i.path}
                  onClick={() => setSearchOpen(false)}
                  className="nav-item"
                >
                  <i.icon />
                  {i.label}
                  <ChevronRight className="ml-auto" />
                </Link>
              ))}
          </div>
        </DialogContent>
      </Dialog>
      <Dialog open={notice} onOpenChange={setNotice}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Notificaciones</DialogTitle>
            <DialogDescription>Sin notificaciones reales disponibles.</DialogDescription>
          </DialogHeader>
          <ConnectionNotice />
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
                    <div className="text-muted-foreground text-[9px] mt-1">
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
      status: f["estado"],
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
    fill: ["var(--chart-current)", "var(--info)", "var(--warning)", "var(--chart-previous)"][i % 4] ?? "var(--chart-current)",
  }));
  const totalTransacciones = Number(cajaReporte?.["totalTransacciones"] ?? 0);
  return (
    <>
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
    </>
  );
}
export function Inventory({ viewer = false }: { viewer?: boolean }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Todas");
  const [stock, setStock] = useState("Todos");
  const [selected, setSelected] = useState<Producto>();
  const [crearOpen, setCrearOpen] = useState(false);
  const [editarOpen, setEditarOpen] = useState(false);
  const [ajusteOpen, setAjusteOpen] = useState(false);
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
  });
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
    enabled: !viewer,
  });
  const { data: metricas } = useQuery({
    queryKey: ["productos", "metricas"],
    queryFn: () => API.getProductoMetricas(),
    enabled: !viewer,
  });
  const { data: categorias } = useQuery({
    queryKey: ["productos", "categorias"],
    queryFn: () => API.getCategorias(),
    enabled: !viewer,
  });

  const productos: Producto[] = viewer
    ? products.map((p) => ({
        id: p.id,
        sku: p.id,
        nombre: p.name,
        descripcion: p.detail,
        categoria: p.category,
        precioVenta: p.price,
        costoCompra: p.cost,
        stockActual: p.stock,
        stockMinimo: p.min,
      }))
    : (productosData?.data ?? []).filter((p) =>
        stock === "Disponible" ? Number(p.stockActual ?? 0) > 0 : true,
      );
  const total = Number(productosData?.total ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / Number(productosData?.limit ?? 25)));

  const recargar = async () => {
    await queryClient.invalidateQueries({ queryKey: ["productos"] });
    await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const abrirCrear = () => {
    setForm({ nombre: "", sku: "", descripcion: "", precioVenta: "0", costoCompra: "0", stockActual: "0", stockMinimo: "5", categoria: "General", esVentaPorPeso: false, precioPorKilo: "0", toleranciaPeso: "0", unidadMedida: "UNIDAD" });
    setError(null);
    setCrearOpen(true);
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
    });
    setError(null);
    setEditarOpen(true);
  };

  return (
    <>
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
      {viewer ? (
        <div className="notice mb-4">
          <Info size={16} className="shrink-0" />
          <span>
            El backend no expone el catálogo completo al rol VISOR. Esta vista muestra datos de
            ejemplo; los permisos reales los valida el servidor.
          </span>
        </div>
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
        </>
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
                            <div className="text-muted-foreground text-[10px] mt-1">
                              {p.sku ?? p.id} · {p.descripcion ?? "—"}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>{p.categoria ?? "General"}</td>
                      <td><strong>{usd(String(p.precioUsd ?? p.precioVenta ?? "0"))}</strong></td>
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
      <Dialog open={!!selected} onOpenChange={(v) => { if (!v) setSelected(undefined); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{selected?.nombre}</DialogTitle>
            <DialogDescription>{selected?.sku ?? selected?.id}</DialogDescription>
          </DialogHeader>
          {selected && (
            <>
              <div className="detail-values">
                <div><span>Presentación</span><strong>{selected.descripcion ?? "—"}</strong></div>
                <div><span>Categoría</span><strong>{selected.categoria ?? "General"}</strong></div>
                <div><span>Precio de venta</span><strong>{usd(String(selected.precioVenta ?? "0"))}</strong></div>
                {selected.esVentaPorPeso ? (
                  <>
                    <div><span>Venta por peso</span><strong>Sí ({selected.unidadMedida ?? "KILOGRAMO"})</strong></div>
                    <div><span>Precio por kilo</span><strong>{usd(String(selected.precioPorKilo ?? selected.precioVenta ?? "0"))}</strong></div>
                  </>
                ) : null}
                <div><span>Precio VES</span><strong>{selected.precioVes ? `Bs ${selected.precioVes}` : "—"}</strong></div>
                <div><span>Existencias</span><strong>{String(selected.stockActual ?? 0)} unidades</strong></div>
                <div><span>Stock mínimo</span><strong>{String(selected.stockMinimo ?? 0)} unidades</strong></div>
              </div>
              {!viewer && (
                <div className="form-actions">
                  <Button variant="outline" onClick={() => { setAjusteCantidad("0"); setAjusteOperacion("add"); setError(null); setAjusteOpen(true); }}>
                    Ajustar stock
                  </Button>
                  <Button onClick={() => abrirEditar(selected)}>Editar producto</Button>
                </div>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={crearOpen} onOpenChange={setCrearOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nuevo producto</DialogTitle>
            <DialogDescription>Si no indicas SKU, el servidor lo genera automáticamente.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="form-field"><label htmlFor="prod-nombre">Nombre</label><Input id="prod-nombre" value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} /></div>
            <div className="form-field"><label htmlFor="prod-sku">SKU (opcional)</label><Input id="prod-sku" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} /></div>
            <div className="form-field md:col-span-2"><label htmlFor="prod-descripcion">Descripción</label><Input id="prod-descripcion" value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} /></div>
            <div className="form-field"><label htmlFor="prod-precio">Precio de venta USD</label><Input id="prod-precio" type="number" min="0" step="0.01" value={form.precioVenta} onChange={(e) => setForm({ ...form, precioVenta: e.target.value })} /></div>
            <div className="form-field"><label htmlFor="prod-costo">Costo USD</label><Input id="prod-costo" type="number" min="0" step="0.01" value={form.costoCompra} onChange={(e) => setForm({ ...form, costoCompra: e.target.value })} /></div>
            <div className="form-field"><label htmlFor="prod-stock">Existencias</label><Input id="prod-stock" type="number" min="0" step="1" value={form.stockActual} onChange={(e) => setForm({ ...form, stockActual: e.target.value })} /></div>
            <div className="form-field"><label htmlFor="prod-min">Stock mínimo</label><Input id="prod-min" type="number" min="0" step="1" value={form.stockMinimo} onChange={(e) => setForm({ ...form, stockMinimo: e.target.value })} /></div>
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
    </>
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
export function POS() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("Todas");
  const [cart, setCart] = useState<{ product: Producto; quantity: number }[]>([]);
  const [notice, setNotice] = useState(false);
  const [emitting, setEmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [clienteId, setClienteId] = useState("");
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

  useEffect(() => {
    if (!clienteId && clientes?.data?.length) setClienteId(clientes.data[0]!.id);
  }, [clientes, clienteId]);

  const precioUnitario = (p: Producto) =>
    p.esVentaPorPeso ? String(p.precioPorKilo ?? p.precioVenta) : String(p.precioVenta ?? "0");
  const stockProducto = (p: Producto) => Number(p.stockActual ?? 0);

  const add = (p: Producto) =>
    setCart((items) => {
      const item = items.find((i) => i.product.id === p.id);
      if (item && item.quantity >= stockProducto(p)) return items;
      return item
        ? items.map((i) => (i.product.id === p.id ? { ...i, quantity: i.quantity + 1 } : i))
        : [...items, { product: p, quantity: 1 }];
    });
  const minus = (id: string) =>
    setCart((items) =>
      items
        .map((i) => (i.product.id === id ? { ...i, quantity: i.quantity - 1 } : i))
        .filter((i) => i.quantity > 0),
    );
  const total = totalCart(cart.map((i) => ({ price: precioUnitario(i.product), quantity: i.quantity })));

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

  // Emisión real de factura contra el backend (POST /api/facturas).
  const emitirVenta = async () => {
    if (!cart.length) return;
    if (!clienteId) {
      setError("Selecciona un cliente registrado antes de facturar.");
      return;
    }
    if (cajaStatus?.status && cajaStatus.status !== "OPEN") {
      setError("No hay un turno de caja abierto. Abre la caja antes de facturar.");
      return;
    }
    setEmitting(true);
    setError(null);
    const items = cart.map((i) => ({
      productoId: i.product.id,
      cantidad: i.quantity,
      ...(i.product.esVentaPorPeso ? { unidadPeso: "kg" } : {}),
    }));
    const payload: Record<string, any> = {
      clienteId,
      items,
      fechaVencimiento: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      metodoPago: "EFECTIVO_USD",
      cuotas: 1,
      moneda: "USD",
      monedaPago: "USD",
      requestId: `pos-${Date.now()}`,
    };
    try {
      await API.emitirFactura(payload);
      setCart([]);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["facturas"] }),
        queryClient.invalidateQueries({ queryKey: ["cxc"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["productos"] }),
        queryClient.invalidateQueries({ queryKey: ["caja"] }),
      ]);
    } catch (err) {
      const apiErr = err as ApiError;
      setError(apiErr.message || "No se pudo emitir la factura. Verifica los datos de la venta.");
    } finally {
      setEmitting(false);
    }
  };

  return (
    <>
      <Heading title="Punto de venta" description="Selecciona productos y prepara tu próxima venta.">
        <span className={`badge ${cajaStatus?.status === "OPEN" ? "neutral" : "warning"}`}>
          {cajaStatus?.status === "OPEN" ? "Caja abierta" : "Caja sin verificar"}
        </span>
        <Button variant="outline" onClick={() => setCart([])} disabled={!cart.length}>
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
            {(productos?.data ?? []).map((p) => (
              <article className="pos-product" key={p.id}>
                <span className="product-icon grain"><Package size={22} strokeWidth={1.5} /></span>
                <h3>{p.nombre}</h3>
                <small>
                  {stockProducto(p)} disponibles · {p.descripcion ?? "—"}
                </small>
                <div className="pos-product-bottom">
                  <strong>{p.esVentaPorPeso ? `${usd(precioUnitario(p))} /kg` : usd(precioUnitario(p))}</strong>
                  <Button
                    variant="secondary"
                    size="icon"
                    disabled={
                      stockProducto(p) === 0 ||
                      cart.some((i) => i.product.id === p.id && i.quantity >= stockProducto(p))
                    }
                    onClick={() => add(p)}
                    aria-label={`Agregar ${p.nombre}`}
                  >
                    <Plus />
                  </Button>
                </div>
              </article>
            ))}
            {productos && productos.data.length === 0 ? (
              <Empty title="Sin productos" description="No hay productos para los filtros actuales." icon={Package} />
            ) : null}
          </div>
        </section>
        <aside className="panel">
          <div className="panel-header table-panel-header">
            <h2>Venta actual</h2>
            <span className="badge neutral">
              {cart.reduce((sum, i) => sum + i.quantity, 0)} artículos
            </span>
          </div>
          <div className="cart-body">
            <label className="text-xs text-muted-foreground" htmlFor="pos-client">
              Cliente
            </label>
            <select
              id="pos-client"
              className="select-control w-full mt-2"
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
            {cart.length === 0 ? (
              <Empty title="Tu venta está vacía" description="" icon={ShoppingBag} />
            ) : (
              cart.map((i) => (
                <div className="cart-item" key={i.product.id}>
                  <div>
                    <h4>{i.product.nombre}</h4>
                    <small>{i.product.esVentaPorPeso ? `${usd(precioUnitario(i.product))} /kg` : `${usd(precioUnitario(i.product))} / unidad`}</small>
                  </div>
                  <div className="quantity-controls">
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => minus(i.product.id)}
                      aria-label={`Restar ${i.product.nombre}`}
                    >
                      <Minus size={12} />
                    </Button>
                    <span className="text-xs">{i.quantity}</span>
                    <Button
                      variant="outline"
                      size="icon"
                      disabled={i.quantity >= stockProducto(i.product)}
                      onClick={() => add(i.product)}
                      aria-label={`Sumar ${i.product.nombre}`}
                    >
                      <Plus size={12} />
                    </Button>
                  </div>
                </div>
              ))
            )}
            <div className="cart-total">
              <span>Subtotal USD</span>
              <strong>{usd(total)}</strong>
            </div>
            <div className="text-[10px] text-muted-foreground mb-4">
              Impuestos y tasa los calcula el servidor al emitir la factura.
            </div>
            {error && (
              <div className="notice" role="alert">
                <Info size={15} className="shrink-0" />
                <span>{error}</span>
              </div>
            )}
            <Button
              className="w-full"
              disabled={!cart.length || emitting || !clienteId}
              onClick={() => {
                void emitirVenta();
              }}
            >
              <Wallet />
              {emitting ? "Emitiendo factura…" : "Continuar al cobro"}
            </Button>
            <div className="notice mt-4">
              <Info size={15} className="shrink-0" />
              La venta se emite como factura de contado en USD con el fondo de caja abierto.
            </div>
          </div>
        </aside>
      </div>
      <UnavailableDialog open={notice} onOpenChange={setNotice} />
    </>
  );
}
const ESTADOS_FACTURA: Record<string, string> = {
  PAID: "Pagada",
  PENDING: "Pendiente",
  PARTIALLY_PAID: "Parcial",
  VOIDED: "Anulada",
};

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

export function SalesPage() {
  const [query, setQuery] = useState("");
  const [estado, setEstado] = useState("TODAS");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | undefined>(undefined);
  const [anularOpen, setAnularOpen] = useState(false);
  const [motivo, setMotivo] = useState("ERROR_DIGITACION");
  const [descripcion, setDescripcion] = useState("");
  const [codigo, setCodigo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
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
    enabled: !!selectedId,
  });

  const filas = (facturas?.data ?? []).map((f) => {
    const cliente = f.cliente?.razonSocial ?? "Consumidor final";
    return {
      id: f.id,
      client: cliente,
      initials: cliente
        .split(" ")
        .map((n) => n[0] ?? "")
        .join("")
        .slice(0, 2)
        .toUpperCase(),
      time: f.fechaEmision
        ? new Date(f.fechaEmision).toLocaleTimeString("es-VE", { hour: "2-digit", minute: "2-digit" })
        : "",
      date: f.fechaEmision
        ? new Date(f.fechaEmision).toLocaleDateString("es-VE", { day: "2-digit", month: "short", year: "numeric" })
        : "",
      method: f.metodoPago ?? "—",
      total: f.total,
      status: ESTADOS_FACTURA[f.estado] ?? f.estado,
    };
  });
  const total = Number(facturas?.total ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / Number(facturas?.limit ?? 25)));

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
      setDescripcion("");
      setCodigo("");
    } catch (err) {
      setError((err as ApiError).message || "No se pudo anular la factura.");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <>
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
          ) : filas.length ? (
            <SalesTable rows={filas} onDetail={(sale) => { setSelectedId(sale.id); setError(null); }} />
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
        open={!!selectedId}
        onOpenChange={(v) => {
          if (!v) {
            setSelectedId(undefined);
            setAnularOpen(false);
            setError(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{detalle ? `Factura #${String(detalle.numeroFactura)}` : "Factura"}</DialogTitle>
            <DialogDescription>
              {detalle?.fechaEmision
                ? new Date(detalle.fechaEmision).toLocaleDateString("es-VE", { day: "2-digit", month: "long", year: "numeric" })
                : "Consultando el detalle del servidor…"}
            </DialogDescription>
          </DialogHeader>
          {detalle ? (
            <>
              <div className="detail-values">
                <div>
                  <span>Cliente</span>
                  <strong>{detalle.cliente?.razonSocial ?? "Consumidor final"}</strong>
                </div>
                <div>
                  <span>Total</span>
                  <strong>{usd(String(detalle.total ?? "0"))}</strong>
                </div>
                <div>
                  <span>Cobrado</span>
                  <strong>{usd(String(detalle.totalPagado ?? "0"))}</strong>
                </div>
                <div>
                  <span>Saldo pendiente</span>
                  <strong>{usd(String(detalle.balancePendiente ?? "0"))}</strong>
                </div>
                <div>
                  <span>Estado</span>
                  <Status>{ESTADOS_FACTURA[detalle.estado] ?? detalle.estado}</Status>
                </div>
                <div>
                  <span>Vencimiento</span>
                  <strong>{new Date(detalle.fechaVencimiento).toLocaleDateString("es-VE")}</strong>
                </div>
              </div>
              {detalle.items?.length ? (
                <div className="mt-4">
                  <h3>Productos</h3>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead><tr><th>Descripción</th><th>Cantidad</th><th>Total</th></tr></thead>
                      <tbody>
                        {detalle.items.map((item, i) => (
                          <tr key={item.id ?? i}>
                            <td>{item.descripcionHistorica ?? item.producto?.nombre ?? "—"}</td>
                            <td>{String(item.cantidad ?? "—")}</td>
                            <td>{usd(String(item.totalLinea ?? "0"))}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}
              {detalle.pagos?.length ? (
                <div className="mt-4">
                  <h3>Pagos</h3>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead><tr><th>Fecha</th><th>Método</th><th>Monto</th><th>Estado</th></tr></thead>
                      <tbody>
                        {detalle.pagos.map((pago) => (
                          <tr key={pago.id}>
                            <td>{new Date(pago.fechaPago).toLocaleDateString("es-VE")}</td>
                            <td>{pago.metodoPago}</td>
                            <td>{usd(String(pago.monto ?? "0"))} {pago.monedaPago}</td>
                            <td>{pago.estado === "ANULADO" ? <Status>Anulado</Status> : <Status>Pagada</Status>}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}
              {detalle.estado !== "VOIDED" ? (
                <div className="form-actions">
                  <Button variant="destructive" onClick={() => { setError(null); setAnularOpen(true); }}>
                    Anular factura
                  </Button>
                </div>
              ) : null}
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={anularOpen} onOpenChange={setAnularOpen}>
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
    </>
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
    <>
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
                        <Button variant="ghost" size="icon" onClick={() => setSelectedId(c.id)} aria-label={`Ver ${c.razonSocial}`}>
                          <MoreHorizontal />
                        </Button>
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
                            <td>{String(f['estado'] ?? "—")}</td>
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
    </>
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
  const { data: cuentasData, isLoading: cuentasLoading, error: cuentasError } = useQuery({
    queryKey: ["cxc", "list", params],
    queryFn: () => API.getCxc(params),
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
        `Abono registrado: ${conv.montoIngresado} ${conv.monedaIngresada} = ${usd(conv.equivalentes.USD)} / Bs ${conv.equivalentes.VES}. Aplicado: ${usd(conv.montoUsdAplicado)}.`,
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
      <>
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
                value={usd(String(cuenta.montoOriginal ?? "0"))}
                icon={ReceiptText}
                foot="Crédito otorgado"
              />
              <Stat
                label="Cobrado USD"
                value={usd(String(cuenta.montoCobrado ?? "0"))}
                icon={Check}
                tone="info"
                foot="Abonos aplicados"
              />
              <Stat
                label="Saldo pendiente USD"
                value={usd(String(cuenta.montoPendiente ?? "0"))}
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
                          <strong>{usd(String(conversion.equivalentes?.USD ?? conversion.montoUsd ?? "0"))}</strong>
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
                          <strong>{usd(String(conversion.usdAplicable ?? "0"))}</strong>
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
                      <div><span>Subtotal USD</span><strong>{usd(String(cuenta.factura?.subtotal ?? "0"))}</strong></div>
                      <div><span>Impuesto USD</span><strong>{usd(String(cuenta.factura?.impuestoTotal ?? "0"))}</strong></div>
                      <div><span>Total USD</span><strong>{usd(String(cuenta.factura?.total ?? "0"))}</strong></div>
                      <div><span>Total pagado USD</span><strong>{usd(String(cuenta.factura?.totalPagado ?? "0"))}</strong></div>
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
                              <td>{usd(String(pago.monto ?? "0"))} {pago.monedaPago}</td>
                              <td>{pago.montoUsd ? usd(pago.montoUsd) : "—"}</td>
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
                  Equivalente: {usd(String(conversion.equivalentes?.USD ?? conversion.montoUsd ?? "0"))} USD
                  {" · "}Bs {String(conversion.equivalentes?.VES ?? conversion.montoVes ?? "0")}
                  {" · "}tasa {String(conversion.tasaUsada)}. Se aplicarían {usd(String(conversion.usdAplicable ?? "0"))}.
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

      </>
    );
  }
  return (
    <>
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
                                  <div className="text-muted-foreground text-[9px] mt-1">{c.cliente.rifCedula}</div>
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
    </>
  );
}
export function Reports({ profits = false }: { profits?: boolean }) {
  const [periodo, setPeriodo] = useState("mensual");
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
    queryKey: ["reportes", "productos-top", periodo],
    queryFn: () => API.getProductosTop({ periodo, limit: "10" }),
    enabled: !profits,
  });

  const cargando = profits ? cargandoGanancias : cargandoVentas;
  const error = profits ? errorGanancias : errorVentas;
  const productosGanancia = ganancias?.gananciaPorProducto ?? [];
  const productosTop = top?.data ?? [];

  return (
    <>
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
          onChange={(e) => setPeriodo(e.target.value)}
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
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr><th>Producto</th><th>Unidades</th><th>Ingresos</th><th>Costo</th><th>Ganancia</th></tr>
                    </thead>
                    <tbody>
                      {productosGanancia.map((p, i) => (
                        <tr key={String(p['productoId'] ?? i)}>
                          <td><strong>{String(p['nombre'] ?? "—")}</strong><div className="text-muted-foreground text-[9px] mt-1">{String(p['sku'] ?? "")}</div></td>
                          <td>{String(p['cantidadVendida'] ?? "0")} {String(p['unidad'] ?? "")}</td>
                          <td>{usd(String(p['ingresos'] ?? "0"))}</td>
                          <td>{usd(String(p['costo'] ?? "0"))}</td>
                          <td>{usd(String(p['ganancia'] ?? "0"))}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <Empty title="Sin detalle de ganancias" description="No hay ventas con costo histórico en este período." icon={TrendingUp} />
              )
            ) : productosTop.length ? (
              <div className="table-wrap">
                <table className="data-table">
                  <thead><tr><th>Producto</th><th>Unidades</th><th>Ingresos</th></tr></thead>
                  <tbody>
                    {productosTop.map((p, i) => (
                      <tr key={String(p['sku'] ?? i)}>
                        <td><strong>{p.nombre}</strong><div className="text-muted-foreground text-[9px] mt-1">{p.sku ?? ""}</div></td>
                        <td>{String(p.cantidadVendida)}</td>
                        <td>{usd(String(p.ingresos ?? "0"))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <Empty title="Sin productos vendidos" description="No hay ventas en el período seleccionado." icon={Package} />
            )}
          </section>
        </>
      )}
    </>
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
