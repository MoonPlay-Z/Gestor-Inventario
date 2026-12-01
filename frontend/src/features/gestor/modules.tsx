import { useEffect, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  Plus,
  Download,
  Wallet,
  Landmark,
  ArrowLeftRight,
  Users,
  ShieldCheck,
  FileText,
  DatabaseBackup,
  Building2,
  Search,
  Smartphone,
  Check,
  Info,
  BookOpen,
  ReceiptText,
  ScrollText,
  CreditCard,
  Eye,
  LockKeyhole,
  Package,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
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
import { usd } from "./money";
import { Heading, Empty, ConnectionNotice, UnavailableDialog, Stat, Status, Brand } from "./ui";
import { ROLES, useRole } from "./roles";
import {
  API,
  type ApiError,
  type BitacoraEntry,
  type Cliente,
  type Cotizacion,
  type PagoRow,
  type Producto,
  type Usuario,
} from "@/lib/api";
import { useAuth } from "@/lib/auth";

function Field({
  label,
  id,
  type = "text",
  value,
  placeholder,
  disabled = false,
  autoComplete,
  onChange,
}: {
  label: string;
  id: string;
  type?: string;
  value?: string;
  placeholder?: string;
  disabled?: boolean;
  autoComplete?: string;
  onChange?: (value: string) => void;
}) {
  return (
    <div className="form-field">
      <label htmlFor={id}>{label}</label>
      <Input
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        autoComplete={autoComplete}
      />
    </div>
  );
}
export function SettingsPage() {
  const { empresa } = useAuth();
  const [tab, setTab] = useState("Empresa");
  const [form, setForm] = useState({ nombre: "", rif: "", telefono: "", email: "", direccion: "", monedaExhibicion: "USD" });
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const queryClient = useQueryClient();

  const { data: config, error: configError } = useQuery({
    queryKey: ["config"],
    queryFn: () => API.getConfig(),
  });
  const { data: fiscal } = useQuery({
    queryKey: ["fiscal", "status"],
    queryFn: () => API.getFiscalStatus(),
    enabled: tab === "Impresión",
  });

  useEffect(() => {
    if (!config) return;
    setForm({
      nombre: config.empresa?.nombre ?? "",
      rif: config.empresa?.rif ?? "",
      telefono: config.empresa?.telefono ?? "",
      email: config.empresa?.email ?? "",
      direccion: config.empresa?.direccion ?? "",
      monedaExhibicion: config.moneda?.monedaExhibicion ?? "USD",
    });
  }, [config]);

  const empresaId = empresa?.id;

  const guardar = async () => {
    if (!empresaId) {
      setError("No se pudo identificar la empresa de la sesión.");
      return;
    }
    setGuardando(true);
    setError(null);
    try {
      await API.guardarConfigEmpresa(empresaId, {
        nombre: form.nombre,
        rif: form.rif,
        telefono: form.telefono,
        email: form.email,
        direccion: form.direccion,
        monedaExhibicion: form.monedaExhibicion,
      });
      await queryClient.invalidateQueries({ queryKey: ["config"] });
      await queryClient.invalidateQueries({ queryKey: ["empresa"] });
    } catch (err) {
      setError((err as ApiError).message || "No se pudo guardar la configuración.");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <>
      <Heading title="Configuración" description="Administra la información y las preferencias de tu empresa.">
        <Button onClick={() => void guardar()} disabled={guardando}>
          {guardando ? "Guardando…" : "Guardar cambios"}
        </Button>
      </Heading>
      {configError ? (
        <div className="panel settings-content">
          <Empty title="No se pudo cargar la configuración" description={(configError as ApiError).message} icon={Building2} />
        </div>
      ) : (
        <section className="panel">
          <div className="tabs-row">
            {["Empresa", "Moneda", "Impresión", "Preferencias"].map((t) => (
              <Button key={t} variant="ghost" className={tab === t ? "active" : ""} onClick={() => setTab(t)}>
                {t}
              </Button>
            ))}
          </div>
          <div className="settings-content">
            <h3>{tab === "Empresa" ? "Información de la empresa" : tab}</h3>
            {tab === "Empresa" ? (
              <div className="detail-grid">
                <Field label="Nombre de la empresa" id="empresa-nombre" value={form.nombre} onChange={(v) => setForm({ ...form, nombre: v })} />
                <Field label="RIF" id="empresa-rif" value={form.rif} placeholder="J-00000000-0" onChange={(v) => setForm({ ...form, rif: v })} />
                <Field label="Teléfono" id="empresa-telefono" value={form.telefono} placeholder="Teléfono de la empresa" onChange={(v) => setForm({ ...form, telefono: v })} />
                <Field label="Correo electrónico" id="empresa-email" type="email" value={form.email} placeholder="Correo de la empresa" onChange={(v) => setForm({ ...form, email: v })} />
                <div className="col-span-full">
                  <Field label="Dirección" id="empresa-direccion" value={form.direccion} placeholder="Dirección fiscal" onChange={(v) => setForm({ ...form, direccion: v })} />
                </div>
              </div>
            ) : tab === "Moneda" ? (
              <>
                <div className="detail-grid">
                  <Field label="Moneda base" id="moneda-base" value={config?.moneda?.monedaBase ?? "USD"} disabled />
                  <div className="form-field">
                    <label htmlFor="moneda-exhibicion">Moneda de exhibición</label>
                    <select
                      id="moneda-exhibicion"
                      className="select-control"
                      value={form.monedaExhibicion}
                      onChange={(e) => setForm({ ...form, monedaExhibicion: e.target.value })}
                    >
                      <option value="USD">USD</option>
                      <option value="VES">VES</option>
                    </select>
                  </div>
                </div>
                <div className="mt-6">
                  <Button variant="outline" asChild>
                    <Link to="/tasa">
                      <ArrowLeftRight />
                      Consultar tasa de cambio
                    </Link>
                  </Button>
                </div>
              </>
            ) : tab === "Impresión" ? (
              <div className="detail-values">
                <div><span>Impresora fiscal</span><strong>{fiscal?.['conectado'] ? "Conectada" : "Sin conectar"}</strong></div>
                <div><span>Puerto</span><strong>{fiscal?.['puerto'] ?? "—"}</strong></div>
                <div><span>Marca</span><strong>{fiscal?.['marca'] ?? "—"}</strong></div>
              </div>
            ) : (
              <div className="flex justify-between items-center text-sm">
                <label htmlFor="preferencia-alertas">Alertas de inventario en pantalla</label>
                <Switch id="preferencia-alertas" defaultChecked />
              </div>
            )}
          </div>
        </section>
      )}
      {error ? (
        <div className="notice" role="alert"><Info size={15} className="shrink-0" /><span>{error}</span></div>
      ) : null}
    </>
  );
}
export function RatePage() {
  const { user } = useAuth();
  const [tasaManual, setTasaManual] = useState("");
  const [modo, setModo] = useState("AUTO");
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const queryClient = useQueryClient();

  const { data: tasa, isLoading, error: tasaError } = useQuery({
    queryKey: ["tasa"],
    queryFn: () => API.getTasa(),
  });
  const { data: bcv } = useQuery({
    queryKey: ["tasa", "bcv"],
    queryFn: () => API.getTasaBcv(),
  });

  useEffect(() => {
    if (!tasa) return;
    setTasaManual(tasa.tasa === null ? "" : String(tasa.tasa));
    setModo(tasa.modo);
  }, [tasa]);

  const actualizarBcv = async () => {
    setGuardando(true);
    setError(null);
    try {
      await API.actualizarTasaBcv();
      await queryClient.invalidateQueries({ queryKey: ["tasa"] });
    } catch (err) {
      setError((err as ApiError).message || "No se pudo actualizar la tasa desde el BCV.");
    } finally {
      setGuardando(false);
    }
  };

  const guardar = async () => {
    const valor = Number(tasaManual);
    if (!tasaManual.trim() || !Number.isFinite(valor) || valor <= 0) {
      setError("Ingresa una tasa mayor a 0.");
      return;
    }
    setGuardando(true);
    setError(null);
    try {
      if (tasaManual.trim() !== String(tasa?.tasa ?? "")) {
        await API.guardarTasa({ tasaDolar: valor });
      }
      if (modo !== tasa?.modo) {
        await API.guardarTasa({ modo: modo as 'AUTO' | 'MANUAL' });
      }
      await queryClient.invalidateQueries({ queryKey: ["tasa"] });
      await queryClient.invalidateQueries({ queryKey: ["empresa"] });
    } catch (err) {
      setError((err as ApiError).message || "No se pudo guardar la tasa.");
    } finally {
      setGuardando(false);
    }
  };

  const soloLectura = user?.rol !== "EMPRESA";

  return (
    <>
      <Heading title="Tasa de cambio" description="Cada empresa trabaja con su propia tasa, sin afectar a las demás.">
        <Button onClick={() => void actualizarBcv()} disabled={guardando || soloLectura}>
          <ArrowLeftRight />
          Actualizar desde BCV
        </Button>
      </Heading>
      {tasaError ? (
        <div className="panel settings-content">
          <Empty title="No se pudo consultar la tasa" description={(tasaError as ApiError).message} icon={ArrowLeftRight} />
        </div>
      ) : (
        <section className="panel settings-content">
          <h3>Tasa vigente de la empresa</h3>
          <div className="detail-values">
            <div><span>USD → VES</span><strong>{isLoading ? "Consultando…" : tasa?.tasa === null ? "Sin tasa" : String(tasa?.tasa ?? "—")}</strong></div>
            <div><span>Origen</span><strong>{tasa?.fuente ?? "—"}</strong></div>
            <div>
              <span>Última actualización</span>
              <strong>{tasa?.actualizadaEn ? new Date(tasa.actualizadaEn).toLocaleString("es-VE") : "—"}</strong>
            </div>
            <div><span>Modo</span><strong>{tasa?.modo ?? "—"}</strong></div>
            <div><span>BCV del día</span><strong>{bcv?.tasa ? String(bcv.tasa) : "No disponible"}</strong></div>
          </div>
          <div className="detail-grid mt-7">
            <Field
              label="Tasa manual (Bs por USD)"
              id="tasa-manual"
              type="number"
              value={tasaManual}
              placeholder="Ingresa la tasa de tu empresa"
              disabled={soloLectura}
              onChange={setTasaManual}
            />
            <div className="form-field">
              <label htmlFor="tasa-modo">Modo de actualización</label>
              <select
                id="tasa-modo"
                className="select-control"
                value={modo}
                disabled={soloLectura}
                onChange={(e) => setModo(e.target.value)}
              >
                <option value="AUTO">AUTO</option>
                <option value="MANUAL">MANUAL</option>
              </select>
            </div>
          </div>
          {soloLectura ? (
            <div className="notice mt-5">
              <Info size={16} className="shrink-0" />
              <span>Solo la cuenta EMPRESA puede modificar la tasa.</span>
            </div>
          ) : null}
          {error ? (
            <div className="notice mt-4" role="alert"><Info size={15} className="shrink-0" /><span>{error}</span></div>
          ) : null}
          <div className="form-actions">
            <Button onClick={() => void guardar()} disabled={guardando || soloLectura}>
              {guardando ? "Guardando…" : "Guardar tasa"}
            </Button>
          </div>
        </section>
      )}
    </>
  );
}
export function CashPage() {
  const [tab, setTab] = useState("Mi caja");
  const [abrirOpen, setAbrirOpen] = useState(false);
  const [cerrarOpen, setCerrarOpen] = useState(false);
  const [montoInicialUSD, setMontoInicialUSD] = useState("0");
  const [montoInicialVES, setMontoInicialVES] = useState("0");
  const [montoFinal, setMontoFinal] = useState("");
  const [observaciones, setObservaciones] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const queryClient = useQueryClient();

  const { data: status, isLoading, error: statusError } = useQuery({
    queryKey: ["caja", "status"],
    queryFn: () => API.getCajaStatus(),
  });
  const { data: historial } = useQuery({
    queryKey: ["caja", "historial"],
    queryFn: () => API.getCajaHistorial({ page: "1", limit: "10" }),
  });
  const { data: preview } = useQuery({
    queryKey: ["caja", "preview"],
    queryFn: () => API.getCajaPreview(),
    enabled: tab === "Movimientos" && status?.status === "OPEN",
  });

  const abierta = status?.status === "OPEN";
  const cierres = historial?.data ?? [];

  const refrescar = async () => {
    await queryClient.invalidateQueries({ queryKey: ["caja"] });
    await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    await queryClient.invalidateQueries({ queryKey: ["facturas"] });
  };

  const abrir = async () => {
    setSending(true);
    setError(null);
    try {
      await API.abrirCaja({
        montoInicialUSD,
        montoInicialVES,
        ...(observaciones.trim() ? { observaciones: observaciones.trim() } : {}),
      });
      await refrescar();
      setAbrirOpen(false);
      setObservaciones("");
    } catch (err) {
      setError((err as ApiError).message || "No se pudo abrir la caja.");
    } finally {
      setSending(false);
    }
  };

  const cerrar = async () => {
    setSending(true);
    setError(null);
    try {
      await API.cerrarCaja({
        ...(montoFinal.trim() ? { montoFinal: montoFinal.trim() } : {}),
        ...(observaciones.trim() ? { observaciones: observaciones.trim() } : {}),
      });
      await refrescar();
      setCerrarOpen(false);
      setMontoFinal("");
      setObservaciones("");
    } catch (err) {
      setError((err as ApiError).message || "No se pudo cerrar la caja.");
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <Heading title="Caja" description="Controla tu turno, tus movimientos y el cierre de caja.">
        <Button
          onClick={() => { setError(null); setAbrirOpen(true); }}
          disabled={abierta}
        >
          <Plus />
          Abrir caja
        </Button>
      </Heading>
      {statusError ? (
        <div className="panel settings-content">
          <Empty title="No se pudo consultar la caja" description={(statusError as ApiError).message} icon={Landmark} />
        </div>
      ) : (
        <>
          <div className="stats-grid">
            <Stat
              label="Estado de caja"
              value={isLoading ? "Consultando…" : abierta ? "Abierta" : "Cerrada"}
              icon={Landmark}
              tone={abierta ? "neutral" : "warning"}
              foot={abierta ? "Turno en curso" : "Sin turno abierto"}
            />
            <Stat
              label="Efectivo USD"
              value={usd(String(status?.ingresosEfectivo ?? "0"))}
              icon={Wallet}
              foot="Normalizado en USD"
            />
            <Stat
              label="Efectivo VES"
              value={`Bs ${status?.ingresosEfectivoVES ?? "0.00"}`}
              icon={Wallet}
              tone="info"
              foot="Monto original en bolívares"
            />
            <Stat
              label="Banco"
              value={usd(String(status?.ingresosBanco ?? "0"))}
              icon={Landmark}
              tone="warning"
              foot="Pagos bancarios del turno"
            />
          </div>
          <section className="panel">
            <div className="tabs-row">
              {["Mi caja", "Movimientos", "Cierres"].map((t) => (
                <Button key={t} variant="ghost" className={tab === t ? "active" : ""} onClick={() => setTab(t)}>
                  {t}
                </Button>
              ))}
            </div>
            {tab === "Mi caja" ? (
              isLoading ? (
                <div className="panel-header"><p className="text-muted-foreground">Consultando tu turno…</p></div>
              ) : !abierta ? (
                <Empty
                  title="No hay un turno abierto"
                  description="Abre la caja para poder facturar y registrar cobros."
                  icon={Landmark}
                >
                  <Button onClick={() => { setError(null); setAbrirOpen(true); }}>
                    Abrir caja
                    <ArrowRight />
                  </Button>
                </Empty>
              ) : (
                <div className="settings-content">
                  <div className="detail-values">
                    <div>
                      <span>Estado</span>
                      <span className="badge neutral"><span className="badge-dot" />Abierta</span>
                    </div>
                    <div>
                      <span>Fecha de apertura</span>
                      <strong>{status?.fechaApertura ? new Date(status.fechaApertura).toLocaleString("es-VE") : "—"}</strong>
                    </div>
                    <div><span>Monto inicial USD</span><strong>{usd(String(status?.montoInicialUSD ?? status?.montoInicial ?? "0"))}</strong></div>
                    <div><span>Monto inicial VES</span><strong>Bs {status?.montoInicialVES ?? "0.00"}</strong></div>
                    <div><span>Efectivo USD</span><strong>{usd(String(status?.ingresosEfectivo ?? "0"))}</strong></div>
                    <div><span>Efectivo VES</span><strong>Bs {status?.ingresosEfectivoVES ?? "0.00"}</strong></div>
                    <div><span>Banco USD</span><strong>{usd(String(status?.ingresosBanco ?? "0"))}</strong></div>
                    <div><span>Banco VES</span><strong>Bs {status?.ingresosBancoVES ?? "0.00"}</strong></div>
                  </div>
                  <div className="form-actions">
                    <Button variant="destructive" onClick={() => { setError(null); setCerrarOpen(true); }}>
                      Cerrar caja
                    </Button>
                  </div>
                </div>
              )
            ) : null}
            {tab === "Movimientos" ? (
              !abierta ? (
                <Empty title="Sin turno abierto" description="Abre la caja para consultar el desglose de cobros." icon={Wallet} />
              ) : (
                <div className="settings-content">
                  <div className="detail-values">
                    <div><span>Efectivo</span><strong>{usd(String(preview?.['desglose']?.['efectivo'] ?? "0"))}</strong></div>
                    <div><span>Pago móvil</span><strong>{usd(String(preview?.['desglose']?.['pagoMovil'] ?? "0"))}</strong></div>
                    <div><span>Punto de venta</span><strong>{usd(String(preview?.['desglose']?.['punto'] ?? "0"))}</strong></div>
                    <div><span>Transferencias</span><strong>{usd(String(preview?.['desglose']?.['transferencia'] ?? "0"))}</strong></div>
                    <div><span>Total de transacciones</span><strong>{String(preview?.['totalTransacciones'] ?? 0)}</strong></div>
                    <div><span>Total ingresos</span><strong>{usd(String(preview?.['totalIngresosUSD'] ?? "0"))}</strong></div>
                  </div>
                </div>
              )
            ) : null}
            {tab === "Cierres" ? (
              cierres.length ? (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr><th>Apertura</th><th>Cierre</th><th>Monto inicial</th><th>Monto final</th><th>Estado</th></tr>
                    </thead>
                    <tbody>
                      {cierres.map((c) => (
                        <tr key={c.id}>
                          <td>{c.fechaApertura ? new Date(c.fechaApertura).toLocaleString("es-VE") : "—"}</td>
                          <td>{c.fechaCierre ? new Date(c.fechaCierre).toLocaleString("es-VE") : "—"}</td>
                          <td>{usd(String(c.montoInicial ?? "0"))}</td>
                          <td>{usd(String(c.montoFinal ?? "0"))}</td>
                          <td>
                            <span className={`badge ${c.estado === "OPEN" ? "warning" : "neutral"}`}>
                              <span className="badge-dot" />
                              {c.estado === "OPEN" ? "Abierta" : "Cerrada"}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <Empty title="Sin cierres registrados" description="Los cierres de turno aparecerán aquí." icon={Landmark} />
              )
            ) : null}
          </section>
        </>
      )}
      {error ? (
        <div className="notice" role="alert">
          <Info size={15} className="shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      <Dialog open={abrirOpen} onOpenChange={setAbrirOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Abrir caja</DialogTitle>
            <DialogDescription>Registra el fondo inicial del turno en ambas monedas.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="form-field">
              <label htmlFor="caja-inicial-usd">Monto inicial USD</label>
              <Input id="caja-inicial-usd" type="number" min="0" step="0.01" value={montoInicialUSD} onChange={(e) => setMontoInicialUSD(e.target.value)} />
            </div>
            <div className="form-field">
              <label htmlFor="caja-inicial-ves">Monto inicial Bs</label>
              <Input id="caja-inicial-ves" type="number" min="0" step="0.01" value={montoInicialVES} onChange={(e) => setMontoInicialVES(e.target.value)} />
            </div>
            <div className="form-field">
              <label htmlFor="caja-abrir-obs">Observaciones (opcional)</label>
              <Input id="caja-abrir-obs" value={observaciones} onChange={(e) => setObservaciones(e.target.value)} />
            </div>
          </div>
          <div className="form-actions">
            <Button variant="outline" onClick={() => setAbrirOpen(false)}>Cancelar</Button>
            <Button onClick={() => void abrir()} disabled={sending}>{sending ? "Abriendo…" : "Abrir caja"}</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={cerrarOpen} onOpenChange={setCerrarOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cerrar caja</DialogTitle>
            <DialogDescription>Si no indicas un monto final, se calcula con el fondo inicial y los cobros en efectivo.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="form-field">
              <label htmlFor="caja-final">Monto final (opcional)</label>
              <Input id="caja-final" type="number" min="0" step="0.01" value={montoFinal} onChange={(e) => setMontoFinal(e.target.value)} />
            </div>
            <div className="form-field">
              <label htmlFor="caja-cerrar-obs">Observaciones (opcional)</label>
              <Input id="caja-cerrar-obs" value={observaciones} onChange={(e) => setObservaciones(e.target.value)} />
            </div>
          </div>
          <div className="form-actions">
            <Button variant="outline" onClick={() => setCerrarOpen(false)}>Cancelar</Button>
            <Button variant="destructive" onClick={() => void cerrar()} disabled={sending}>{sending ? "Cerrando…" : "Cerrar caja"}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
export function UsersPage() {
  const [tab, setTab] = useState("Todos");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editando, setEditando] = useState<Usuario>();
  const [form, setForm] = useState({ username: "", password: "", nombre: "", rol: "CAJA", activo: true });
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const queryClient = useQueryClient();

  const params: Record<string, string> = { page: String(page), limit: "25" };
  if (query.trim()) params['q'] = query.trim();
  if (tab !== "Todos") params['rol'] = tab;

  const { data: usuariosData, isLoading, error: listError } = useQuery({
    queryKey: ["usuarios", params],
    queryFn: () => API.getUsuarios(params),
  });
  const usuarios = usuariosData?.data ?? [];
  const total = Number(usuariosData?.total ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / Number(usuariosData?.limit ?? 25)));

  const abrirCrear = () => {
    setEditando(undefined);
    setForm({ username: "", password: "", nombre: "", rol: "CAJA", activo: true });
    setError(null);
    setFormOpen(true);
  };

  const abrirEditar = (u: Usuario) => {
    setEditando(u);
    setForm({ username: u.username, password: "", nombre: u.nombre, rol: u.rol, activo: u.activo });
    setError(null);
    setFormOpen(true);
  };

  const guardar = async () => {
    if (!editando && (!form.username.trim() || form.password.length < 4 || !form.nombre.trim())) {
      setError("Usuario, nombre y contraseña (mínimo 4 caracteres) son obligatorios.");
      return;
    }
    setSending(true);
    setError(null);
    try {
      if (editando) {
        await API.editarUsuario(editando.id, {
          nombre: form.nombre,
          rol: form.rol,
          activo: form.activo,
          ...(form.password ? { password: form.password } : {}),
        });
      } else {
        await API.crearUsuario({
          username: form.username.trim(),
          password: form.password,
          nombre: form.nombre.trim(),
          rol: form.rol,
        });
      }
      await queryClient.invalidateQueries({ queryKey: ["usuarios"] });
      setFormOpen(false);
    } catch (err) {
      setError((err as ApiError).message || "No se pudo guardar el usuario.");
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <Heading title="Usuarios y roles" description="Organiza el acceso de cajeros, inventario y visores de tu empresa.">
        <Button onClick={abrirCrear}>
          <Plus />
          Nuevo usuario
        </Button>
      </Heading>
      {listError ? (
        <div className="panel settings-content">
          <Empty title="No se pudieron cargar los usuarios" description={(listError as ApiError).message} icon={Users} />
        </div>
      ) : (
        <section className="panel">
          <div className="tabs-row">
            {["Todos", "CAJA", "INVENTARIO", "VISOR"].map((t) => (
              <Button
                key={t}
                variant="ghost"
                className={tab === t ? "active" : ""}
                onClick={() => { setTab(t); setPage(1); }}
              >
                {t}
              </Button>
            ))}
          </div>
          <div className="toolbar">
            <div className="search-field">
              <Search />
              <Input aria-label="Buscar usuario" placeholder="Buscar por nombre o usuario…" value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} />
            </div>
            <span className="text-xs text-muted-foreground">{total} usuarios</span>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr><th>Usuario</th><th>Nombre</th><th>Rol</th><th>Facturas</th><th>Estado</th><th /></tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr><td colSpan={6} className="text-muted-foreground">Cargando usuarios…</td></tr>
                ) : (
                  usuarios.map((u) => (
                    <tr key={u.id}>
                      <td><strong>{u.username}</strong></td>
                      <td>{u.nombre}</td>
                      <td>{u.rol}</td>
                      <td>{Number(u['_count']?.['facturas'] ?? 0)}</td>
                      <td><span className={`badge ${u.activo ? "neutral" : "warning"}`}><span className="badge-dot" />{u.activo ? "Activo" : "Inactivo"}</span></td>
                      <td>
                        <Button variant="ghost" size="sm" onClick={() => abrirEditar(u)}>Editar</Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {!isLoading && usuarios.length === 0 && (
            <Empty title="Sin subusuarios" description="Crea cuentas para cajeros, inventario o visores." icon={Users} />
          )}
          <div className="table-footer">
            <span>{total} usuarios</span>
            <div>
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Anterior</Button>
              <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Siguiente</Button>
            </div>
          </div>
        </section>
      )}

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editando ? "Editar usuario" : "Nuevo usuario"}</DialogTitle>
            <DialogDescription>Los permisos efectivos los aplica el servidor según el rol.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="form-field"><label htmlFor="usr-nombre">Nombre</label><Input id="usr-nombre" value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} /></div>
            <div className="form-field"><label htmlFor="usr-username">Usuario</label><Input id="usr-username" value={form.username} disabled={!!editando} onChange={(e) => setForm({ ...form, username: e.target.value })} /></div>
            <div className="form-field"><label htmlFor="usr-password">Contraseña {editando ? "(dejar vacío para no cambiar)" : "(mínimo 4 caracteres)"}</label><Input id="usr-password" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
            <div className="form-field">
              <label htmlFor="usr-rol">Rol</label>
              <select id="usr-rol" className="select-control" value={form.rol} onChange={(e) => setForm({ ...form, rol: e.target.value })}>
                {["CAJA", "INVENTARIO", "VISOR"].map((r) => <option key={r}>{r}</option>)}
              </select>
            </div>
            {editando ? (
              <div className="flex justify-between items-center text-sm">
                <label htmlFor="usr-activo">Cuenta activa</label>
                <Switch id="usr-activo" checked={form.activo} onCheckedChange={(v) => setForm({ ...form, activo: v })} />
              </div>
            ) : null}
          </div>
          {error ? <div className="notice mt-4" role="alert"><Info size={15} className="shrink-0" /><span>{error}</span></div> : null}
          <div className="form-actions">
            <Button variant="outline" onClick={() => setFormOpen(false)}>Cancelar</Button>
            <Button onClick={() => void guardar()} disabled={sending}>{sending ? "Guardando…" : "Guardar usuario"}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
const moduleConfig = {
  cotizaciones: {
    title: "Cotizaciones",
    description: "Prepara propuestas y consulta su seguimiento.",
    empty: "Sin cotizaciones disponibles",
    detail: "Consulta las cotizaciones de tu empresa con una sesión válida.",
    action: "Nueva cotización",
    icon: FileText,
    tabs: ["Todas", "Pendientes", "Convertidas"],
  },
  fiscal: {
    title: "Fiscal",
    description: "Facturas fiscales y configuración de impresión.",
    empty: "Información fiscal no disponible",
    detail: "Los datos fiscales y la impresora se consultan desde el servidor.",
    action: "Configurar fiscal",
    icon: ReceiptText,
    tabs: ["Configuración", "Documentos"],
  },
  respaldos: {
    title: "Respaldos",
    description: "Exporta y recupera la información de tu empresa.",
    empty: "Respaldos sin consultar",
    detail: "Crear o restaurar un respaldo necesita permisos verificados de tu empresa.",
    action: "Crear respaldo",
    icon: DatabaseBackup,
    tabs: ["Historial", "Restaurar"],
  },
  bitacora: {
    title: "Bitácora",
    description: "Consulta la trazabilidad de las operaciones.",
    empty: "Sin eventos disponibles",
    detail: "La auditoría real se conserva en el servidor y no se genera en esta vista.",
    action: "Consultar eventos",
    icon: ScrollText,
    tabs: ["Todas", "Ventas", "Administración"],
  },
  admin: {
    title: "Empresas",
    description: "Administración global de empresas y suscripciones.",
    empty: "Empresas sin consultar",
    detail: "Esta pantalla requiere acceso SUPER_ADMIN verificado por el servidor.",
    action: "Consultar empresas",
    icon: Building2,
    tabs: ["Todas", "Activas", "Suspendidas"],
  },
  activaciones: {
    title: "Activaciones",
    description: "Revisa las solicitudes de activación y pagos reportados.",
    empty: "Sin solicitudes disponibles",
    detail: "Las aprobaciones y rechazos requieren una sesión de administrador.",
    action: "Consultar solicitudes",
    icon: ShieldCheck,
    tabs: ["Pendientes", "Aprobadas", "Rechazadas"],
  },
  "pagos-anulados": {
    title: "Pagos anulados",
    description: "Consulta motivos, descripciones e historial de anulaciones.",
    empty: "Pagos anulados sin consultar",
    detail: "Los pagos anulados se conservan para auditoría. No se eliminan físicamente.",
    action: "Consultar pagos",
    icon: ReceiptText,
    tabs: ["Todos", "Fraude", "Error de monto"],
  },
  "pagos-saas": {
    title: "Suscripción",
    description: "Consulta la vigencia de tu empresa y reporta tus pagos.",
    empty: "Suscripción sin consultar",
    detail: "La fecha de vencimiento y los métodos de pago provienen del servidor.",
    action: "Reportar pago",
    icon: CreditCard,
    tabs: ["Mi suscripción", "Historial de pagos"],
  },
} as const;
export function ModulePage({ module }: { module: keyof typeof moduleConfig }) {
  // Paneles con contrato propio del backend: se despachan antes del genérico.
  if (module === "admin") return <AdminPanel />;
  if (module === "activaciones") return <ActivacionesPanel />;
  if (module === "respaldos") return <RespaldosPanel />;
  if (module === "pagos-saas") return <SuscripcionPanel />;
  if (module === "fiscal") return <FiscalPanel />;
  const config = moduleConfig[module];
  const [tab, setTab] = useState<string>(config.tabs[0] ?? "Todas");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [cursor, setCursor] = useState<string | undefined>(undefined);
  const [notice, setNotice] = useState(false);
  const [crearOpen, setCrearOpen] = useState(false);
  const [cotForm, setCotForm] = useState({ clienteId: "", productoId: "", cantidad: "1", validezDias: "15" });
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const queryClient = useQueryClient();

  const esCot = module === "cotizaciones";
  const esPagos = module === "pagos-anulados";
  const esBitacora = module === "bitacora";
  const tieneLista = esCot || esPagos || esBitacora;

  const params: Record<string, string> = {};
  if (query.trim()) params['q'] = query.trim();
  if (esCot) {
    params['page'] = String(page);
    params['limit'] = "25";
    const estado = tab === "Pendientes" ? "PENDING" : tab === "Convertidas" ? "ACCEPTED" : undefined;
    if (estado) params['estado'] = estado;
  }
  if (esPagos) {
    params['page'] = String(page);
    params['limit'] = "25";
    const motivo = tab === "Fraude" ? "FRAUDE" : tab === "Error de monto" ? "ERROR_MONTO" : undefined;
    if (motivo) params['motivo'] = motivo;
  }
  if (esBitacora) {
    params['limite'] = "50";
    if (cursor) params['cursor'] = cursor;
  }

  const { data: cotizaciones, isLoading: cargandoCot, error: errorCot, refetch: refetchCot } = useQuery({
    queryKey: ["cotizaciones", params],
    queryFn: () => API.getCotizaciones(params),
    enabled: esCot,
  });
  const { data: pagos, isLoading: cargandoPagos, error: errorPagos, refetch: refetchPagos } = useQuery({
    queryKey: ["pagos", "anulados", params],
    queryFn: () => API.getPagosAnulados(params),
    enabled: esPagos,
  });
  const { data: bitacora, isLoading: cargandoBitacora, error: errorBitacora, refetch: refetchBitacora } = useQuery({
    queryKey: ["bitacora", params],
    queryFn: () => API.getBitacora(params),
    enabled: esBitacora,
  });
  const { data: clientes } = useQuery({
    queryKey: ["clientes", "selector"],
    queryFn: () => API.getClientes({ limit: "50" }),
    enabled: esCot && crearOpen,
  });
  const { data: productos } = useQuery({
    queryKey: ["productos", "selector"],
    queryFn: () => API.getProductos({ limit: "50" }),
    enabled: esCot && crearOpen,
  });

  const cargando = (esCot && cargandoCot) || (esPagos && cargandoPagos) || (esBitacora && cargandoBitacora);
  const errorLista = esCot ? errorCot : esPagos ? errorPagos : esBitacora ? errorBitacora : null;

  const recargar = () => {
    if (esCot) void refetchCot();
    if (esPagos) void refetchPagos();
    if (esBitacora) void refetchBitacora();
  };

  const crearCotizacion = async () => {
    if (!cotForm.clienteId || !cotForm.productoId || Number(cotForm.cantidad) <= 0) {
      setError("Selecciona cliente, producto y una cantidad mayor a 0.");
      return;
    }
    setSending(true);
    setError(null);
    try {
      await API.crearCotizacion({
        clienteId: cotForm.clienteId,
        items: [{ productoId: cotForm.productoId, cantidad: Number(cotForm.cantidad) }],
        validezDias: Number(cotForm.validezDias),
        moneda: "USD",
      });
      await queryClient.invalidateQueries({ queryKey: ["cotizaciones"] });
      setCrearOpen(false);
      setCotForm({ clienteId: "", productoId: "", cantidad: "1", validezDias: "15" });
    } catch (err) {
      setError((err as ApiError).message || "No se pudo crear la cotización.");
    } finally {
      setSending(false);
    }
  };

  const convertir = async (id: string) => {
    setSending(true);
    setError(null);
    try {
      await API.convertirCotizacion(id, { metodoPago: "EFECTIVO_USD" });
      await queryClient.invalidateQueries({ queryKey: ["cotizaciones"] });
      await queryClient.invalidateQueries({ queryKey: ["facturas"] });
    } catch (err) {
      setError((err as ApiError).message || "No se pudo convertir la cotización.");
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <Heading title={config.title} description={config.description}>
        {tieneLista ? (
          <Button onClick={() => (esCot ? (setError(null), setCrearOpen(true)) : recargar())}>
            {esCot ? <Plus /> : <ArrowRight />}
            {config.action}
          </Button>
        ) : (
          <Button onClick={() => setNotice(true)}>
            <ArrowRight />
            {config.action}
          </Button>
        )}
      </Heading>
      <section className="panel">
        <div className="tabs-row">
          {config.tabs.map((t) => (
            <Button
              key={t}
              variant="ghost"
              className={tab === t ? "active" : ""}
              onClick={() => { setTab(t); setPage(1); setCursor(undefined); }}
            >
              {t}
            </Button>
          ))}
        </div>
        {tieneLista ? (
          <>
            <div className="toolbar">
              <div className="search-field">
                <Search />
                <Input
                  aria-label={`Buscar en ${config.title}`}
                  placeholder={`Buscar ${config.title.toLowerCase()}…`}
                  value={query}
                  onChange={(e) => { setQuery(e.target.value); setPage(1); setCursor(undefined); }}
                />
              </div>
              {esBitacora && <span className="text-xs text-muted-foreground">{bitacora?.['datos']?.length ?? 0} eventos</span>}
            </div>
            {errorLista ? (
              <div className="settings-content">
                <Empty title="No se pudo consultar el servidor" description={(errorLista as ApiError).message} icon={config.icon} />
              </div>
            ) : cargando ? (
              <div className="panel-header"><p className="text-muted-foreground">Consultando…</p></div>
            ) : esCot ? (
              (cotizaciones?.data ?? []).length ? (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead><tr><th>Cotización</th><th>Cliente</th><th>Total</th><th>Estado</th><th>Vigencia</th><th /></tr></thead>
                    <tbody>
                      {(cotizaciones?.data ?? []).map((c) => (
                        <tr key={c.id}>
                          <td>#{String(c.numero)}</td>
                          <td>{c.cliente?.razonSocial ?? "—"}</td>
                          <td><strong>{usd(String(c.total ?? "0"))}</strong></td>
                          <td>{c.estado}</td>
                          <td>{new Date(c.fechaValidez).toLocaleDateString("es-VE")}</td>
                          <td>
                            {c.estado !== "ACCEPTED" && c.estado !== "CONVERTED" ? (
                              <Button variant="ghost" size="sm" onClick={() => void convertir(c.id)} disabled={sending}>Convertir</Button>
                            ) : null}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <Empty title="Sin cotizaciones" description="Crea una cotización para comenzar." icon={config.icon} />
              )
            ) : esPagos ? (
              (pagos?.data ?? []).length ? (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead><tr><th>Factura</th><th>Cliente</th><th>Monto</th><th>Motivo</th><th>Descripción</th><th>Fecha</th></tr></thead>
                    <tbody>
                      {(pagos?.data ?? []).map((p: PagoRow) => (
                        <tr key={p.id}>
                          <td>#{String(p.factura?.['numeroFactura'] ?? "—")}</td>
                          <td>{p.factura?.cliente?.razonSocial ?? "—"}</td>
                          <td>{usd(String(p.monto ?? "0"))} {p.monedaPago}</td>
                          <td>{p.motivoAnulacion ?? "—"}</td>
                          <td>{p.descripcionAnulacion ?? "—"}</td>
                          <td>{p.fechaAnulacion ? new Date(p.fechaAnulacion).toLocaleDateString("es-VE") : "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <Empty title="Sin pagos anulados" description="Las anulaciones se conservan aquí para auditoría." icon={config.icon} />
              )
            ) : (
              (bitacora?.['datos'] ?? []).length ? (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead><tr><th>Fecha</th><th>Categoría</th><th>Acción</th><th>Usuario</th><th>Descripción</th></tr></thead>
                    <tbody>
                      {(bitacora?.['datos'] ?? []).map((b: BitacoraEntry) => (
                        <tr key={b.id}>
                          <td>{b.fecha || b.createdAt ? new Date(String(b.fecha || b.createdAt)).toLocaleString("es-VE") : "—"}</td>
                          <td>{b.categoria}</td>
                          <td>{b.accion}</td>
                          <td>{b.usuario?.nombre ?? b.usuario?.username ?? "—"}</td>
                          <td>{b.descripcion ?? "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <Empty title="Sin eventos" description="No hay registros de auditoría para los filtros actuales." icon={config.icon} />
              )
            )}
            {tieneLista && !esBitacora ? (
              <div className="table-footer">
                <span>{esCot ? cotizaciones?.total ?? 0 : pagos?.total ?? 0} registros</span>
                <div>
                  <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Anterior</Button>
                  <Button variant="outline" size="sm" onClick={() => setPage(page + 1)}>Siguiente</Button>
                </div>
              </div>
            ) : null}
            {esBitacora && bitacora?.['siguienteCursor'] ? (
              <div className="table-footer">
                <Button variant="outline" size="sm" onClick={() => setCursor(bitacora['siguienteCursor'] ?? undefined)}>Cargar más</Button>
              </div>
            ) : null}
          </>
        ) : (
          <Empty title={config.empty} description={config.detail} icon={config.icon}>
            <span className="badge neutral">{tab}</span>
          </Empty>
        )}
      </section>
      {error ? (
        <div className="notice" role="alert"><Info size={15} className="shrink-0" /><span>{error}</span></div>
      ) : null}
      <UnavailableDialog open={notice} onOpenChange={setNotice} />

      <Dialog open={crearOpen} onOpenChange={setCrearOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nueva cotización</DialogTitle>
            <DialogDescription>El precio se toma del producto seleccionado en el servidor.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="form-field">
              <label htmlFor="cot-cliente">Cliente</label>
              <select id="cot-cliente" className="select-control" value={cotForm.clienteId} onChange={(e) => setCotForm({ ...cotForm, clienteId: e.target.value })}>
                <option value="">Selecciona un cliente</option>
                {(clientes?.data ?? []).map((c: Cliente) => <option key={c.id} value={c.id}>{c.razonSocial}</option>)}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="cot-producto">Producto</label>
              <select id="cot-producto" className="select-control" value={cotForm.productoId} onChange={(e) => setCotForm({ ...cotForm, productoId: e.target.value })}>
                <option value="">Selecciona un producto</option>
                {(productos?.data ?? []).map((p: Producto) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
              </select>
            </div>
            <div className="form-field"><label htmlFor="cot-cantidad">Cantidad</label><Input id="cot-cantidad" type="number" min="1" step="1" value={cotForm.cantidad} onChange={(e) => setCotForm({ ...cotForm, cantidad: e.target.value })} /></div>
            <div className="form-field"><label htmlFor="cot-dias">Días de vigencia</label><Input id="cot-dias" type="number" min="1" max="365" value={cotForm.validezDias} onChange={(e) => setCotForm({ ...cotForm, validezDias: e.target.value })} /></div>
          </div>
          {error ? <div className="notice mt-4" role="alert"><Info size={15} className="shrink-0" /><span>{error}</span></div> : null}
          <div className="form-actions">
            <Button variant="outline" onClick={() => setCrearOpen(false)}>Cancelar</Button>
            <Button onClick={() => void crearCotizacion()} disabled={sending}>{sending ? "Guardando…" : "Crear cotización"}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
function AdminPanel() {
  const [tab, setTab] = useState("Todas");
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const { data: empresas, isLoading, error: listError } = useQuery({
    queryKey: ["activaciones", "empresas"],
    queryFn: () => API.getActivacionesEmpresas(),
  });
  const { data: salud } = useQuery({
    queryKey: ["activaciones", "salud"],
    queryFn: () => API.getActivacionesSalud(),
  });

  const filas = (empresas ?? []).filter((u) => {
    const texto = `${u['nombre'] ?? ""} ${u['username'] ?? ""}`.toLowerCase();
    return (
      texto.includes(query.toLowerCase()) &&
      (tab === "Todas" ||
        (tab === "Activas" ? u['activo'] === true : tab === "Suspendidas" ? u['activo'] === false : true))
    );
  });

  const [empresaActivar, setEmpresaActivar] = useState<{ id: string; nombre: string } | null>(null);
  const [planType, setPlanType] = useState<"monthly" | "lifetime">("monthly");
  const [meses, setMeses] = useState(1);
  const [dias, setDias] = useState(0);

  const cambiarEstado = async (id: string, activo: boolean) => {
    setSending(id);
    setError(null);
    try {
      await API.setEmpresaEstado(id, { activo });
      await queryClient.invalidateQueries({ queryKey: ["activaciones"] });
    } catch (err) {
      setError((err as ApiError).message || "No se pudo cambiar el estado de la empresa.");
    } finally {
      setSending(null);
    }
  };

  const enviarActivacion = async () => {
    if (!empresaActivar?.id) return;
    setSending(empresaActivar.id);
    setError(null);
    try {
      await API.activarEmpresaManual(
        empresaActivar.id,
        planType,
        meses,
        planType === "monthly" ? dias : undefined
      );
      await queryClient.invalidateQueries({ queryKey: ["activaciones"] });
      setEmpresaActivar(null);
      setPlanType("monthly");
      setMeses(1);
      setDias(0);
    } catch (err) {
      setError((err as ApiError).message || "No se pudo activar la empresa.");
    } finally {
      setSending(null);
    }
  };

  const seleccionarEmpresa = (u: Record<string, any>) => {
    setEmpresaActivar({
      id: String(u['id']),
      nombre: String(u['nombre'] ?? u['empresaRef']?.['nombre'] ?? "—"),
    });
  };

  const activarDesdeFila = (u: Record<string, any>) => {
    seleccionarEmpresa(u);
    void cambiarEstado(String(u['id']), u['activo'] === false);
  };

  return (
    <>
      <Heading title="Empresas" description="Administración global de empresas y suscripciones.">
        <span className="badge warning">{salud?.length ?? 0} alertas de salud</span>
      </Heading>
      <section className="panel">
        <div className="tabs-row">
          {["Todas", "Activas", "Suspendidas"].map((t) => (
            <Button key={t} variant="ghost" className={tab === t ? "active" : ""} onClick={() => setTab(t)}>{t}</Button>
          ))}
        </div>
        <div className="toolbar">
          <div className="search-field">
            <Search />
            <Input aria-label="Buscar empresa" placeholder="Buscar por empresa o usuario…" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <span className="text-xs text-muted-foreground">{filas.length} empresas</span>
        </div>
        {listError ? (
          <Empty title="No se pudieron cargar las empresas" description={(listError as ApiError).message} icon={Building2} />
        ) : isLoading ? (
          <div className="panel-header"><p className="text-muted-foreground">Consultando empresas…</p></div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Empresa</th><th>Usuario</th><th>Estado</th><th>Suscripción</th><th>Archivada</th><th /></tr></thead>
              <tbody>
                {filas.map((u) => (
                  <tr key={String(u['id'])}>
                    <td><strong>{String(u['empresaRef']?.['nombre'] ?? u['nombre'] ?? "—")}</strong></td>
                    <td>{String(u['username'] ?? "—")}</td>
                    <td><span className={`badge ${u['activo'] ? "neutral" : "warning"}`}><span className="badge-dot" />{u['activo'] ? "Activa" : "Suspendida"}</span></td>
                    <td>{String(u['subscriptionStatus'] ?? "—")}</td>
                    <td>{u['archivada'] ? "Sí" : "No"}</td>
                    <td>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={sending === u['id'] || u['archivada'] === true}
                        onClick={() => activarDesdeFila(u)}
                      >
                        {u['activo'] ? "Suspender" : "Activar"}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {salud && salud.length > 0 ? (
        <section className="panel">
          <div className="panel-header"><h2>Inconsistencias detectadas</h2></div>
          <div className="settings-content">
            {salud.map((s, i) => (
              <p key={i} className="text-xs text-muted-foreground">
                {String(s['tipo'] ?? "")} · {String(s['empresa'] ?? "")} — {String(s['detalle'] ?? "")}
              </p>
            ))}
          </div>
        </section>
      ) : null}
      {/* Sección: Activar Empresa Manual */}
      {(empresas?.length ?? 0) > 0 ? (
        <section className="panel">
          <div className="panel-header">
            <h2>Activar Empresa Manual</h2>
          </div>
          <div className="settings-content">
            {empresaActivar ? (
              <div className="grid gap-4">
                <div className="form-field">
                  <label>Empresa</label>
                  <strong>{empresaActivar?.nombre ?? "—"}</strong>
                </div>
                <div className="form-field">
                  <label>Plan</label>
                  <select
                    value={planType}
                    onChange={(e) => setPlanType(e.target.value as "monthly" | "lifetime")}
                  >
                    <option value="monthly">Mensual</option>
                    <option value="lifetime">Lifetime</option>
                  </select>
                </div>
                {planType === "monthly" ? (
                  <>
                    <div className="form-field">
                      <label>Meses (1-12)</label>
                      <Input type="number" min="1" max="12" value={meses} onChange={(e) => setMeses(Number(e.target.value))} />
                    </div>
                    <div className="form-field">
                      <label>Días adicionales (0-31)</label>
                      <Input type="number" min="0" max="31" value={dias} onChange={(e) => setDias(Number(e.target.value))} />
                    </div>
                  </>
                ) : null}
                <div className="form-actions">
                  <Button variant="outline" onClick={() => setEmpresaActivar(null)}>Cancelar</Button>
                  <Button onClick={() => void enviarActivacion()} disabled={!!sending}>
                    {sending ? "Procesando…" : "Activar Empresa"}
                  </Button>
                </div>
              </div>
            ) : (
              <p className="text-muted-foreground">Seleccione una empresa de la tabla para activarla manualmente.</p>
            )}
          </div>
        </section>
      ) : null}
    </>
  );
}


function ActivacionesPanel() {
  const [tab, setTab] = useState("Pendientes");
  const [seleccionada, setSeleccionada] = useState<any>(null);
  const [accion, setAccion] = useState<"aprobar" | "rechazar">("aprobar");
  const [plan, setPlan] = useState("monthly");
  const [meses, setMeses] = useState("1");
  const [notas, setNotas] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const queryClient = useQueryClient();

  const estadoTab = tab === "Pendientes" ? "PENDIENTE" : tab === "Aprobadas" ? "APROBADA" : "RECHAZADA";
  const { data: activaciones, isLoading, error: listError } = useQuery({
    queryKey: ["activaciones", estadoTab],
    queryFn: () => API.getActivaciones({ estado: estadoTab }),
  });

  const filas = activaciones ?? [];

  const abrir = (s: any, tipo: "aprobar" | "rechazar") => {
    setSeleccionada(s);
    setAccion(tipo);
    setPlan(String(s['plan'] ?? "monthly"));
    setMeses("1");
    setNotas("");
    setError(null);
  };

  const enviar = async () => {
    if (!seleccionada) return;
    setSending(true);
    setError(null);
    try {
      const id = String(seleccionada['id']);
      if (accion === "aprobar") {
        await API.aprobarActivacion(id, {
          plan_type: plan,
          ...(plan === "monthly" ? { meses: Number(meses) } : {}),
          ...(notas.trim() ? { notas: notas.trim() } : {}),
        });
      } else {
        await API.rechazarActivacion(id, { notas: notas.trim() });
      }
      await queryClient.invalidateQueries({ queryKey: ["activaciones"] });
      setSeleccionada(null);
    } catch (err) {
      setError((err as ApiError).message || "No se pudo procesar la solicitud.");
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <Heading title="Activaciones" description="Revisa las solicitudes de activación y pagos reportados." />
      <section className="panel">
        <div className="tabs-row">
          {["Pendientes", "Aprobadas", "Rechazadas"].map((t) => (
            <Button key={t} variant="ghost" className={tab === t ? "active" : ""} onClick={() => setTab(t)}>{t}</Button>
          ))}
        </div>
        {listError ? (
          <Empty title="No se pudieron cargar las solicitudes" description={(listError as ApiError).message} icon={ShieldCheck} />
        ) : isLoading ? (
          <div className="panel-header"><p className="text-muted-foreground">Consultando solicitudes…</p></div>
        ) : filas.length ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Usuario</th><th>Plan</th><th>Método</th><th>Referencia</th><th>Notas</th><th /></tr></thead>
              <tbody>
                {filas.map((s) => (
                  <tr key={String(s['id'])}>
                    <td>{String(s['usuario']?.['username'] ?? s['usuarioId'] ?? "—")}</td>
                    <td>{String(s['plan'] ?? "—")}</td>
                    <td>{String(s['metodoPago'] ?? "—")}</td>
                    <td>{String(s['referencia'] ?? "—")}</td>
                    <td>{String(s['notas'] ?? "—")}</td>
                    <td>
                      {estadoTab === "PENDIENTE" ? (
                        <div className="flex gap-1">
                          <Button variant="ghost" size="sm" onClick={() => abrir(s, "aprobar")}>Aprobar</Button>
                          <Button variant="ghost" size="sm" onClick={() => abrir(s, "rechazar")}>Rechazar</Button>
                        </div>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title="Sin solicitudes" description="No hay solicitudes en este estado." icon={ShieldCheck} />
        )}
      </section>
      {error ? <div className="notice" role="alert"><Info size={15} className="shrink-0" /><span>{error}</span></div> : null}

      <Dialog open={!!seleccionada} onOpenChange={(v) => { if (!v) setSeleccionada(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{accion === "aprobar" ? "Aprobar activación" : "Rechazar solicitud"}</DialogTitle>
            <DialogDescription>
              Usuario: {String(seleccionada?.['usuario']?.['username'] ?? "—")} · Referencia: {String(seleccionada?.['referencia'] ?? "—")}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            {accion === "aprobar" ? (
              <>
                <div className="form-field">
                  <label htmlFor="activ-plan">Plan</label>
                  <select id="activ-plan" className="select-control" value={plan} onChange={(e) => setPlan(e.target.value)}>
                    <option value="monthly">Mensual</option>
                    <option value="lifetime">Lifetime</option>
                  </select>
                </div>
                {plan === "monthly" ? (
                  <div className="form-field"><label htmlFor="activ-meses">Meses (1–12)</label><Input id="activ-meses" type="number" min="1" max="12" value={meses} onChange={(e) => setMeses(e.target.value)} /></div>
                ) : null}
              </>
            ) : null}
            <div className="form-field">
              <label htmlFor="activ-notas">Notas {accion === "rechazar" ? "(obligatorias)" : "(opcional)"}</label>
              <Input id="activ-notas" value={notas} onChange={(e) => setNotas(e.target.value)} />
            </div>
          </div>
          {error ? <div className="notice mt-4" role="alert"><Info size={15} className="shrink-0" /><span>{error}</span></div> : null}
          <div className="form-actions">
            <Button variant="outline" onClick={() => setSeleccionada(null)}>Cancelar</Button>
            <Button onClick={() => void enviar()} disabled={sending || (accion === "rechazar" && !notas.trim())}>
              {sending ? "Procesando…" : accion === "aprobar" ? "Aprobar" : "Rechazar"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

function RespaldosPanel() {
  const [error, setError] = useState<string | null>(null);
  const [descargando, setDescargando] = useState(false);

  const descargar = async () => {
    setDescargando(true);
    setError(null);
    try {
      const blob = await API.downloadBackup();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `respaldo-gestorpos-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError((err as ApiError).message || "No se pudo generar el respaldo.");
    } finally {
      setDescargando(false);
    }
  };

  return (
    <>
      <Heading title="Respaldos" description="Exporta la información de tu empresa desde el servidor.">
        <Button onClick={() => void descargar()} disabled={descargando}>
          <Download />
          {descargando ? "Generando…" : "Crear respaldo"}
        </Button>
      </Heading>
      <section className="panel settings-content">
        <h3>Respaldo de datos</h3>
        <p className="text-xs text-muted-foreground">
          El archivo JSON incluye la configuración, clientes, productos, facturas, ítems, pagos y correlativos de tu empresa.
          Guárdalo en un lugar seguro.
        </p>
        {error ? <div className="notice mt-4" role="alert"><Info size={15} className="shrink-0" /><span>{error}</span></div> : null}
      </section>
    </>
  );
}

function SuscripcionPanel() {
  const { user, empresa } = useAuth();
  const [open, setOpen] = useState(false);
  const [metodoPago, setMetodoPago] = useState("PAGO_MOVIL");
  const [referencia, setReferencia] = useState("");
  const [montoHecho, setMontoHecho] = useState("");
  const [plan, setPlan] = useState("monthly");
  const [whatsapp, setWhatsapp] = useState("+584127723148");
  const [nombreEmpresa, setNombreEmpresa] = useState("");
  const [telefonoEmisor, setTelefonoEmisor] = useState("");
  const [dataUrlComprobante, setDataUrlComprobante] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const METODOS_SAAS: Array<{ value: string; label: string }> = [
    { value: "PAGO_MOVIL", label: "Pago móvil" },
    { value: "TRANSFERENCIA", label: "Transferencia bancaria" },
    { value: "BIOPAGO", label: "BioPago" },
    { value: "BINANCE", label: "Binance Pay" },
    { value: "CASHEA", label: "Cashea" },
    { value: "TARJETA_DEBITO", label: "Tarjeta de débito" },
    { value: "TARJETA_CREDITO", label: "Tarjeta de crédito" },
    { value: "EFECTIVO_VES", label: "Efectivo Bs." },
    { value: "EFECTIVO_USD", label: "Efectivo USD" },
    { value: "FINANCIAMIENTO", label: "Financiamiento" },
  ];

  const status = String(user?.subscriptionStatus ?? "").toLowerCase();
  const suscripcionVencida =
    status === "canceled" ||
    status === "expired_trial" ||
    status === "unpaid" ||
    status === "past_due" ||
    (status === "trialing" && !!user?.trialEndsAt && new Date(user.trialEndsAt).getTime() < Date.now());

  const abrirReporte = () => {
    setError(null);
    setMensaje(null);
    setReferencia("");
    setMontoHecho("");
    setTelefonoEmisor("");
    setWhatsapp("+584127723148");
    setNombreEmpresa(empresa?.nombre ?? "");
    setMetodoPago("PAGO_MOVIL");
    setPlan("monthly");
    setOpen(true);
  };

  const enviar = async () => {
    if (!referencia.trim()) {
      setError("La referencia de pago es obligatoria.");
      return;
    }
    if (!metodoPago) {
      setError("El método de pago es obligatorio.");
      return;
    }
    setSending(true);
    setError(null);
    try {
      const datos: any = {
        metodoPago,
        referencia: referencia.trim(),
        montoHecho: montoHecho ? Number(montoHecho) : undefined,
        plan,
      };
      if (telefonoEmisor?.trim()) datos.telefonoEmisor = telefonoEmisor.trim();
      if (whatsapp?.trim()) datos.whatsapp = whatsapp.trim();
      if (nombreEmpresa?.trim()) datos.nombreEmpresa = nombreEmpresa.trim();
      if (dataUrlComprobante) datos.dataUrlComprobante = dataUrlComprobante;
      const res = await API.reportarPago(datos);
      setMensaje(String(res['message'] ?? "Solicitud enviada. Un administrador la revisará."));
      setOpen(false);
      setReferencia("");
      setMontoHecho("");
      setTelefonoEmisor("");
      setWhatsapp("+584127723148");
      setNombreEmpresa("");
      setDataUrlComprobante("");
      setMetodoPago("PAGO_MOVIL");
      setPlan("monthly");
    } catch (err) {
      setError((err as ApiError).message || "No se pudo reportar el pago.");
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <Heading title="Suscripción" description="Consulta la vigencia de tu empresa y reporta tus pagos.">
        <Button onClick={abrirReporte}>
          <CreditCard />
          Reportar pago
        </Button>
      </Heading>
      <section className="panel settings-content">
        {suscripcionVencida ? (
          <div className="notice mt-4" role="alert">
            <Info size={16} className="shrink-0" />
            <span>Tu suscripción venció. Debe cancelar para poder utilizar los módulos.</span>
          </div>
        ) : null}
        <div className="detail-values">
          <div><span>Empresa</span><strong>{empresa?.nombre ?? "—"}</strong></div>
          <div><span>Estado</span><strong>{user?.subscriptionStatus ?? "—"}</strong></div>
          <div><span>Plan</span><strong>{user?.planType ?? "—"}</strong></div>
          <div>
            <span>Prueba hasta</span>
            <strong>{user?.trialEndsAt ? new Date(user.trialEndsAt).toLocaleDateString("es-VE") : "—"}</strong>
          </div>
          <div>
            <span>Vigencia pagada hasta</span>
            <strong>{user?.currentPeriodEnd ? new Date(user.currentPeriodEnd).toLocaleDateString("es-VE") : "—"}</strong>
          </div>
        </div>
        {mensaje ? <div className="notice mt-5"><Check size={16} className="shrink-0" /><span>{mensaje}</span></div> : null}
      </section>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reportar pago</DialogTitle>
            <DialogDescription>El pago se registra como solicitud pendiente de revisión por un administrador.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="form-field">
              <label htmlFor="pago-metodo">Método de pago</label>
              <select id="pago-metodo" className="select-control" value={metodoPago} onChange={(e) => setMetodoPago(e.target.value)}>
                {METODOS_SAAS.map((m) => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </select>
            </div>
            <div className="form-field"><label htmlFor="pago-ref">Referencia</label><Input id="pago-ref" value={referencia} onChange={(e) => setReferencia(e.target.value)} /></div>
            <div className="form-field">
              <label htmlFor="pago-monto">Monto hecho</label>
              <Input id="pago-monto" type="number" min="0" step="any" value={montoHecho} onChange={(e) => setMontoHecho(e.target.value)} placeholder="0.00" />
            </div>
            <div className="form-field">
              <label htmlFor="pago-plan">Tipo de Plan</label>
              <select id="pago-plan" className="select-control" value={plan} onChange={(e) => setPlan(e.target.value)}>
                <option value="monthly">Mensual</option>
                <option value="lifetime">Lifetime</option>
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="pago-whatsapp">Teléfono receptor (sistema)</label>
              <Input id="pago-whatsapp" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="+584127723148" />
            </div>
            <div className="form-field">
              <label htmlFor="pago-telefono-emisor">Teléfono emisor</label>
              <Input id="pago-telefono-emisor" value={telefonoEmisor} onChange={(e) => setTelefonoEmisor(e.target.value)} placeholder="+584127723148" />
            </div>
            <div className="form-field">
              <label htmlFor="pago-nombre-empresa">Nombre de empresa</label>
              <Input id="pago-nombre-empresa" value={nombreEmpresa} onChange={(e) => setNombreEmpresa(e.target.value)} placeholder="Nombre de la empresa" />
            </div>
            <div className="form-field">
              <label htmlFor="pago-comprobante">Comprobante de pago (imagen)</label>
              <Input
                id="pago-comprobante"
                type="text"
                value={dataUrlComprobante || ""}
                onChange={(e) => setDataUrlComprobante(e.target.value || "")}
                placeholder="data:image/png;base64,...."
                className="file-input"
              />
              <p className="text-xs text-muted-foreground mt-1">Formato: data:image/...;base64. Máx. 5 MB (PNG, JPG, WEBP).</p>
            </div>
          </div>
          {error ? <div className="notice mt-4" role="alert"><Info size={15} className="shrink-0" /><span>{error}</span></div> : null}
          <div className="form-actions">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={() => void enviar()} disabled={sending}>{sending ? "Enviando…" : "Enviar solicitud"}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

function FiscalPanel() {
  const { data: fiscal } = useQuery({
    queryKey: ["fiscal", "status"],
    queryFn: () => API.getFiscalStatus(),
  });
  return (
    <>
      <Heading title="Fiscal" description="Estado de la impresora fiscal y documentación." />
      <section className="panel settings-content">
        <div className="detail-values">
          <div><span>Impresora fiscal</span><strong>{fiscal?.['conectado'] ? "Conectada" : "Sin conectar"}</strong></div>
          <div><span>Puerto</span><strong>{fiscal?.['puerto'] ?? "—"}</strong></div>
          <div><span>Marca</span><strong>{fiscal?.['marca'] ?? "—"}</strong></div>
        </div>
        <div className="mt-6">
          <Button variant="outline" asChild>
            <Link to="/config">
              <ArrowRight />
              Configuración de la empresa
            </Link>
          </Button>
        </div>
      </section>
    </>
  );
}
export function HelpPage() {
  return (
    <>
      <Heading title="Centro de ayuda" description="Información sobre tu espacio de trabajo." />
      <div className="report-grid">
        {[
          {
            title: "Ventas y cobros",
            text: "Consulta facturas y cuentas por cobrar.",
            path: "/ventas",
            icon: Wallet,
          },
          {
            title: "Productos y existencias",
            text: "Consulta el catálogo y las alertas.",
            path: "/inventario",
            icon: Package,
          },
          {
            title: "Configuración de empresa",
            text: "Consulta la información y la tasa.",
            path: "/config",
            icon: Building2,
          },
        ].map((i) => (
          <article key={i.title} className="report-card">
            <i.icon />
            <h3>{i.title}</h3>
            <p>{i.text}</p>
            <Button variant="outline" asChild>
              {i.path === "/ventas" ? (
                <Link to="/ventas">
                  Ver ventas
                  <ArrowRight />
                </Link>
              ) : i.path === "/inventario" ? (
                <Link to="/inventario">
                  Ver inventario
                  <ArrowRight />
                </Link>
              ) : (
                <Link to="/config">
                  Ver configuración
                  <ArrowRight />
                </Link>
              )}
            </Button>
          </article>
        ))}
      </div>
      <section className="panel mt-6">
        <Empty
          title="Documentación del proyecto"
          description="Este frontend sigue el kit de GestorPOS. El servidor es la fuente de verdad para tasas, permisos y transacciones."
          icon={BookOpen}
        />
      </section>
    </>
  );
}
export function DownloadPage() {
  const { data: manifest, isLoading, error } = useQuery({
    queryKey: ["apk", "version"],
    queryFn: () => API.getVersionManifest(),
    retry: false,
  });
  const sizeMb = Number(manifest?.['size'] ?? 0) / (1024 * 1024);
  const url = String(manifest?.['url'] ?? "");

  return (
    <>
      <Heading title="GestorPOS para Android" description="Tu espacio de trabajo, también en el teléfono.">
        {url ? (
          <Button asChild>
            <a href={url} rel="noopener noreferrer" target="_blank">
              <Download />
              Descargar APK
            </a>
          </Button>
        ) : null}
      </Heading>
      <section className="panel settings-content">
        {isLoading ? (
          <p className="text-muted-foreground">Consultando la versión disponible…</p>
        ) : error || !manifest ? (
          <Empty
            title="Sin versión publicada"
            description="No se encontró el manifiesto de version.json en este sitio."
            icon={Smartphone}
          />
        ) : (
          <>
            <h3>Versión {String(manifest['versionName'] ?? "—")}</h3>
            <div className="detail-values mt-5">
              <div><span>Versión (código)</span><strong>{String(manifest['versionCode'] ?? "—")}</strong></div>
              <div><span>Tamaño</span><strong>{sizeMb > 0 ? `${sizeMb.toFixed(1)} MB` : "—"}</strong></div>
              <div>
                <span>Publicada</span>
                <strong>{manifest['publishedAt'] ? new Date(String(manifest['publishedAt'])).toLocaleDateString("es-VE") : "—"}</strong>
              </div>
              <div>
                <span>Actualización obligatoria desde</span>
                <strong>{String(manifest['minVersionCode'] ?? "—")}</strong>
              </div>
            </div>
            {Array.isArray(manifest['notes']) && manifest['notes'].length > 0 ? (
              <div className="mt-5">
                <h3>Novedades</h3>
                <ul className="text-xs text-muted-foreground mt-2">
                  {(manifest['notes'] as string[]).map((n, i) => <li key={i}>• {n}</li>)}
                </ul>
              </div>
            ) : null}
            {!url ? (
              <div className="notice mt-5"><Info size={16} className="shrink-0" /><span>El manifiesto no incluye una URL de descarga válida.</span></div>
            ) : null}
          </>
        )}
      </section>
    </>
  );
}
export function AuthPage({
  register = false,
  expired = false,
}: {
  register?: boolean;
  expired?: boolean;
}) {
  const [notice, setNotice] = useState(false);
  const [show, setShow] = useState(false);
  const { token, user, loginUser } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [registerNombre, setRegisterNombre] = useState("");
  const [registerNombrePersona, setRegisterNombrePersona] = useState("");
  const [formError, setFormError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  // Redirección automática si ya hay sesión activa: Super Admin opera desde
  // /admin, el resto entra a la página de inicio ("/inicio").
  useEffect(() => {
    if (token) {
      navigate({ to: user?.rol === "SUPER_ADMIN" ? "/admin" : "/inicio", replace: true });
    }
  }, [token, user, navigate]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError("");
    if (register) {
      const nextFieldErrors: Record<string, string> = {};
      if (!registerNombre.trim()) nextFieldErrors["nombre"] = "El nombre de la empresa es requerido.";
      if (!username.trim()) nextFieldErrors["username"] = "El usuario o correo es requerido.";
      if (password.length < 8) nextFieldErrors["password"] = "La contraseña debe tener al menos 8 caracteres.";
      setFieldErrors(nextFieldErrors);
      if (Object.keys(nextFieldErrors).length > 0) return;
      setLoading(true);
      try {
        await API.registrarCliente({
          username: username.trim(),
          password,
          nombre: registerNombre.trim(),
        });
        // El alta devuelve un token pero no refresh token ni empresa: se entra
        // con login para obtener la sesión completa (JWT + refresh + empresa).
        const res = await API.login({ username: username.trim(), password });
        loginUser(res.usuario, res.token, res.empresa, res.refreshToken);
        navigate({ to: "/inicio" });
      } catch (err) {
        setFormError((err as ApiError).message || "No se pudo crear la cuenta.");
      } finally {
        setLoading(false);
      }
      return;
    }
    const nextFieldErrors: Record<string, string> = {};
    if (!username.trim()) nextFieldErrors["username"] = "El usuario o correo es requerido.";
    if (!password) nextFieldErrors["password"] = "La contraseña es requerida.";
    setFieldErrors(nextFieldErrors);
    if (Object.keys(nextFieldErrors).length > 0) return;

    setLoading(true);
    try {
      const res = await API.login({ username: username.trim(), password });
      loginUser(res.usuario, res.token, res.empresa, res.refreshToken);
      navigate({ to: res.usuario.rol === "SUPER_ADMIN" ? "/admin" : "/inicio" });
    } catch (err) {
      const apiErr = err as ApiError;
      if (apiErr.code === "PAYMENT_REQUIRED" || apiErr.status === 403) {
        navigate({
          to: '/pagos-saas',
        });
        return;
      }
      setFormError(apiErr.message || "Usuario o contraseña incorrectos. Verifica tus credenciales.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-content">
        <img src="/branding/logo2.png" alt="WindyTech POS" className="auth-brand-logo" />
        <Brand />
        <h1>
          {expired ? "Suscripción pendiente" : register ? "Crea tu cuenta" : "Bienvenido de nuevo"}
        </h1>
        <p>
          {expired
            ? "Consulta el estado de tu empresa para continuar."
            : register
              ? "Empieza a organizar tu negocio con GestorPOS."
              : "Accede al espacio de trabajo de tu empresa."}
        </p>
        {expired ? (
          <>
            <div className="notice mt-6">
              <Info size={16} className="shrink-0" />
              <span>
                Estado de la suscripción: {user?.subscriptionStatus ?? "sin sesión"}
                {user?.currentPeriodEnd
                  ? ` · Vigente hasta ${new Date(user.currentPeriodEnd).toLocaleDateString("es-VE")}`
                  : ""}
              </span>
            </div>
            <Button className="w-full mt-6" asChild>
              <Link to="/pagos-saas">Consultar suscripción</Link>
            </Button>
          </>
        ) : (
          <form onSubmit={handleSubmit}>
            {register && (
              <>
                <Field
                  label="Nombre de la empresa"
                  id="registro-empresa"
                  value={registerNombre}
                  onChange={setRegisterNombre}
                  placeholder="Nombre de tu empresa"
                />
                <Field
                  label="Nombre completo"
                  id="registro-nombre"
                  value={registerNombrePersona}
                  onChange={setRegisterNombrePersona}
                  placeholder="Tu nombre"
                />
              </>
            )}
            <Field
              label={register ? "Usuario para iniciar sesión" : "Usuario"}
              id="auth-username"
              type="text"
              value={username}
              onChange={setUsername}
              placeholder={register ? "Elige un nombre de usuario" : "Tu usuario (ej. bodegon1)"}
              autoComplete="username"
            />
            <div className="relative">
              <Field
                label="Contraseña"
                id="auth-password"
                type={show ? "text" : "password"}
                value={password}
                onChange={setPassword}
                placeholder="Tu contraseña"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute right-1 bottom-0"
                aria-label={show ? "Ocultar contraseña" : "Mostrar contraseña"}
                onClick={() => setShow(!show)}
              >
                <Eye />
              </Button>
            </div>
            {register && (
              <label className="flex gap-2 text-xs text-muted-foreground items-start">
                <input type="checkbox" required />
                Acepto los términos y la política de privacidad.
              </label>
            )}
            {formError && (
              <div className="notice" role="alert">
                <Info className="shrink-0" size={15} />
                <span>{formError}</span>
              </div>
            )}
            <Button type="submit" disabled={loading}>
              <LockKeyhole />
              {register ? "Crear cuenta" : "Iniciar sesión"}
            </Button>
            <div className="notice">
              <Info className="shrink-0" size={15} />
              {register
                ? "Tu cuenta se crea en el servidor con 7 días de prueba."
                : "Inicia sesión para conectar tu sesión con el backend de GestorPOS."}
            </div>
          </form>
        )}
        <div className="auth-note">
          {register ? (
            <Link to="/login" className="text-primary">
              Ya tengo una cuenta
            </Link>
          ) : (
            <Link to="/registro" className="text-primary">
              Crear una cuenta
            </Link>
          )}
        </div>
        <Button variant="outline" className="w-full" asChild>
          <Link to="/">
            Ver demostración
            <ArrowRight />
          </Link>
        </Button>
        <UnavailableDialog
          open={notice}
          onOpenChange={setNotice}
          title="Acceso pendiente de conexión"
        />
      </div>
    </div>
  );
}
export function PublicContent({ title }: { title: string }) {
  return (
    <>
      <Heading title={title} description="GestorPOS" />
      <section className="panel">
        <Empty
          title="Contenido pendiente"
          description="No se ha proporcionado el contenido publicado de esta sección."
          icon={FileText}
        />
      </section>
    </>
  );
}


