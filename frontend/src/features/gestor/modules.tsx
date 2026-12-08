import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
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
  Play,
  Trash2,
  AlertTriangle,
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
import { Heading, Empty, ConnectionNotice, UnavailableDialog, Stat, Status } from "./ui";
import { BLOG_ARTICLES, getBlogArticle } from "./blog-content";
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
  type ValidacionRespaldo,
  type PaqueteMigracion,
} from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { updateEmpresa } from "@/lib/auth-store";
import {
  descargarTexto,
  fechaLegible,
  formatearTamano,
  leerTexto,
  nombreRespaldo,
  parsearRespaldo,
  type RespaldoJSON,
} from "@/lib/respaldo";
import {
  borrarRespaldoLocal,
  guardarRespaldoLocal,
  listarRespaldosLocales,
  type EntradaRespaldo,
} from "@/lib/local/respaldos";
import { setMonedaActual, usd, usdSiempre } from "./money";
import { useMonedaExhibicion, useTasaExhibida } from "./useMoneda";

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

  const guardar = async (monedaExhibicion?: string) => {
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
        monedaExhibicion: monedaExhibicion ?? form.monedaExhibicion,
      });
      // El cambio de moneda afecta montos en toda la app: invalida el caché de
      // react-query para que dashboard, caja, reportes, POS y CxC recalculen con
      // la nueva exhibición (el backend invalida sus propios cachés de tasa y
      // ventas al persistir).
      await queryClient.invalidateQueries();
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
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <label htmlFor="moneda-exhibicion-switch">Moneda de exhibición</label>
                        <p className="text-sm text-muted-foreground">
                          {form.monedaExhibicion === "VES" ? "BS · Bolívares" : "USD · Dólar"} — la moneda
                          principal con la que se exhiben y facturan los montos. Al activar el switch todo el
                          sistema pasa a moneda BS; al desactivarlo vuelve a USD.
                        </p>
                      </div>
                      <Switch
                        id="moneda-exhibicion-switch"
                        checked={form.monedaExhibicion === "VES"}
                        onCheckedChange={(checked) => {
                          const monedaExhibicion = checked ? "VES" : "USD";
                          setForm((f) => ({ ...f, monedaExhibicion }));
                          // Al pasar el switch: moneda exhibida BS (VES) o USD. Se
                          // propaga a todo el formateo de la app y a la sesión.
                          setMonedaActual(monedaExhibicion);
                          updateEmpresa({ monedaExhibicion });
                          void guardar(monedaExhibicion);
                        }}
                      />
                    </div>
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
  const [feedback, setFeedback] = useState<string | null>(null);
  const [fechaHistorico, setFechaHistorico] = useState("");
  const queryClient = useQueryClient();

  const { data: tasa, isLoading, error: tasaError } = useQuery({
    queryKey: ["tasa"],
    queryFn: () => API.getTasa(),
  });
  const { data: bcv } = useQuery({
    queryKey: ["tasa", "bcv"],
    queryFn: () => API.getTasaBcv(),
  });
  const { data: tasaHistorico, isLoading: cargandoHistorico, error: errorHistorico } = useQuery({
    queryKey: ["tasa", "historico", fechaHistorico],
    queryFn: () => API.getTasaHistorico(fechaHistorico),
    enabled: Boolean(fechaHistorico),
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

  const consultarHistorico = async () => {
    if (!fechaHistorico) {
      setError("Selecciona una fecha (YYYY-MM-DD) para consultar la tasa histórica.");
      return;
    }
    setGuardando(true);
    setError(null);
    try {
      const res = await API.getTasaHistorico(fechaHistorico);
      setFeedback(`Tasa del BCV para ${res.fecha}: ${res.tasa} VES/USD`);
    } catch (err) {
      setFeedback((err as ApiError).message || "No se pudo consultar la tasa histórica.");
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
      <section className="panel settings-content">
          <h3>Tasa histórica del BCV</h3>
          <div className="detail-grid mt-7">
            <Field
              label="Fecha (YYYY-MM-DD)"
              id="tasa-historico-fecha"
              type="date"
              value={fechaHistorico}
              onChange={setFechaHistorico}
            />
          </div>
          <div className="form-actions">
            <Button onClick={() => void consultarHistorico()} disabled={guardando || soloLectura}>
              {guardando ? "Consultando…" : "Consultar tasa"}
            </Button>
          </div>
          {errorHistorico ? (
            <div className="notice mt-4" role="alert">
              <Info size={15} className="shrink-0" />
              <span>{(errorHistorico as ApiError).message}</span>
            </div>
          ) : null}
          {feedback ? (
            <div className="notice mt-4" role="status">
              <Info size={15} className="shrink-0" />
              <span>{feedback}</span>
            </div>
          ) : null}
          {tasaHistorico ? (
            <div className="detail-values mt-7">
              <div><span>Fecha consultada</span><strong>{tasaHistorico.fecha}</strong></div>
              <div><span>Tasa BCV</span><strong>{String(tasaHistorico.tasa)} VES/USD</strong></div>
            </div>
          ) : null}
        </section>
    </>
  );
}
export function CashPage() {
  const monedaExhibicion = useMonedaExhibicion();
  const tasaExhibida = useTasaExhibida();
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
  const abierta = (status?.status ?? status?.estado) === "OPEN";

  const { data: preview } = useQuery({
    queryKey: ["caja", "preview"],
    queryFn: () => API.getCajaPreview(),
    enabled: tab === "Movimientos" && abierta,
  });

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
        montoInicialUSD: montoInicialUSD.trim() || "0",
        montoInicialVES: montoInicialVES.trim() || "0",
        ...(observaciones.trim() ? { observaciones: observaciones.trim() } : {}),
      });
      await refrescar();
      setAbrirOpen(false);
      setObservaciones("");
    } catch (err) {
      const apiErr = err as ApiError;
      if (apiErr.code === "CAJA_YA_ABIERTA") {
        await refrescar();
        setAbrirOpen(false);
      }
      setError(apiErr.message || "No se pudo abrir la caja.");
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
                    <div><span>Monto inicial USD</span><strong>{usdSiempre(String(status?.montoInicialUSD ?? status?.montoInicial ?? "0"))}</strong></div>
                    <div><span>Monto inicial VES</span><strong>Bs {status?.montoInicialVES ?? "0.00"}</strong></div>
                    <div><span>Efectivo USD</span><strong>{usdSiempre(String(status?.ingresosEfectivo ?? "0"))}</strong></div>
                    <div><span>Efectivo VES</span><strong>Bs {status?.ingresosEfectivoVES ?? "0.00"}</strong></div>
                    <div><span>Banco USD</span><strong>{usdSiempre(String(status?.ingresosBanco ?? "0"))}</strong></div>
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
          {error ? (
            <div className="notice" role="alert">
              <Info size={15} className="shrink-0" />
              <span>{error}</span>
            </div>
          ) : null}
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
          {error ? (
            <div className="notice" role="alert">
              <Info size={15} className="shrink-0" />
              <span>{error}</span>
            </div>
          ) : null}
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
  const [desactivarOpen, setDesactivarOpen] = useState(false);
  const [usuarioTarget, setUsuarioTarget] = useState<Usuario>();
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

  const desactivar = async (u: Usuario) => {
    setSending(true);
    setError(null);
    try {
      await API.eliminarUsuario(u.id);
      await queryClient.invalidateQueries({ queryKey: ["usuarios"] });
      setDesactivarOpen(false);
      setUsuarioTarget(undefined);
    } catch (err) {
      setError((err as ApiError).message || "No se pudo desactivar el usuario.");
    } finally {
      setSending(false);
    }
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
                      <td>
                        <Button variant="ghost" size="sm" onClick={() => { setUsuarioTarget(u); setDesactivarOpen(true); }}>
                          Desactivar
                        </Button>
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

      <Dialog open={desactivarOpen} onOpenChange={setDesactivarOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Desactivar usuario</DialogTitle>
            <DialogDescription>El usuario perderá el acceso a la empresa. El registro se conserva.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <p className="text-sm text-muted-foreground">¿Estás seguro de desactivar a <strong>{usuarioTarget?.username}</strong>?</p>
          </div>
          <div className="form-actions">
            <Button variant="outline" onClick={() => setDesactivarOpen(false)}>Cancelar</Button>
            <Button variant="destructive" onClick={() => usuarioTarget && void desactivar(usuarioTarget)} disabled={sending}>{sending ? "Desactivando…" : "Desactivar"}</Button>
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
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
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

  const fechaDesdeISO = desde ? new Date(`${desde}T00:00:00-04:00`).toISOString() : undefined;
  const fechaHastaISO = hasta ? new Date(`${hasta}T23:59:59-04:00`).toISOString() : undefined;
  const fechaDeEvento = (b: BitacoraEntry) => b.creadoEn ?? b.fecha ?? b.createdAt ?? null;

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
    if (tab === "Ventas") params['categoria'] = 'VENTAS';
    if (tab === "Administración") params['categoria'] = 'ADMIN';
    if (fechaDesdeISO) params['desde'] = fechaDesdeISO;
    if (fechaHastaISO) params['hasta'] = fechaHastaISO;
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
  const { data: integridad, error: errorIntegridad, refetch: refetchIntegridad } = useQuery({
    queryKey: ["bitacora", "integridad"],
    queryFn: () => API.getIntegridadBitacora(),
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
    if (esBitacora) void refetchIntegridad();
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
    <div className={esCot ? "modulo-cotizaciones" : esBitacora ? "modulo-bitacora" : undefined}>
      <Heading title={config.title} description={config.description}>
        {tieneLista ? (
          <Button type="button" onClick={() => (esCot ? (setError(null), setCrearOpen(true)) : recargar())}>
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
        <div className="tabs-row" role="tablist" aria-label={`Filtros de ${config.title}`}>
          {config.tabs.map((t) => (
            <Button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              variant="ghost"
              className={tab === t ? "active" : ""}
              onClick={() => { setTab(t); setPage(1); setCursor(undefined); }}
            >
              {t}
            </Button>
          ))}
        </div>
        {esBitacora ? (
          <p className="caja-tab-guia" role="note">
            <Info size={14} className="shrink-0" />
            Eventos inmutables del servidor. «Ventas» y «Administración» filtran por categoría;
            usa «Desde» y «Hasta» para acotar fechas, y la insignia verifica que la cadena de
            auditoría no fue alterada.
          </p>
        ) : null}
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
              {esBitacora ? (
                <>
                  <div className="date-control">
                    <label htmlFor="bitacora-desde">Desde</label>
                    <Input
                      id="bitacora-desde"
                      type="date"
                      value={desde}
                      max={hasta || undefined}
                      onChange={(e) => { setDesde(e.target.value); setCursor(undefined); }}
                    />
                  </div>
                  <div className="date-control">
                    <label htmlFor="bitacora-hasta">Hasta</label>
                    <Input
                      id="bitacora-hasta"
                      type="date"
                      value={hasta}
                      min={desde || undefined}
                      onChange={(e) => { setHasta(e.target.value); setCursor(undefined); }}
                    />
                  </div>
                  {query || desde || hasta || tab !== config.tabs[0] ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setQuery("");
                        setDesde("");
                        setHasta("");
                        setTab(config.tabs[0] ?? "Todas");
                        setPage(1);
                        setCursor(undefined);
                      }}
                    >
                      Limpiar filtros
                    </Button>
                  ) : null}
                </>
              ) : null}
              {esBitacora && integridad ? (
                <span className={`badge ${integridad.valido ? "neutral" : "warning"}`}>
                  <span className="badge-dot" />
                  {integridad.valido
                    ? `Cadena íntegra · ${integridad.registrosVerificados ?? 0} registros`
                    : `Cadena alterada · ${integridad.motivo ?? "hash inconsistente"}`}
                </span>
              ) : null}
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
                          <td>
                            {fechaDeEvento(b) ? (
                              <>
                                <strong>{new Date(String(fechaDeEvento(b))).toLocaleDateString("es-VE")}</strong>
                                <div className="text-muted-foreground text-[11px] mt-1">
                                  {new Date(String(fechaDeEvento(b))).toLocaleTimeString("es-VE", { hour: "2-digit", minute: "2-digit" })}
                                </div>
                              </>
                            ) : "—"}
                          </td>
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
                <Button type="button" variant="outline" size="sm" onClick={() => setCursor(bitacora['siguienteCursor'] ?? undefined)}>Cargar más</Button>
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
    </div>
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
  const [passwordTarget, setPasswordTarget] = useState<{ id: string; username: string } | null>(null);
  const [nuevaPassword, setNuevaPassword] = useState("");
  const [purgando, setPurgando] = useState(false);
  const { data: cuentasPanel } = useQuery({
    queryKey: ["activaciones", "usuarios"],
    queryFn: () => API.getActivacionesUsuarios({ limit: "100" }),
  });
  const archivadas = (cuentasPanel?.data ?? []).filter((u) => u['archivado'] === true || u['deletedAt']);

  const restaurarEmpresaFila = async (u: Record<string, any>) => {
    const id = String(u['id']);
    setSending(id);
    setError(null);
    try {
      const res = await API.restaurarEmpresa(id);
      await queryClient.invalidateQueries({ queryKey: ["activaciones"] });
      setError(res.message ?? "Empresa restaurada.");
    } catch (err) {
      setError((err as ApiError).message || "No se pudo restaurar la empresa.");
    } finally {
      setSending(null);
    }
  };

  const cambiarPassword = async () => {
    if (!passwordTarget?.id) return;
    if (nuevaPassword.trim().length < 4) {
      setError("La nueva contraseña debe tener al menos 4 caracteres.");
      return;
    }
    setSending(passwordTarget.id);
    setError(null);
    try {
      const res = await API.resetPasswordUsuario(passwordTarget.id, nuevaPassword.trim());
      await queryClient.invalidateQueries({ queryKey: ["activaciones"] });
      setPasswordTarget(null);
      setNuevaPassword("");
      setError(res.message ?? "Contraseña actualizada.");
    } catch (err) {
      setError((err as ApiError).message || "No se pudo actualizar la contraseña.");
    } finally {
      setSending(null);
    }
  };

  const restaurarCuenta = async (u: Record<string, any>) => {
    const id = String(u['id']);
    setSending(id);
    setError(null);
    try {
      const res = await API.restaurarUsuario(id);
      await queryClient.invalidateQueries({ queryKey: ["activaciones"] });
      setError(res.message ?? "Cuenta restaurada.");
    } catch (err) {
      setError((err as ApiError).message || "No se pudo restaurar la cuenta.");
    } finally {
      setSending(null);
    }
  };

  const purgarAhora = async () => {
    setPurgando(true);
    setError(null);
    try {
      const res = await API.purgarArchivados();
      await queryClient.invalidateQueries({ queryKey: ["activaciones"] });
      setError(res.message ?? "Purga ejecutada.");
    } catch (err) {
      setError((err as ApiError).message || "No se pudo ejecutar la purga.");
    } finally {
      setPurgando(false);
    }
  };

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
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={sending === u['id'] || u['archivada'] === true}
                          onClick={() => activarDesdeFila(u)}
                        >
                          {u['activo'] ? "Suspender" : "Activar"}
                        </Button>
                        {u['archivada'] === true ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={sending === u['id']}
                            onClick={() => void restaurarEmpresaFila(u)}
                          >
                            Restaurar
                          </Button>
                        ) : null}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setPasswordTarget({
                              id: String(u['id']),
                              username: String(u['username'] ?? "—"),
                            });
                            setNuevaPassword("");
                          }}
                        >
                          Contraseña
                        </Button>
                      </div>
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

      <section className="panel">
        <div className="panel-header">
          <div>
            <h2>Cuentas archivadas</h2>
            <p>Restaura cuentas antes de su borrado programado o ejecuta la purga.</p>
          </div>
          <Button variant="outline" onClick={() => void purgarAhora()} disabled={purgando}>
            {purgando ? "Purgando…" : "Purgar ahora"}
          </Button>
        </div>
        {archivadas.length ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Usuario</th><th>Rol</th><th>Archivado</th><th /></tr></thead>
              <tbody>
                {archivadas.map((u) => (
                  <tr key={String(u['id'])}>
                    <td>{String(u['username'] ?? "—")}</td>
                    <td>{String(u['rol'] ?? "—")}</td>
                    <td>{u['deletedAt'] ? new Date(String(u['deletedAt'])).toLocaleDateString("es-VE") : "—"}</td>
                    <td>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={sending === u['id']}
                        onClick={() => void restaurarCuenta(u)}
                      >
                        Restaurar
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="panel-header"><p className="text-muted-foreground">No hay cuentas archivadas.</p></div>
        )}
      </section>

      <Dialog open={!!passwordTarget} onOpenChange={(v) => { if (!v) { setPasswordTarget(null); setNuevaPassword(""); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Restablecer contraseña</DialogTitle>
            <DialogDescription>
              Se invalidarán las sesiones activas del usuario <strong>{passwordTarget?.username}</strong>.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="form-field">
              <label htmlFor="admin-nueva-password">Nueva contraseña (mínimo 4 caracteres)</label>
              <Input
                id="admin-nueva-password"
                type="password"
                value={nuevaPassword}
                onChange={(e) => setNuevaPassword(e.target.value)}
                placeholder="Nueva contraseña"
              />
            </div>
          </div>
          <div className="form-actions">
            <Button variant="outline" onClick={() => setPasswordTarget(null)}>Cancelar</Button>
            <Button onClick={() => void cambiarPassword()} disabled={!!sending || nuevaPassword.trim().length < 4}>
              {sending ? "Actualizando…" : "Actualizar contraseña"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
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
      <PromocionesPanel />
      <NoticiasPanel />
    </>
  );
}

type PromocionFila = Record<string, any>;

const PROMOCION_VACIA = {
  codigo: "",
  titulo: "",
  descripcion: "",
  descuentoPorc: "",
  diasExtraTrial: "0",
  planDestino: "",
  usosMaximos: "100",
  fechaFin: "",
  activo: true,
};

function PromocionesPanel() {
  const queryClient = useQueryClient();
  const { data: promociones, isLoading, error: listError } = useQuery({
    queryKey: ["activaciones", "promociones"],
    queryFn: () => API.getPromociones(),
  });
  const [formOpen, setFormOpen] = useState(false);
  const [editando, setEditando] = useState<PromocionFila | null>(null);
  const [form, setForm] = useState({ ...PROMOCION_VACIA });
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [eliminando, setEliminando] = useState<PromocionFila | null>(null);

  const abrirNueva = () => {
    setEditando(null);
    setForm({ ...PROMOCION_VACIA });
    setError(null);
    setFormOpen(true);
  };

  const abrirEditar = (p: PromocionFila) => {
    setEditando(p);
    setForm({
      codigo: String(p["codigo"] ?? ""),
      titulo: String(p["titulo"] ?? ""),
      descripcion: String(p["descripcion"] ?? ""),
      descuentoPorc: p["descuentoPorc"] == null ? "" : String(p["descuentoPorc"]),
      diasExtraTrial: String(p["diasExtraTrial"] ?? 0),
      planDestino: String(p["planDestino"] ?? ""),
      usosMaximos: String(p["usosMaximos"] ?? 100),
      fechaFin: p["fechaFin"] ? new Date(String(p["fechaFin"])).toISOString().slice(0, 10) : "",
      activo: p["activo"] !== false,
    });
    setError(null);
    setFormOpen(true);
  };

  const guardar = async () => {
    if (!form.codigo.trim() || !form.titulo.trim()) {
      setError("El código y el título son obligatorios.");
      return;
    }
    setSending(true);
    setError(null);
    try {
      const body: Record<string, any> = {
        titulo: form.titulo.trim(),
        descripcion: form.descripcion.trim() || null,
        descuentoPorc: form.descuentoPorc.trim() ? Number(form.descuentoPorc) : null,
        diasExtraTrial: Number(form.diasExtraTrial || 0),
        usosMaximos: Number(form.usosMaximos || 100),
        ...(form.planDestino.trim() ? { planDestino: form.planDestino.trim() } : {}),
        ...(form.fechaFin ? { fechaFin: form.fechaFin } : {}),
      };
      if (editando) {
        await API.actualizarPromocion(String(editando["id"]), { ...body, activo: form.activo });
      } else {
        await API.crearPromocion({ ...body, codigo: form.codigo.trim().toUpperCase() });
      }
      await queryClient.invalidateQueries({ queryKey: ["activaciones", "promociones"] });
      setFormOpen(false);
    } catch (err) {
      setError((err as ApiError).message || "No se pudo guardar la promoción.");
    } finally {
      setSending(false);
    }
  };

  const alternarActivo = async (p: PromocionFila) => {
    setSending(true);
    setError(null);
    try {
      await API.actualizarPromocion(String(p["id"]), { activo: p["activo"] === false });
      await queryClient.invalidateQueries({ queryKey: ["activaciones", "promociones"] });
    } catch (err) {
      setError((err as ApiError).message || "No se pudo cambiar el estado de la promoción.");
    } finally {
      setSending(false);
    }
  };

  const confirmarEliminar = async () => {
    if (!eliminando) return;
    setSending(true);
    setError(null);
    try {
      await API.eliminarPromocion(String(eliminando["id"]));
      await queryClient.invalidateQueries({ queryKey: ["activaciones", "promociones"] });
      setEliminando(null);
    } catch (err) {
      setError((err as ApiError).message || "No se pudo eliminar la promoción.");
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h2>Promociones</h2>
          <p>Códigos promocionales aplicables al registro de nuevas empresas.</p>
        </div>
        <Button onClick={abrirNueva}><Plus /> Nueva promoción</Button>
      </div>
      {listError ? (
        <Empty title="No se pudieron cargar las promociones" description={(listError as ApiError).message} icon={FileText} />
      ) : isLoading ? (
        <div className="panel-header"><p className="text-muted-foreground">Consultando promociones…</p></div>
      ) : promociones?.length ? (
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Código</th><th>Título</th><th>Descuento</th><th>Días trial</th><th>Usos</th><th>Vence</th><th>Activa</th><th /></tr></thead>
            <tbody>
              {promociones.map((p) => (
                <tr key={String(p["id"])}>
                  <td><strong>{String(p["codigo"] ?? "—")}</strong></td>
                  <td>{String(p["titulo"] ?? "—")}</td>
                  <td>{p["descuentoPorc"] != null ? `${String(p["descuentoPorc"])}%` : "—"}</td>
                  <td>{String(p["diasExtraTrial"] ?? 0)}</td>
                  <td>{String(p["usosMaximos"] ?? "—")}</td>
                  <td>{p["fechaFin"] ? new Date(String(p["fechaFin"])).toLocaleDateString("es-VE") : "—"}</td>
                  <td><span className={`badge ${p["activo"] !== false ? "neutral" : "warning"}`}><span className="badge-dot" />{p["activo"] !== false ? "Sí" : "No"}</span></td>
                  <td>
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="sm" onClick={() => abrirEditar(p)}>Editar</Button>
                      <Button variant="ghost" size="sm" disabled={sending} onClick={() => void alternarActivo(p)}>
                        {p["activo"] !== false ? "Desactivar" : "Activar"}
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => setEliminando(p)} aria-label="Eliminar promoción"><Trash2 size={14} /></Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty title="Sin promociones" description="Crea la primera promoción con el botón «Nueva promoción»." icon={FileText} />
      )}
      {error ? <div className="notice mt-4" role="alert"><Info size={15} className="shrink-0" /><span>{error}</span></div> : null}

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editando ? "Editar promoción" : "Nueva promoción"}</DialogTitle>
            <DialogDescription>El código se usa en el registro; puede ir en mayúsculas.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="form-field"><label htmlFor="promo-codigo">Código</label><Input id="promo-codigo" value={form.codigo} disabled={!!editando} onChange={(e) => setForm({ ...form, codigo: e.target.value })} /></div>
            <div className="form-field"><label htmlFor="promo-titulo">Título</label><Input id="promo-titulo" value={form.titulo} onChange={(e) => setForm({ ...form, titulo: e.target.value })} /></div>
            <div className="form-field"><label htmlFor="promo-descripcion">Descripción</label><Input id="promo-descripcion" value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-4">
              <div className="form-field"><label htmlFor="promo-descuento">Descuento %</label><Input id="promo-descuento" type="number" min="0" max="100" step="0.01" value={form.descuentoPorc} onChange={(e) => setForm({ ...form, descuentoPorc: e.target.value })} /></div>
              <div className="form-field"><label htmlFor="promo-dias">Días extra de prueba</label><Input id="promo-dias" type="number" min="0" step="1" value={form.diasExtraTrial} onChange={(e) => setForm({ ...form, diasExtraTrial: e.target.value })} /></div>
              <div className="form-field"><label htmlFor="promo-usos">Usos máximos</label><Input id="promo-usos" type="number" min="1" step="1" value={form.usosMaximos} onChange={(e) => setForm({ ...form, usosMaximos: e.target.value })} /></div>
              <div className="form-field"><label htmlFor="promo-fin">Fecha de fin</label><Input id="promo-fin" type="date" value={form.fechaFin} onChange={(e) => setForm({ ...form, fechaFin: e.target.value })} /></div>
            </div>
            <div className="form-field"><label htmlFor="promo-plan">Plan destino (opcional)</label><select id="promo-plan" className="select-control w-full" value={form.planDestino} onChange={(e) => setForm({ ...form, planDestino: e.target.value })}><option value="">Cualquiera</option><option value="monthly">Mensual</option><option value="lifetime">Lifetime</option></select></div>
            {editando ? (
              <div className="form-field flex items-center gap-2"><Switch id="promo-activa" checked={form.activo} onCheckedChange={(v) => setForm({ ...form, activo: v })} /><label htmlFor="promo-activa">Promoción activa</label></div>
            ) : null}
          </div>
          {error ? <div className="notice mt-4" role="alert"><Info size={15} className="shrink-0" /><span>{error}</span></div> : null}
          <div className="form-actions">
            <Button variant="outline" onClick={() => setFormOpen(false)}>Cancelar</Button>
            <Button onClick={() => void guardar()} disabled={sending}>{sending ? "Guardando…" : "Guardar promoción"}</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!eliminando} onOpenChange={(v) => { if (!v) setEliminando(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Eliminar promoción</DialogTitle>
            <DialogDescription>La promoción «{eliminando?.["codigo"] ?? ""}» dejará de estar disponible.</DialogDescription>
          </DialogHeader>
          <div className="form-actions">
            <Button variant="outline" onClick={() => setEliminando(null)}>Cancelar</Button>
            <Button variant="destructive" onClick={() => void confirmarEliminar()} disabled={sending}>{sending ? "Eliminando…" : "Eliminar"}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}

const NOTICIA_VACIA = {
  titulo: "",
  subtitulo: "",
  contenido: "",
  imagenUrl: "",
  videoUrl: "",
  categoria: "Anuncio",
  destacado: false,
  publicado: true,
};

function NoticiasPanel() {
  const queryClient = useQueryClient();
  const { data: noticias, isLoading, error: listError } = useQuery({
    queryKey: ["activaciones", "noticias"],
    queryFn: () => API.getNoticias(),
  });
  const [formOpen, setFormOpen] = useState(false);
  const [editando, setEditando] = useState<PromocionFila | null>(null);
  const [form, setForm] = useState({ ...NOTICIA_VACIA });
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [eliminando, setEliminando] = useState<PromocionFila | null>(null);

  const abrirNueva = () => {
    setEditando(null);
    setForm({ ...NOTICIA_VACIA });
    setError(null);
    setFormOpen(true);
  };

  const abrirEditar = (n: PromocionFila) => {
    setEditando(n);
    setForm({
      titulo: String(n["titulo"] ?? ""),
      subtitulo: String(n["subtitulo"] ?? ""),
      contenido: String(n["contenido"] ?? ""),
      imagenUrl: String(n["imagenUrl"] ?? ""),
      videoUrl: String(n["videoUrl"] ?? ""),
      categoria: String(n["categoria"] ?? "Anuncio"),
      destacado: Boolean(n["destacado"]),
      publicado: n["publicado"] !== false,
    });
    setError(null);
    setFormOpen(true);
  };

  const guardar = async () => {
    if (!form.titulo.trim() || !form.contenido.trim()) {
      setError("El título y el contenido son obligatorios.");
      return;
    }
    setSending(true);
    setError(null);
    try {
      const body = {
        titulo: form.titulo.trim(),
        subtitulo: form.subtitulo.trim(),
        contenido: form.contenido.trim(),
        imagenUrl: form.imagenUrl.trim(),
        videoUrl: form.videoUrl.trim(),
        categoria: form.categoria.trim() || "Anuncio",
        destacado: form.destacado,
        publicado: form.publicado,
      };
      if (editando) await API.actualizarNoticia(String(editando["id"]), body);
      else await API.crearNoticia(body);
      await queryClient.invalidateQueries({ queryKey: ["activaciones", "noticias"] });
      setFormOpen(false);
    } catch (err) {
      setError((err as ApiError).message || "No se pudo guardar la noticia.");
    } finally {
      setSending(false);
    }
  };

  const confirmarEliminar = async () => {
    if (!eliminando) return;
    setSending(true);
    setError(null);
    try {
      await API.eliminarNoticia(String(eliminando["id"]));
      await queryClient.invalidateQueries({ queryKey: ["activaciones", "noticias"] });
      setEliminando(null);
    } catch (err) {
      setError((err as ApiError).message || "No se pudo eliminar la noticia.");
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h2>Noticias y anuncios</h2>
          <p>Contenido de la landing pública. El video tiene prioridad sobre la imagen.</p>
        </div>
        <Button onClick={abrirNueva}><Plus /> Nueva noticia</Button>
      </div>
      {listError ? (
        <Empty title="No se pudieron cargar las noticias" description={(listError as ApiError).message} icon={FileText} />
      ) : isLoading ? (
        <div className="panel-header"><p className="text-muted-foreground">Consultando noticias…</p></div>
      ) : noticias?.length ? (
        <div className="table-wrap">
          <table className="data-table">
            <thead><tr><th>Título</th><th>Categoría</th><th>Publicada</th><th>Destacada</th><th /></tr></thead>
            <tbody>
              {noticias.map((n) => (
                <tr key={String(n["id"])}>
                  <td><strong>{String(n["titulo"] ?? "—")}</strong><div className="text-muted-foreground text-[11px] mt-0.5">{String(n["subtitulo"] ?? "")}</div></td>
                  <td>{String(n["categoria"] ?? "—")}</td>
                  <td><span className={`badge ${n["publicado"] !== false ? "neutral" : "warning"}`}><span className="badge-dot" />{n["publicado"] !== false ? "Sí" : "No"}</span></td>
                  <td>{n["destacado"] ? "Sí" : "No"}</td>
                  <td>
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="sm" onClick={() => abrirEditar(n)}>Editar</Button>
                      <Button variant="ghost" size="sm" onClick={() => setEliminando(n)} aria-label="Eliminar noticia"><Trash2 size={14} /></Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty title="Sin noticias" description="Crea la primera noticia con el botón «Nueva noticia»." icon={FileText} />
      )}
      {error ? <div className="notice mt-4" role="alert"><Info size={15} className="shrink-0" /><span>{error}</span></div> : null}

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editando ? "Editar noticia" : "Nueva noticia"}</DialogTitle>
            <DialogDescription>El medio se aloja fuera de la app; pega la URL de YouTube/Vimeo o del archivo.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="form-field"><label htmlFor="not-titulo">Título</label><Input id="not-titulo" value={form.titulo} onChange={(e) => setForm({ ...form, titulo: e.target.value })} /></div>
            <div className="form-field"><label htmlFor="not-subtitulo">Subtítulo</label><Input id="not-subtitulo" value={form.subtitulo} onChange={(e) => setForm({ ...form, subtitulo: e.target.value })} /></div>
            <div className="form-field"><label htmlFor="not-contenido">Contenido</label><textarea id="not-contenido" className="caja-textarea" rows={4} value={form.contenido} onChange={(e) => setForm({ ...form, contenido: e.target.value })} /></div>
            <div className="form-field"><label htmlFor="not-categoria">Categoría</label><Input id="not-categoria" value={form.categoria} onChange={(e) => setForm({ ...form, categoria: e.target.value })} /></div>
            <div className="form-field"><label htmlFor="not-imagen">URL de imagen</label><Input id="not-imagen" value={form.imagenUrl} onChange={(e) => setForm({ ...form, imagenUrl: e.target.value })} placeholder="https://…/banner.webp" /></div>
            <div className="form-field"><label htmlFor="not-video">URL de video</label><Input id="not-video" value={form.videoUrl} onChange={(e) => setForm({ ...form, videoUrl: e.target.value })} placeholder="https://www.youtube.com/watch?v=…" /></div>
            <div className="form-field flex items-center gap-2"><Switch id="not-destacado" checked={form.destacado} onCheckedChange={(v) => setForm({ ...form, destacado: v })} /><label htmlFor="not-destacado">Destacada</label></div>
            <div className="form-field flex items-center gap-2"><Switch id="not-publicada" checked={form.publicado} onCheckedChange={(v) => setForm({ ...form, publicado: v })} /><label htmlFor="not-publicada">Publicada</label></div>
          </div>
          {error ? <div className="notice mt-4" role="alert"><Info size={15} className="shrink-0" /><span>{error}</span></div> : null}
          <div className="form-actions">
            <Button variant="outline" onClick={() => setFormOpen(false)}>Cancelar</Button>
            <Button onClick={() => void guardar()} disabled={sending}>{sending ? "Guardando…" : "Guardar noticia"}</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!eliminando} onOpenChange={(v) => { if (!v) setEliminando(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Eliminar noticia</DialogTitle>
            <DialogDescription>La noticia «{eliminando?.["titulo"] ?? ""}» dejará de mostrarse en la landing.</DialogDescription>
          </DialogHeader>
          <div className="form-actions">
            <Button variant="outline" onClick={() => setEliminando(null)}>Cancelar</Button>
            <Button variant="destructive" onClick={() => void confirmarEliminar()} disabled={sending}>{sending ? "Eliminando…" : "Eliminar"}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}

const ETIQUETAS_RESPALDO: Record<string, string> = {
  clientes: "Clientes",
  proveedores: "Proveedores",
  productos: "Productos",
  productoProveedores: "Prod./proveedor",
  facturas: "Facturas",
  itemsFactura: "Ítems de factura",
  pagos: "Pagos",
  cierresCaja: "Cierres de caja",
  cotizaciones: "Cotizaciones",
  itemsCotizacion: "Ítems de cotización",
  cuentasPorCobrar: "Cuentas por cobrar",
  gestionesCobranza: "Gestiones",
  correlativos: "Correlativos",
  total: "Registros",
};

function RespaldosPanel() {
  const queryClient = useQueryClient();
  const { empresa } = useAuth();
  const nombreSesion = empresa?.nombre ?? "";
  const tenantId = empresa?.id ?? "";
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [descargando, setDescargando] = useState(false);
  const [validando, setValidando] = useState(false);
  const [restaurando, setRestaurando] = useState(false);
  const [validacion, setValidacion] = useState<ValidacionRespaldo | null>(null);
  const [archivo, setArchivo] = useState<RespaldoJSON | null>(null);
  const [nombreArchivo, setNombreArchivo] = useState<string | null>(null);
  const [confirmar, setConfirmar] = useState("");
  const [confirmarNombre, setConfirmarNombre] = useState("");
  const [historial, setHistorial] = useState<EntradaRespaldo[]>([]);
  const [paqueteMigracion, setPaqueteMigracion] = useState<PaqueteMigracion | null>(null);
  const [tokenMigracion, setTokenMigracion] = useState("");
  const [confirmarMigrar, setConfirmarMigrar] = useState("");
  const [confirmarMigrarNombre, setConfirmarMigrarNombre] = useState("");
  const [migrando, setMigrando] = useState(false);
  const [revocando, setRevocando] = useState(false);
  const [eliminandoId, setEliminandoId] = useState<string | null>(null);

  const cargarHistorial = useCallback(async () => {
    try {
      setHistorial(await listarRespaldosLocales());
    } catch {
      setHistorial([]);
    }
  }, []);

  useEffect(() => { void cargarHistorial(); }, [cargarHistorial]);

  const descargar = async () => {
    setDescargando(true);
    setError(null);
    setMensaje(null);
    try {
      const blob = await API.downloadBackup();
      const texto = await leerTexto(blob);
      const json = parsearRespaldo(texto);
      const nombre = nombreRespaldo(new Date(), nombreSesion);
      descargarTexto(texto, nombre);
      await guardarRespaldoLocal({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        nombre,
        generadoEn: json.generadoEn ?? json.timestamp ?? new Date().toISOString(),
        tamano: new Blob([texto]).size,
        version: json.version ?? "1.0.0",
        resumen: json.resumen ?? {},
        checksum: json.checksum ?? "",
        contenido: texto,
        tenantId,
        tenantNombre: nombreSesion,
      });
      await cargarHistorial();
      setMensaje(`Respaldo creado y guardado en este dispositivo: ${nombre}.`);
    } catch (err) {
      setError((err as ApiError).message || "No se pudo generar el respaldo.");
    } finally {
      setDescargando(false);
    }
  };

  const seleccionarArchivo = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setValidando(true);
    setError(null);
    setMensaje(null);
    setValidacion(null);
    setArchivo(null);
    setConfirmar("");
    setConfirmarNombre("");
    setNombreArchivo(file.name);
    try {
      const texto = await leerTexto(file);
      const json = parsearRespaldo(texto);
      setArchivo(json);
      // Dry-run: el servidor NO modifica nada en este paso.
      const resultado = await API.validarBackup(json as Record<string, any>);
      setValidacion(resultado);
      if (!resultado.valido) setError(resultado.errores.join(" "));
    } catch (err) {
      setError((err as ApiError).message || "No se pudo leer el respaldo.");
    } finally {
      setValidando(false);
      e.target.value = "";
    }
  };

  const confirmacionCompleta =
    confirmar === "RESTAURAR" && confirmarNombre.trim() === nombreSesion.trim() && !!nombreSesion;

  const restaurar = async () => {
    if (!archivo || !validacion?.valido || !confirmacionCompleta) return;
    setRestaurando(true);
    setError(null);
    setMensaje(null);
    try {
      // Doble confirmación: acción + nombre REAL de la empresa de la sesión.
      const res = await API.importarBackup({
        ...archivo,
        confirmacion: { accion: "RESTAURAR", nombre: confirmarNombre.trim() },
      });
      setMensaje(`${res.message} Registros restaurados: ${res.resumen?.["total"] ?? 0}.`);
      setValidacion(null);
      setArchivo(null);
      setConfirmar("");
      setConfirmarNombre("");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["productos"] }),
        queryClient.invalidateQueries({ queryKey: ["facturas"] }),
        queryClient.invalidateQueries({ queryKey: ["clientes"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["caja"] }),
        queryClient.invalidateQueries({ queryKey: ["cxc"] }),
      ]);
    } catch (err) {
      setError((err as ApiError).message || "No se pudo restaurar el respaldo.");
    } finally {
      setRestaurando(false);
    }
  };

  const crearMigracion = async () => {
    setMigrando(true);
    setError(null);
    setMensaje(null);
    try {
      const resultado = await API.crearMigracion();
      setPaqueteMigracion(resultado);
      setTokenMigracion(resultado.token);
      setMensaje(resultado.message);
    } catch (err) {
      setError((err as ApiError).message || "No se pudo crear la migración.");
    } finally {
      setMigrando(false);
    }
  };

  const aplicarMigracion = async () => {
    if (!paqueteMigracion) return;
    if (confirmarMigrar !== "MIGRAR" || confirmarMigrarNombre.trim() !== nombreSesion.trim()) return;
    setMigrando(true);
    setError(null);
    setMensaje(null);
    try {
      const res = await API.aplicarMigracion({
        token: tokenMigracion.trim(),
        paquete: paqueteMigracion.paquete,
        confirmacion: { accion: "MIGRAR", nombre: confirmarMigrarNombre.trim() },
      });
      setMensaje(`${res.message} Se migraron ${res.resumen?.["total"] ?? 0} registros.`);
      setPaqueteMigracion(null);
      setConfirmarMigrar("");
      setConfirmarMigrarNombre("");
      await queryClient.invalidateQueries();
    } catch (err) {
      setError((err as ApiError).message || "No se pudo aplicar la migración.");
    } finally {
      setMigrando(false);
    }
  };

  const revocarToken = async () => {
    if (!tokenMigracion.trim()) return;
    setRevocando(true);
    setError(null);
    setMensaje(null);
    try {
      await API.revocarMigracion(tokenMigracion.trim());
      setPaqueteMigracion(null);
      setTokenMigracion("");
      setMensaje("Token revocado.");
    } catch (err) {
      setError((err as ApiError).message || "No se pudo revocar el token.");
    } finally {
      setRevocando(false);
    }
  };

  const borrarRespaldo = async (r: EntradaRespaldo) => {
    setEliminandoId(r.id);
    setError(null);
    setMensaje(null);
    try {
      await borrarRespaldoLocal(r.id);
      await cargarHistorial();
      setMensaje(`Respaldo ${r.nombre} eliminado de este dispositivo.`);
    } catch (err) {
      setError((err as ApiError).message || "No se pudo eliminar el respaldo local.");
    } finally {
      setEliminandoId(null);
    }
  };

  return (
    <div className="modulo-respaldos">
      <Heading title="Respaldos" description="Exporta, valida y restaura la información de tu empresa con integridad verificada.">
        <Button type="button" onClick={() => void descargar()} disabled={descargando}>
          <Download />
          {descargando ? "Generando…" : "Crear respaldo"}
        </Button>
      </Heading>

      {mensaje ? <div className="notice resp-mensaje" role="status"><Info size={15} className="shrink-0" /><span>{mensaje}</span></div> : null}
      {error ? <div className="notice resp-mensaje" role="alert"><Info size={15} className="shrink-0" /><span>{error}</span></div> : null}

      <section className="panel settings-content">
        <h3>Qué incluye el respaldo</h3>
        <p className="text-xs text-muted-foreground">
          Respaldo <strong>v3 firmado</strong>: configuración de tu empresa, clientes, proveedores,
          productos (venta por peso incluida), facturas, ítems, pagos, cierres de caja, cotizaciones,
          cuentas por cobrar y gestiones. El <strong>tenant va dentro del checksum</strong> y el
          sobre se autentica con <strong>HMAC</strong>: editar la empresa de un respaldo ajeno lo
          invalida. La restauración siempre usa la empresa de TU sesión, nunca la del archivo.
        </p>
        <p className="text-xs text-muted-foreground">
          Por seguridad <strong>no se incluyen</strong> usuarios, contraseñas, roles, bitácora,
          correlativos globales, noticias ni promociones.
        </p>
      </section>

      <section className="panel settings-content">
        <h3>Validar y restaurar</h3>
        <p className="text-xs text-muted-foreground">
          Selecciona un archivo JSON: se revisa en seco (sin modificar datos) antes de permitir la
          restauración. Restaurar <strong>reemplaza únicamente los datos de tu empresa</strong>.
        </p>
        <div className="form-field mt-4">
          <label htmlFor="resp-archivo">Archivo de respaldo (.json)</label>
          <Input
            id="resp-archivo"
            type="file"
            accept="application/json,.json"
            onChange={(e) => void seleccionarArchivo(e)}
            disabled={validando || restaurando}
          />
        </div>
        {validando ? <p className="text-xs text-muted-foreground mt-3">Validando archivo…</p> : null}

        {validacion ? (
          <div className="resp-preview">
            <div className="detail-values">
              <div><span>Archivo</span><strong>{nombreArchivo ?? "—"}</strong></div>
              <div><span>Generado</span><strong>{fechaLegible(validacion.generadoEn)}</strong></div>
              <div><span>Versión</span><strong>{validacion.version ?? "—"}</strong></div>
              <div>
                <span>Integridad</span>
                <strong className={validacion.checksumValido && validacion.firmaValida ? "resp-ok" : "resp-bad"}>
                  {validacion.checksumValido && validacion.firmaValida
                    ? "Checksum y firma válidos"
                    : "Checksum o firma inválidos"}
                </strong>
              </div>
              <div>
                <span>Empresa del respaldo</span>
                <strong>{validacion.nombreEmpresaRespaldo ?? "No declarada"}</strong>
              </div>
            </div>
            <div className={validacion.tenantCoincide ? "resp-tenant resp-tenant-ok" : "resp-tenant resp-tenant-bad"}>
              {validacion.tenantCoincide
                ? `✅ Coincide con tu empresa (${validacion.empresaSesion?.nombre ?? nombreSesion})`
                : "⛔ Este respaldo pertenece a otra empresa; no se puede restaurar aquí."}
            </div>
            <div className="resp-resumen">
              {Object.entries(validacion.resumen).map(([clave, valor]) => (
                <span className="badge neutral" key={clave}>
                  {ETIQUETAS_RESPALDO[clave] ?? clave}: {valor}
                </span>
              ))}
            </div>
            {validacion.advertencias.length > 0 ? (
              <ul className="resp-advertencias">
                {validacion.advertencias.map((a, i) => <li key={i}>{a}</li>)}
              </ul>
            ) : null}
            {validacion.valido ? (
              <div className="resp-confirmar">
                <div className="form-field">
                  <label htmlFor="resp-confirmar">1) Escribe <strong>RESTAURAR</strong></label>
                  <Input
                    id="resp-confirmar"
                    value={confirmar}
                    onChange={(e) => setConfirmar(e.target.value)}
                    placeholder="RESTAURAR"
                    autoComplete="off"
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="resp-confirmar-nombre">
                    2) Escribe el nombre de tu empresa (<strong>{nombreSesion || "—"}</strong>)
                  </label>
                  <Input
                    id="resp-confirmar-nombre"
                    value={confirmarNombre}
                    onChange={(e) => setConfirmarNombre(e.target.value)}
                    placeholder={nombreSesion}
                    autoComplete="off"
                  />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  className="resp-peligro"
                  disabled={!confirmacionCompleta || restaurando || !validacion.tenantCoincide}
                  onClick={() => void restaurar()}
                >
                  <AlertTriangle size={15} />
                  {restaurando ? "Restaurando…" : "Restaurar respaldo"}
                </Button>
              </div>
            ) : (
              <div className="notice mt-3" role="alert">
                <Info size={15} className="shrink-0" />
                <span>{validacion.errores.join(" ")}</span>
              </div>
            )}
          </div>
        ) : null}
      </section>

      <section className="panel settings-content">
        <h3>Migrar a un nuevo usuario empresa</h3>
        <p className="text-xs text-muted-foreground">
          Única vía autorizada para que los datos de una empresa acaben en otra: un
          <strong> token de un solo uso</strong> (24 h), firmado y auditado. La empresa de origen
          <strong> no se modifica</strong> y los IDs se regeneran para no colisionar con otros tenants.
        </p>
        {!paqueteMigracion ? (
          <Button type="button" className="mt-3" variant="outline" disabled={migrando} onClick={() => void crearMigracion()}>
            <ShieldCheck size={15} />
            {migrando ? "Generando…" : "Generar paquete y token de migración"}
          </Button>
        ) : (
          <div className="resp-migracion">
            <div className="notice">
              <Info size={15} className="shrink-0" />
              <span>
                Entrega al nuevo usuario el token y el paquete descargable. Vence el{" "}
                {fechaLegible(paqueteMigracion.expiraEn)}.
              </span>
            </div>
            <div className="form-field">
              <label htmlFor="resp-token">Token de migración</label>
              <Input id="resp-token" value={tokenMigracion} onChange={(e) => setTokenMigracion(e.target.value)} />
            </div>
            <div className="detail-values">
              <div><span>Origen</span><strong>{String(paqueteMigracion.paquete?.["tenant"]?.["nombre"] ?? "—")}</strong></div>
              <div><span>Registros</span><strong>{String(paqueteMigracion.paquete?.["resumen"]?.["total"] ?? 0)}</strong></div>
            </div>
            <div className="resp-confirmar">
              <div className="form-field">
                <label htmlFor="resp-migrar">1) Escribe <strong>MIGRAR</strong></label>
                <Input id="resp-migrar" value={confirmarMigrar} onChange={(e) => setConfirmarMigrar(e.target.value)} placeholder="MIGRAR" />
              </div>
              <div className="form-field">
                <label htmlFor="resp-migrar-nombre">2) Nombre de la empresa destino (<strong>{nombreSesion || "—"}</strong>)</label>
                <Input id="resp-migrar-nombre" value={confirmarMigrarNombre} onChange={(e) => setConfirmarMigrarNombre(e.target.value)} placeholder={nombreSesion} />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" onClick={() => descargarTexto(JSON.stringify(paqueteMigracion.paquete, null, 2), "paquete-migracion.json")}>
                  <Download size={14} /> Descargar paquete
                </Button>
                <Button
                  type="button"
                  className="resp-peligro"
                  disabled={
                    migrando ||
                    confirmarMigrar !== "MIGRAR" ||
                    confirmarMigrarNombre.trim() !== nombreSesion.trim() ||
                    !tokenMigracion.trim()
                  }
                  onClick={() => void aplicarMigracion()}
                >
                  <AlertTriangle size={15} /> {migrando ? "Migrando…" : "Aplicar migración"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={revocando || !tokenMigracion.trim()}
                  onClick={() => void revocarToken()}
                >
                  {revocando ? "Revocando…" : "Revocar token"}
                </Button>
              </div>
            </div>
          </div>
        )}
      </section>

      <section className="panel settings-content">
        <h3>Respaldos en este dispositivo</h3>
        <p className="text-xs text-muted-foreground">
          Copias locales de los últimos 5 respaldos generados. Puedes volver a descargarlas sin
          consultar al servidor. La fuente de verdad sigue siendo el export del backend.
        </p>
        {historial.length === 0 ? (
          <p className="text-xs text-muted-foreground mt-3">Todavía no hay respaldos guardados aquí.</p>
        ) : (
          <div className="table-wrap mt-3">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Archivo</th>
                  <th>Generado</th>
                  <th>Tamaño</th>
                  <th>Registros</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {historial.map((r) => (
                  <tr key={r.id}>
                    <td><strong>{r.nombre}</strong><div className="text-[11px] text-muted-foreground">v{r.version}</div></td>
                    <td>{fechaLegible(r.generadoEn)}</td>
                    <td>{formatearTamano(r.tamano)}</td>
                    <td>{r.resumen?.["total"] ?? 0}</td>
                    <td>
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={!r.contenido}
                          onClick={() => descargarTexto(r.contenido, r.nombre)}
                        >
                          <Download size={13} /> Descargar
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={eliminandoId === r.id}
                          aria-label={`Eliminar respaldo ${r.nombre}`}
                          onClick={() => void borrarRespaldo(r)}
                        >
                          <Trash2 size={13} />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

const SISTEMA_WHATSAPP = "+584127723148";

function construirUrlWhatsAppLocal(datos: {
  solicitudId?: string | undefined;
  nombreEmpresa?: string | undefined;
  plan: string;
  metodoPagoLabel: string;
  referencia: string;
  montoHecho?: string | undefined;
  telefonoEmisor?: string | undefined;
  tieneComprobante: boolean;
}) {
  const numero = SISTEMA_WHATSAPP.replace(/\D/g, "");
  const planLabel = datos.plan === "lifetime" ? "Lifetime" : "Mensual";
  const mensaje = [
    "NUEVO PAGO REPORTADO - WINDYTECH POS",
    ...(datos.solicitudId ? [`Solicitud: ${datos.solicitudId}`] : []),
    `Empresa: ${datos.nombreEmpresa || "—"}`,
    `Plan: ${planLabel}`,
    `Método de pago: ${datos.metodoPagoLabel}`,
    `Referencia: ${datos.referencia}`,
    `Monto hecho: ${datos.montoHecho || "—"}`,
    `Teléfono emisor: ${datos.telefonoEmisor || "—"}`,
    `Comprobante adjunto: ${datos.tieneComprobante ? "Sí" : "No"}`,
  ].join("\n");
  return `https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}`;
}

function SuscripcionPanel() {
  const { user, empresa } = useAuth();
  const [open, setOpen] = useState(false);
  const [metodoPago, setMetodoPago] = useState("PAGO_MOVIL");
  const [referencia, setReferencia] = useState("");
  const [montoHecho, setMontoHecho] = useState("");
  const [plan, setPlan] = useState("monthly");
  const [nombreEmpresa, setNombreEmpresa] = useState("");
  const [telefonoEmisor, setTelefonoEmisor] = useState("");
  const [dataUrlComprobante, setDataUrlComprobante] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [whatsappUrl, setWhatsappUrl] = useState<string | null>(null);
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
    setWhatsappUrl(null);
    setReferencia("");
    setMontoHecho("");
    setTelefonoEmisor("");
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
      const metodoLabel =
        METODOS_SAAS.find((m) => m.value === metodoPago)?.label ?? metodoPago;
      const datos = {
        metodoPago,
        referencia: referencia.trim(),
        plan,
        whatsapp: SISTEMA_WHATSAPP,
        ...(montoHecho.trim() ? { montoHecho: Number(montoHecho) } : {}),
        ...(telefonoEmisor.trim() ? { telefonoEmisor: telefonoEmisor.trim() } : {}),
        ...(nombreEmpresa.trim() ? { nombreEmpresa: nombreEmpresa.trim() } : {}),
        ...(dataUrlComprobante.trim() ? { dataUrlComprobante: dataUrlComprobante.trim() } : {}),
      };
      const res = await API.reportarPago(datos);
      const waUrl =
        typeof res["whatsappUrl"] === "string" && res["whatsappUrl"]
          ? res["whatsappUrl"]
          : construirUrlWhatsAppLocal({
              solicitudId: typeof res["solicitudId"] === "string" ? res["solicitudId"] : undefined,
              nombreEmpresa: nombreEmpresa.trim() || empresa?.nombre || user?.nombre,
              plan,
              metodoPagoLabel: metodoLabel,
              referencia: referencia.trim(),
              montoHecho: montoHecho.trim() || undefined,
              telefonoEmisor: telefonoEmisor.trim() || undefined,
              tieneComprobante: Boolean(dataUrlComprobante.trim()),
            });

      setWhatsappUrl(waUrl);
      setMensaje(String(res['message'] ?? "Solicitud enviada. Un administrador la revisará."));
      setOpen(false);
      setReferencia("");
      setMontoHecho("");
      setTelefonoEmisor("");
      setNombreEmpresa("");
      setDataUrlComprobante("");
      setMetodoPago("PAGO_MOVIL");
      setPlan("monthly");

      if (typeof window !== "undefined") {
        window.open(waUrl, "_blank", "noopener,noreferrer");
      }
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
        {mensaje ? (
          <div className="notice mt-5 flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Check size={16} className="shrink-0" />
              <span>{mensaje}</span>
            </div>
            {whatsappUrl ? (
              <Button variant="outline" size="sm" asChild>
                <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
                  Enviar por WhatsApp
                </a>
              </Button>
            ) : null}
          </div>
        ) : null}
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
  const { data: fiscal, isLoading: fiscalLoading, error: fiscalError } = useQuery({
    queryKey: ["fiscal", "status"],
    queryFn: () => API.getFiscalStatus(),
  });
  const { data: fiscalConfig, error: fiscalConfigError } = useQuery({
    queryKey: ["fiscal", "config"],
    queryFn: () => API.getFiscalConfig(),
  });

  const [conectarOpen, setConectarOpen] = useState(false);
  const [desconectarOpen, setDesconectarOpen] = useState(false);
  const [port, setPort] = useState("0");
  const [baudRate, setBaudRate] = useState("9600");
  const [marca, setMarca] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const conectar = async () => {
    setSending(true);
    setFeedback(null);
    try {
      const res = await API.conectarFiscal({
        ...(Number(port) > 0 ? { port: Number(port) } : {}),
        ...(Number(baudRate) > 0 ? { baudRate: Number(baudRate) } : {}),
        ...(marca.trim() ? { marca: marca.trim() } : {}),
      });
      setFeedback(`Conexión exitosa: ${JSON.stringify(res)}`);
      setConectarOpen(false);
    } catch (err) {
      setFeedback((err as ApiError).message || "No se pudo conectar la máquina fiscal.");
    } finally {
      setSending(false);
    }
  };

  const desconectar = async () => {
    setSending(true);
    setFeedback(null);
    try {
      const res = await API.desconectarFiscal();
      setFeedback(`Conexión fiscal cerrada: ${JSON.stringify(res)}`);
      setDesconectarOpen(false);
    } catch (err) {
      setFeedback((err as ApiError).message || "No se pudo cerrar la conexión fiscal.");
    } finally {
      setSending(false);
    }
  };

  const generarReporte = async (accion: "reporte-x" | "reporte-z") => {
    setSending(true);
    setFeedback(null);
    try {
      const res = accion === "reporte-x" ? await API.reporteFiscalX() : await API.reporteFiscalZ();
      setFeedback(`Reporte ${accion === "reporte-x" ? "X" : "Z"} generado correctamente.`);
      void res;
    } catch (err) {
      setFeedback(
        (err as ApiError).message || `No se pudo generar el Reporte ${accion === "reporte-x" ? "X" : "Z"}.`,
      );
    } finally {
      setSending(false);
    }
  };

  const errorPanel =
    fiscalError ? (
      <div className="panel settings-content">
        <Empty
          title="No se pudo consultar el estado fiscal"
          description={(fiscalError as ApiError).message}
          icon={ReceiptText}
        />
      </div>
    ) : null;

  const errorConfigPanel =
    fiscalConfigError && !fiscalError ? (
      <div className="panel settings-content">
        <Empty
          title="No se pudo consultar la configuración fiscal"
          description={(fiscalConfigError as ApiError).message}
          icon={ReceiptText}
        />
      </div>
    ) : null;

  return (
    <>
      <Heading title="Fiscal" description="Estado de la impresora fiscal, conexión y reportes." />
      {errorPanel}
      <section className="panel settings-content">
        <div className="detail-values">
          <div><span>Impresora fiscal</span><strong>{fiscalLoading ? "Consultando…" : fiscal?.['conectado'] ? "Conectada" : "Sin conectar"}</strong></div>
          <div><span>Puerto</span><strong>{fiscal?.['puerto'] ?? "—"}</strong></div>
          <div><span>Marca</span><strong>{fiscal?.['marca'] ?? "—"}</strong></div>
          {fiscalConfig ? <div><span>Configuración guardada</span><strong>{fiscalConfig['guardada'] ? "Sí" : "No"}</strong></div> : null}
        </div>
        <div className="mt-6 flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => { setError(null); setFeedback(null); setConectarOpen(true); }} disabled={sending}>
            Conectar impresora
          </Button>
          <Button variant="destructive" onClick={() => { setError(null); setFeedback(null); setDesconectarOpen(true); }} disabled={sending || !fiscal?.['conectado']}>
            Desconectar
          </Button>
          <Button variant="outline" onClick={() => { setError(null); setFeedback(null); void generarReporte("reporte-x"); }} disabled={sending}>
            Generar Reporte X
          </Button>
          <Button variant="outline" onClick={() => { setError(null); setFeedback(null); void generarReporte("reporte-z"); }} disabled={sending}>
            Generar Reporte Z
          </Button>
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
      {error ? (
        <div className="notice" role="alert">
          <Info size={15} className="shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}
      {errorConfigPanel}
      {feedback ? (
        <div className="notice" role="status">
          <Info size={15} className="shrink-0" />
          <span>{feedback}</span>
        </div>
      ) : null}

      <Dialog open={conectarOpen} onOpenChange={setConectarOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Conectar máquina fiscal</DialogTitle>
            <DialogDescription>Registra el puerto serial de la impresora fiscal.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="form-field">
              <label htmlFor="fiscal-port">Puerto serial</label>
              <Input id="fiscal-port" type="number" min="0" value={port} onChange={(e) => setPort(e.target.value)} />
            </div>
            <div className="form-field">
              <label htmlFor="fiscal-baudrate">Baud rate</label>
              <Input id="fiscal-baudrate" type="number" min="0" value={baudRate} onChange={(e) => setBaudRate(e.target.value)} />
            </div>
            <div className="form-field">
              <label htmlFor="fiscal-marca">Marca</label>
              <Input id="fiscal-marca" value={marca} placeholder="Ej. Epson" onChange={(e) => setMarca(e.target.value)} />
            </div>
          </div>
          {feedback ? (
            <div className="notice" role="status">
              <Info size={15} className="shrink-0" />
              <span>{feedback}</span>
            </div>
          ) : null}
          <div className="form-actions">
            <Button variant="outline" onClick={() => setConectarOpen(false)}>Cancelar</Button>
            <Button onClick={() => void conectar()} disabled={sending}>{sending ? "Conectando…" : "Conectar"}</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={desconectarOpen} onOpenChange={setDesconectarOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Desconectar máquina fiscal</DialogTitle>
            <DialogDescription>Cierra la conexión serial activa.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <p className="text-sm text-muted-foreground">¿Seguro que deseas cerrar la conexión fiscal?</p>
          </div>
          <div className="form-actions">
            <Button variant="outline" onClick={() => setDesconectarOpen(false)}>Cancelar</Button>
            <Button variant="destructive" onClick={() => void desconectar()} disabled={sending}>{sending ? "Desconectando…" : "Desconectar"}</Button>
          </div>
        </DialogContent>
      </Dialog>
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
          {
            title: "Aplicación móvil",
            text: "Descarga el APK oficial para Android.",
            path: "/descargar",
            icon: Smartphone,
          },
        ].map((i) => (
          <article key={i.title} className="report-card">
            <span className="stat-icon">
              <i.icon size={18} />
            </span>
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
              ) : i.path === "/descargar" ? (
                <Link to="/descargar">
                  Descargar app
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
          description="Este frontend sigue el sistema visual de WindyTech POS. El servidor es la fuente de verdad para tasas, permisos y transacciones."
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
      <Heading title="WindyTech POS para Android" description="Tu espacio de trabajo, también en el teléfono.">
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
/** Credenciales de la cuenta demo del sistema (bootstrap en backend/prisma/create-users.js + seed de catálogo). */
const DEMO_USUARIO = "bodegon1";
const DEMO_PASSWORD = "admin123";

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

  const iniciarDemo = async () => {
    setLoading(true);
    setFormError("");
    try {
      const res = await API.login({ username: DEMO_USUARIO, password: DEMO_PASSWORD });
      loginUser(res.usuario, res.token, res.empresa, res.refreshToken);
      navigate({ to: res.usuario.rol === "SUPER_ADMIN" ? "/admin" : "/inicio" });
    } catch (err) {
      setFormError((err as ApiError).message || "No se pudo iniciar la demostración.");
    } finally {
      setLoading(false);
    }
  };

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
      <div className={`auth-content ${register ? "auth-content--register" : ""}`}>
        <img src="/branding/logo2.png" alt="WindyTech POS" width={856} height={650} className="auth-brand-logo" />
        <h1>
          {expired ? "Suscripción pendiente" : register ? "Crea tu cuenta" : "Bienvenido de nuevo"}
        </h1>
        <p>
          {expired
            ? "Consulta el estado de tu empresa para continuar."
            : register
              ? "Empieza a organizar tu negocio con WindyTech POS."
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
              <div className="detail-grid">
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
              </div>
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
                : "Inicia sesión para conectar tu sesión con el backend de WindyTech POS."}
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
        <Button
          variant="outline"
          className="w-full"
          disabled={loading}
          onClick={() => void iniciarDemo()}
        >
          <Play />
          Ver demostración
          <ArrowRight />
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
export function PublicContent({
  title,
  kind,
  slug,
}: {
  title: string;
  kind?: "blog" | "article";
  slug?: string;
}) {
  if (kind === "article") {
    const article = getBlogArticle(slug ?? "");
    if (article) {
      return (
        <>
          <Heading title={article.title} description={article.subtitle} />
          <section className="panel">
            <article className="p-6 grid content-start gap-5">
              <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <span className="badge neutral">{article.category}</span>
                <span>{fechaLegible(article.date)}</span>
              </div>
              {article.content.map((paragraph, index) => (
                <p key={index} className="text-sm leading-relaxed text-foreground/90">
                  {paragraph}
                </p>
              ))}
              <div>
                <Button variant="outline" size="sm" asChild>
                  <Link to="/blog/$slug" params={{ slug: article.slug }}>
                    <ArrowLeft /> Volver a las noticias
                  </Link>
                </Button>
              </div>
            </article>
          </section>
        </>
      );
    }
  }

  if (kind === "blog") {
    return (
      <>
        <Heading
          title={title}
          description="Novedades y análisis de WindyTech POS para emprendedores y PyMEs."
        />
        <section className="panel">
          <div className="p-6 grid content-start gap-4">
            {BLOG_ARTICLES.map((article) => (
              <Link
                key={article.slug}
                to="/blog/$slug"
                params={{ slug: article.slug }}
                className="group flex items-start justify-between gap-4 rounded-xl border border-border bg-background p-5 transition-colors hover:border-primary/50"
              >
                <div className="grid content-start gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="badge neutral">{article.category}</span>
                    <span className="text-xs text-muted-foreground">{fechaLegible(article.date)}</span>
                  </div>
                  <h2 className="font-display text-lg font-semibold leading-snug text-foreground">
                    {article.title}
                  </h2>
                  <p className="text-sm text-muted-foreground">{article.subtitle}</p>
                </div>
                <ArrowRight className="mt-1 shrink-0 text-primary transition-transform group-hover:translate-x-1" />
              </Link>
            ))}
          </div>
        </section>
      </>
    );
  }

  return (
    <>
      <Heading title={title} description="WindyTech POS" />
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


