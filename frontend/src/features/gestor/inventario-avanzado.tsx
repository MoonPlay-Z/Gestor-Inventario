import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import Decimal from "decimal.js";
import { ArrowRight, ClipboardList, Info, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { API, type ApiError, type Producto } from "@/lib/api";
import { qk } from "@/lib/queries/keys";
import { contarPendientes } from "@/lib/local/borradores";
import { usdSiempre } from "./money";

export type TabInventario =
  | "catalogo"
  | "valoracion"
  | "reposicion"
  | "conteo"
  | "movimientos"
  | "integridad";

export const TABS_INVENTARIO: Array<{ id: TabInventario; label: string }> = [
  { id: "catalogo", label: "Catálogo" },
  { id: "valoracion", label: "Valoración" },
  { id: "reposicion", label: "Reposición" },
  { id: "conteo", label: "Conteo físico" },
  { id: "movimientos", label: "Movimientos" },
  { id: "integridad", label: "Salud de datos" },
];

/** Una sola petición canónica del catálogo: la comparten Valoración y Conteo. */
const CATALOGO_LOCAL: Record<string, string> = { limit: "100" };
/** Reposición filtra en el SERVIDOR (no sobre la página actual en memoria). */
const REPOSICION_PARAMS: Record<string, string> = { stockBajo: "true", limit: "100" };

/** Precio que realmente se cobra: precio/kg en venta por peso, si no precioVenta. */
export function precioRealProducto(p: Producto): string {
  const porKilo = Number(p.precioPorKilo ?? 0);
  if (p.esVentaPorPeso && porKilo > 0) {
    return String(p.precioPorKiloUsd ?? p.precioPorKilo ?? p.precioVenta ?? "0");
  }
  return String(p.precioUsd ?? p.precioVenta ?? "0");
}

/** Inventario trabaja únicamente en USD (moneda base), sin conversión por tasa. */
function MiniStat({ label, value, foot }: { label: string; value: string; foot: string }) {
  return (
    <div className="stat-card">
      <div className="stat-top"><span className="stat-label">{label}</span></div>
      <div className="stat-value">{value}</div>
      <div className="stat-foot"><span>{foot}</span></div>
    </div>
  );
}

function Aviso({ children, error = false }: { children: ReactNode; error?: boolean }) {
  return (
    <div className="notice" {...(error ? { role: "alert" } : {})}>
      <Info size={15} className="shrink-0" />
      <span>{children}</span>
    </div>
  );
}

function ErrorCarga({ error }: { error: unknown }) {
  return <Aviso error>No se pudo cargar la información: {(error as ApiError)?.message || "intenta de nuevo."}</Aviso>;
}

function TituloPanel({ children }: { children: ReactNode }) {
  return (
    <div className="panel-header">
      <h2>{children}</h2>
    </div>
  );
}

/** Indicador de sincronización: caché local + borradores pendientes. */
function EstadoSincronizacion() {
  const [pendientes, setPendientes] = useState(0);
  const queryClient = useQueryClient();
  useEffect(() => {
    let activo = true;
    void contarPendientes().then((n) => { if (activo) setPendientes(n); });
    return () => { activo = false; };
  }, []);
  const entrada = queryClient.getQueryCache().find({ queryKey: qk.productos(CATALOGO_LOCAL) });
  const actualizadoEn = entrada?.state.dataUpdatedAt ?? 0;
  const minutos = actualizadoEn
    ? Math.max(0, Math.round((Date.now() - actualizadoEn) / 60000))
    : null;
  return (
    <div className="inv-sync">
      <span>Datos locales activos: la última respuesta buena se muestra al instante mientras se revalida.</span>
      {minutos !== null && <span> · Actualizado hace {minutos} min</span>}
      {pendientes > 0 && <span> · {pendientes} borrador(es) pendiente(s)</span>}
    </div>
  );
}

export function SeccionInventario({ tab }: { tab: Exclude<TabInventario, "catalogo"> }) {
  return (
    <div className="inv-seccion">
      <Aviso>
        Inventario en <strong>USD</strong> (moneda base). Todos los montos —valoración, costos,
        márgenes, reposición y conteo— se muestran en dólares, sin conversión por tasa. Los cálculos
        usan decimal.js y el precio real de venta (precio por kilo en productos por peso).
      </Aviso>
      <EstadoSincronizacion />
      {tab === "valoracion" && <Valoracion />}
      {tab === "reposicion" && <Reposicion />}
      {tab === "conteo" && <Conteo />}
      {tab === "movimientos" && <Movimientos />}
      {tab === "integridad" && <Integridad />}
    </div>
  );
}

/* ── 1. Valoración y rentabilidad ──────────────────────────────────────── */

type FilaValoracion = {
  id: string;
  nombre: string;
  sku?: string | null | undefined;
  categoria: string;
  esVentaPorPeso: boolean;
  precio: Decimal;
  costo: Decimal;
  stock: Decimal;
  margen: Decimal;
  margenPct: Decimal;
  valorVenta: Decimal;
};

function Valoracion() {
  const { data: metricas, isLoading, error } = useQuery({
    queryKey: qk.metricas(),
    queryFn: () => API.getProductoMetricas(),
  });
  const { data: catalogo } = useQuery({
    queryKey: qk.productos(CATALOGO_LOCAL),
    queryFn: () => API.getProductos(CATALOGO_LOCAL),
  });
  const { data: alertas } = useQuery({
    queryKey: qk.alertas(),
    queryFn: () => API.getProductoAlertas(),
  });

  const filas = useMemo<FilaValoracion[]>(
    () =>
      (catalogo?.data ?? []).map((p) => {
        const precio = new Decimal(precioRealProducto(p));
        const costo = new Decimal(String(p.costoCompra ?? "0"));
        const stock = new Decimal(String(p.stockActual ?? 0));
        const margen = precio.minus(costo);
        const margenPct = precio.gt(0) ? margen.div(precio).mul(100) : new Decimal(0);
        return {
          id: p.id,
          nombre: p.nombre,
          sku: p.sku,
          categoria: p.categoria || "General",
          esVentaPorPeso: !!p.esVentaPorPeso,
          precio,
          costo,
          stock,
          margen,
          margenPct,
          valorVenta: precio.mul(stock),
        };
      }),
    [catalogo],
  );

  const ranking = useMemo(
    () => [...filas].sort((a, b) => b.valorVenta.comparedTo(a.valorVenta)).slice(0, 6),
    [filas],
  );
  const porCategoria = useMemo(() => {
    const mapa = new Map<string, Decimal>();
    for (const f of filas) {
      mapa.set(f.categoria, (mapa.get(f.categoria) ?? new Decimal(0)).plus(f.valorVenta));
    }
    return [...mapa.entries()]
      .map(([nombre, valor]) => ({ nombre, valor }))
      .sort((a, b) => b.valor.comparedTo(a.valor))
      .slice(0, 6);
  }, [filas]);
  const maxCategoria = porCategoria[0]?.valor ?? new Decimal(1);
  const sinMargen = filas.filter((f) => f.margen.lte(0));
  const margenGlobal = metricas && new Decimal(metricas.valorTotalVenta).gt(0)
    ? new Decimal(metricas.gananciaPotencial).div(metricas.valorTotalVenta).mul(100)
    : new Decimal(0);

  if (error) return <ErrorCarga error={error} />;

  return (
    <>
      <div className="stats-grid">
        <MiniStat
          label="Valor del inventario"
          value={metricas ? usdSiempre(metricas.valorTotalVenta) : isLoading ? "…" : "—"}
          foot="Valor de venta del stock en USD"
        />
        <MiniStat
          label="Valor al costo"
          value={metricas ? usdSiempre(metricas.valorTotalCosto) : "—"}
          foot="Lo que costó la mercancía en existencia"
        />
        <MiniStat
          label="Ganancia potencial"
          value={metricas ? usdSiempre(metricas.gananciaPotencial) : "—"}
          foot="Si se vende todo el stock al precio actual"
        />
        <MiniStat
          label="Margen bruto"
          value={`${margenGlobal.toFixed(1)} %`}
          foot="Ganancia potencial / valor de venta"
        />
      </div>

      <div className="inv-grid-2">
        <section className="panel">
          <TituloPanel>Mayor valor inmovilizado</TituloPanel>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Producto</th>
                  <th>Precio real</th>
                  <th>Margen</th>
                  <th>Valor en stock</th>
                </tr>
              </thead>
              <tbody>
                {ranking.map((f) => (
                  <tr key={f.id}>
                    <td>
                      <strong>{f.nombre}</strong>
                      <div className="text-muted-foreground text-[11px] mt-0.5">
                        {f.sku ?? f.id} · {f.stock.toFixed(0)} uds. · costo {usdSiempre(f.costo)}
                        {f.esVentaPorPeso ? " · por peso" : ""}
                      </div>
                    </td>
                    <td>{usdSiempre(f.precio)}</td>
                    <td>
                      <span className={`badge ${f.margen.lte(0) ? "danger" : "neutral"}`}>
                        {f.margenPct.toFixed(1)} %
                      </span>
                    </td>
                    <td><strong>{usdSiempre(f.valorVenta)}</strong></td>
                  </tr>
                ))}
                {ranking.length === 0 && (
                  <tr><td colSpan={4} className="text-muted-foreground">Sin productos para valorar.</td></tr>
                )}
              </tbody>
            </table>
          </div>
          <p className="inv-nota">Muestra de hasta 100 productos. El agregado superior cubre todo el catálogo activo.</p>
        </section>

        <section className="panel">
          <TituloPanel>Distribución por categoría</TituloPanel>
          {porCategoria.length === 0 ? (
            <div className="inv-nota">Aún no hay categorías con existencias.</div>
          ) : (
            <div className="inv-bars">
              {porCategoria.map((c) => (
                <div className="inv-bar" key={c.nombre}>
                  <div className="inv-bar-top">
                    <span>{c.nombre}</span>
                    <strong>{usdSiempre(c.valor)}</strong>
                  </div>
                  <div className="inv-bar-track">
                    <div
                      className="inv-bar-fill"
                      style={{ width: `${Math.max(2, c.valor.div(maxCategoria).mul(100).toNumber())}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
          <p className="inv-nota">Concentración del valor de venta del inventario por familia de productos.</p>
        </section>
      </div>

      <section className="panel">
        <TituloPanel>Alertas de pricing y capacidad de venta</TituloPanel>
        <div className="detail-values">
          <div><span>Productos con IVA configurado</span><strong>{alertas?.conIva.length ?? 0}</strong></div>
          <div><span>Costo mayor al precio real</span><strong>{alertas?.costoMayorAVenta.length ?? 0}</strong></div>
          <div><span>Sin margen en la muestra</span><strong>{sinMargen.length}</strong></div>
          <div>
            <span>Capacidad de facturación</span>
            <strong>{metricas ? usdSiempre(metricas.valorTotalVenta) : "—"}</strong>
          </div>
        </div>
        {sinMargen.length > 0 && (
          <p className="inv-nota">
            Revisa el precio de: {sinMargen.slice(0, 5).map((f) => f.nombre).join(", ")}
            {sinMargen.length > 5 ? ` y ${sinMargen.length - 5} más` : ""}.
          </p>
        )}
        <p className="inv-nota">
          «Capacidad de facturación» es el valor de venta de todo el stock disponible antes de agotarlo.
          La ganancia ya realizada en Reportes usa el costo histórico congelado al emitir la factura:
          editar el costo hoy no reescribe ventas pasadas.
        </p>
      </section>
    </>
  );
}

/* ── 2. Punto de reorden y reposición ──────────────────────────────────── */

function Reposicion() {
  const queryClient = useQueryClient();
  const [meta, setMeta] = useState(2);
  const [entradas, setEntradas] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { data: metricas } = useQuery({
    queryKey: qk.metricas(),
    queryFn: () => API.getProductoMetricas(),
  });
  const { data: lista, isLoading, error: listaError } = useQuery({
    queryKey: qk.productos(REPOSICION_PARAMS),
    queryFn: () => API.getProductos(REPOSICION_PARAMS),
  });

  const filas = useMemo(
    () =>
      (lista?.data ?? []).map((p) => {
        const actual = new Decimal(String(p.stockActual ?? 0));
        const minimo = new Decimal(String(p.stockMinimo ?? 0));
        const objetivo = minimo.mul(meta);
        const sugerido = Decimal.max(0, objetivo.minus(actual));
        return { p, actual, minimo, objetivo, sugerido };
      }),
    [lista, meta],
  );

  const registrarEntrada = async (id: string, nombre: string, sugerido: Decimal) => {
    const texto = (entradas[id] ?? "").trim();
    const cantidad = texto === "" ? sugerido : new Decimal(texto);
    if (!cantidad.isFinite() || cantidad.lte(0)) {
      setError("La entrada debe ser un número mayor que cero.");
      return;
    }
    setEnviando(id);
    setError(null);
    setMensaje(null);
    try {
      await API.ajustarStock(id, { cantidad: cantidad.toFixed(4), operacion: "add" });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["productos"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["movimientos"] }),
      ]);
      setEntradas((prev) => ({ ...prev, [id]: "" }));
      setMensaje(`Entrada de ${cantidad.toFixed(2)} uds. registrada para ${nombre}.`);
    } catch (err) {
      setError((err as ApiError).message || "No se pudo registrar la entrada.");
    } finally {
      setEnviando(null);
    }
  };

  if (listaError) return <ErrorCarga error={listaError} />;

  return (
    <>
      <div className="stats-grid">
        <MiniStat label="Productos a reponer" value={String(metricas?.productosPorReponer ?? 0)} foot="Con stock por debajo del mínimo" />
        <MiniStat label="Agotados" value={String(metricas?.productosSinStock ?? 0)} foot="Sin existencias para vender" />
        <MiniStat label="Stock negativo" value={String(metricas?.productosStockNegativo ?? 0)} foot="Requiere corrección inmediata" />
        <MiniStat
          label="Mercancía inactiva"
          value={metricas ? usdSiempre(metricas.valorInactivos) : "—"}
          foot={`${metricas?.productosInactivosConStock ?? 0} productos desactivados con stock`}
        />
      </div>

      <section className="panel">
        <div className="toolbar">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold m-0">Sugerencia de reposición</h2>
            <p className="text-xs text-muted-foreground m-0">
              Punto de reorden: stock actual ≤ stock mínimo. La sugerencia lleva la existencia hasta
              el múltiplo del mínimo seleccionado.
            </p>
          </div>
          <div className="filter-group">
            <label className="text-xs text-muted-foreground" htmlFor="inv-meta">Meta</label>
            <select
              id="inv-meta"
              className="select-control"
              value={meta}
              onChange={(e) => setMeta(Number(e.target.value))}
            >
              <option value={2}>2× el mínimo</option>
              <option value={3}>3× el mínimo</option>
              <option value={4}>4× el mínimo</option>
            </select>
          </div>
        </div>

        {mensaje && <div className="notice"><Info size={15} className="shrink-0" /><span>{mensaje}</span></div>}
        {error && <div className="notice" role="alert"><Info size={15} className="shrink-0" /><span>{error}</span></div>}

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Producto</th>
                <th>Stock actual</th>
                <th>Mínimo</th>
                <th>Objetivo</th>
                <th>Sugerido</th>
                <th>Estado</th>
                <th>Registrar entrada</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr><td colSpan={7} className="text-muted-foreground">Cargando productos a reponer…</td></tr>
              ) : (
                filas.map(({ p, actual, minimo, objetivo, sugerido }) => (
                  <tr key={p.id}>
                    <td>
                      <strong>{p.nombre}</strong>
                      <div className="text-muted-foreground text-[11px] mt-0.5">{p.sku ?? p.id} · {p.categoria ?? "General"}</div>
                    </td>
                    <td>{actual.toFixed(0)} uds.</td>
                    <td>{minimo.toFixed(0)}</td>
                    <td>{objetivo.toFixed(0)}</td>
                    <td><strong>{sugerido.toFixed(0)} uds.</strong></td>
                    <td>
                      <span className={`badge ${actual.lte(0) ? "danger" : "warning"}`}>
                        {actual.lte(0) ? "Agotado" : "Stock bajo"}
                      </span>
                    </td>
                    <td>
                      <div className="inv-inline">
                        <Input
                          className="inv-num"
                          type="number"
                          min="0"
                          step="1"
                          aria-label={`Entrada para ${p.nombre}`}
                          placeholder={sugerido.toFixed(0)}
                          value={entradas[p.id] ?? ""}
                          onChange={(e) => setEntradas((prev) => ({ ...prev, [p.id]: e.target.value }))}
                        />
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={enviando === p.id}
                          onClick={() => void registrarEntrada(p.id, p.nombre, sugerido)}
                        >
                          {enviando === p.id ? "Guardando…" : "Registrar"}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
              {!isLoading && filas.length === 0 && (
                <tr><td colSpan={7} className="text-muted-foreground">Todo el inventario está por encima de su punto de reorden.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="inv-nota">
          Cada entrada queda registrada en el historial de movimientos y en la bitácora de auditoría.
        </p>
      </section>
    </>
  );
}

/* ── 3. Conteo físico (cíclico) ────────────────────────────────────────── */

function Conteo() {
  const queryClient = useQueryClient();
  const [busqueda, setBusqueda] = useState("");
  const [conteos, setConteos] = useState<Record<string, string>>({});
  const [aplicando, setAplicando] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { data, isLoading, error: listaError } = useQuery({
    // Misma clave canónica que Valoración: una sola petición, y el filtro del
    // conteo se aplica en memoria (antes se disparaba un GET por cada tecla).
    queryKey: qk.productos(CATALOGO_LOCAL),
    queryFn: () => API.getProductos(CATALOGO_LOCAL),
  });

  const filas = useMemo(() => {
    const termino = busqueda.trim().toLowerCase();
    const productos = (data?.data ?? []).filter((p) =>
      termino
        ? [p.nombre, p.sku, p.categoria, p.descripcion]
            .map((v) => String(v ?? "").toLowerCase())
            .some((v) => v.includes(termino))
        : true,
    );
    return productos.map((p) => {
      const sistema = new Decimal(String(p.stockActual ?? 0));
      const texto = conteos[p.id];
      const valido = texto !== undefined && texto.trim() !== "" && Number.isFinite(Number(texto));
      const fisico = valido ? new Decimal(texto) : null;
      const diferencia = fisico ? fisico.minus(sistema) : null;
      const costo = new Decimal(String(p.costoCompra ?? "0"));
      return {
        p,
        sistema,
        fisico,
        diferencia,
        valorDiferencia: diferencia ? diferencia.mul(costo) : null,
      };
    });
  }, [data, conteos, busqueda]);
  const pendientes = filas.filter((f) => f.diferencia !== null && !f.diferencia!.isZero());

  const aplicar = async () => {
    const invalido = pendientes.find((f) => f.fisico!.lt(0));
    if (invalido) {
      setError(`El conteo de ${invalido.p.nombre} no puede ser negativo.`);
      return;
    }
    setAplicando(true);
    setError(null);
    setMensaje(null);
    try {
      for (const f of pendientes) {
        await API.ajustarStock(f.p.id, { cantidad: f.fisico!.toFixed(4), operacion: "set" });
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["productos"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["movimientos"] }),
      ]);
      setConteos({});
      setMensaje(`Se aplicaron ${pendientes.length} ajustes de inventario.`);
    } catch (err) {
      setError((err as ApiError).message || "No se pudieron aplicar los ajustes.");
    } finally {
      setAplicando(false);
    }
  };

  if (listaError) return <ErrorCarga error={listaError} />;

  return (
    <>
      <section className="panel">
        <div className="toolbar">
          <div className="search-field">
            <Search />
            <Input
              aria-label="Buscar producto para conteo"
              placeholder="Filtra por nombre, SKU o categoría…"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
          </div>
          <div className="filter-group">
            <span className="text-xs text-muted-foreground">
              {pendientes.length} diferencia{pendientes.length === 1 ? "" : "s"} pendiente{pendientes.length === 1 ? "" : "s"}
            </span>
            <Button size="sm" disabled={aplicando || pendientes.length === 0} onClick={() => void aplicar()}>
              <ClipboardList size={14} />
              {aplicando ? "Aplicando…" : `Aplicar ${pendientes.length} ajustes`}
            </Button>
          </div>
        </div>

        {mensaje && <div className="notice"><Info size={15} className="shrink-0" /><span>{mensaje}</span></div>}
        {error && <div className="notice" role="alert"><Info size={15} className="shrink-0" /><span>{error}</span></div>}
        <Aviso>
          Escribe el conteo físico y revisa la diferencia antes de aplicar. «Aplicar» fija el stock
          del sistema al valor contado mediante ajustes registrados en la bitácora; no hay conteos
          guardados en el navegador.
        </Aviso>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Producto</th>
                <th>Stock en sistema</th>
                <th>Conteo físico</th>
                <th>Diferencia</th>
                <th>Valor al costo</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr><td colSpan={5} className="text-muted-foreground">Cargando productos…</td></tr>
              ) : (
                filas.map(({ p, sistema, fisico, diferencia, valorDiferencia }) => (
                  <tr key={p.id}>
                    <td>
                      <strong>{p.nombre}</strong>
                      <div className="text-muted-foreground text-[11px] mt-0.5">{p.sku ?? p.id}</div>
                    </td>
                    <td>{sistema.toFixed(2)} uds.</td>
                    <td>
                      <Input
                        className="inv-num"
                        type="number"
                        min="0"
                        step="any"
                        aria-label={`Conteo físico de ${p.nombre}`}
                        placeholder={sistema.toFixed(0)}
                        value={conteos[p.id] ?? ""}
                        onChange={(e) => setConteos((prev) => ({ ...prev, [p.id]: e.target.value }))}
                      />
                    </td>
                    <td>
                      {diferencia === null ? (
                        <span className="text-muted-foreground">—</span>
                      ) : (
                        <strong className={diferencia.isZero() ? "" : diferencia.gt(0) ? "" : "text-destructive"}>
                          {diferencia.gt(0) ? "+" : ""}{diferencia.toFixed(2)} uds.
                        </strong>
                      )}
                    </td>
                    <td>{valorDiferencia ? usdSiempre(valorDiferencia) : "—"}</td>
                  </tr>
                ))
              )}
              {!isLoading && filas.length === 0 && (
                <tr><td colSpan={5} className="text-muted-foreground">No hay productos para contar con este filtro.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="inv-nota">
          El conteo cubre hasta 100 productos por búsqueda; usa el filtro para recorrer el catálogo por
          zonas o familias. La diferencia se valora al costo de compra actual, no al precio de venta.
        </p>
      </section>
    </>
  );
}

/* ── 4. Historial de movimientos dentro de Inventario ──────────────────── */

function Movimientos() {
  const [page, setPage] = useState(1);
  const [tipo, setTipo] = useState("");
  const { data, isLoading, error } = useQuery({
    queryKey: qk.movimientos({ page: String(page), limit: "20", ...(tipo ? { tipo } : {}) }),
    queryFn: () => API.getMovimientos({ page: String(page), limit: "20", ...(tipo ? { tipo } : {}) }),
  });
  const movimientos = data?.data ?? [];
  const total = Number(data?.total ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / 20));
  const claseTipo = (t: string) => (t === "SALIDA" ? "danger" : t === "ENTRADA" ? "neutral" : "warning");

  if (error) return <ErrorCarga error={error} />;

  return (
    <section className="panel">
      <div className="toolbar">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold m-0">Trazabilidad de stock</h2>
          <p className="text-xs text-muted-foreground m-0">Entradas, salidas por venta y ajustes registrados por el servidor.</p>
        </div>
        <div className="filter-group">
          <select
            className="select-control"
            aria-label="Tipo de movimiento"
            value={tipo}
            onChange={(e) => { setTipo(e.target.value); setPage(1); }}
          >
            <option value="">Todos los tipos</option>
            <option value="ENTRADA">Entradas</option>
            <option value="SALIDA">Salidas</option>
            <option value="AJUSTE">Ajustes</option>
          </select>
        </div>
      </div>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Tipo</th>
              <th>Producto</th>
              <th>Cantidad</th>
              <th>Stock</th>
              <th>Detalle</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr><td colSpan={6} className="text-muted-foreground">Cargando movimientos…</td></tr>
            ) : (
              movimientos.map((m) => (
                <tr key={m.id}>
                  <td>{new Date(m.fecha).toLocaleString("es-VE")}</td>
                  <td><span className={`badge ${claseTipo(m.tipo)}`}>{m.tipo}</span></td>
                  <td>{m.productoNombre ?? "—"}</td>
                  <td>{m.cantidad != null ? `${m.cantidad} ${m.unidadMedida ?? ""}`.trim() : "—"}</td>
                  <td>
                    {m.stockAnterior != null && m.stockNuevo != null
                      ? `${m.stockAnterior} → ${m.stockNuevo}`
                      : "—"}
                  </td>
                  <td className="text-muted-foreground">{m.descripcion}</td>
                </tr>
              ))
            )}
            {!isLoading && movimientos.length === 0 && (
              <tr><td colSpan={6} className="text-muted-foreground">Sin movimientos para este filtro.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="table-footer">
        <span>{total} movimientos · Página {page} de {totalPages}</span>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Anterior</Button>
          <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Siguiente</Button>
          <Button variant="ghost" size="sm" asChild>
            <Link to="/movimientos">Historial completo <ArrowRight size={13} /></Link>
          </Button>
        </div>
      </div>
    </section>
  );
}

/* ── 5. Salud de datos / integridad ────────────────────────────────────── */

const ETIQUETA_ESTADO: Record<string, string> = {
  ok: "Saludable",
  advertencia: "Con advertencias",
  atencion: "Requiere atención",
  critico: "Crítico",
};

function claseSeveridad(s: string): string {
  if (s === "critica") return "danger";
  if (s === "alta") return "warning";
  return "neutral";
}

function Integridad() {
  const { data, isLoading, error } = useQuery({
    queryKey: qk.integridad(),
    queryFn: () => API.getProductoIntegridad(),
  });
  const { data: alertas } = useQuery({
    queryKey: qk.alertas(),
    queryFn: () => API.getProductoAlertas(),
  });
  const { data: metricas } = useQuery({
    queryKey: qk.metricas(),
    queryFn: () => API.getProductoMetricas(),
  });
  const resumen = data?.resumen;

  if (error) return <ErrorCarga error={error} />;

  return (
    <>
      <div className="stats-grid">
        <MiniStat
          label="Estado general"
          value={ETIQUETA_ESTADO[resumen?.estadoGeneral ?? ""] ?? (resumen?.estadoGeneral || "—")}
          foot={`${resumen?.productosActivos ?? 0} productos activos de ${resumen?.totalProductos ?? 0}`}
        />
        <MiniStat label="Alertas totales" value={String(resumen?.totalAlertas ?? 0)} foot="Sobre el catálogo activo" />
        <MiniStat label="Críticas" value={String(resumen?.porSeveridad?.critica ?? 0)} foot="Bloquean ventas o cuadratura" />
        <MiniStat label="Altas" value={String(resumen?.porSeveridad?.alta ?? 0)} foot="Afectan márgenes o pesos" />
      </div>

      <section className="panel">
        <TituloPanel>Validaciones del catálogo</TituloPanel>
        {isLoading ? (
          <div className="inv-nota">Analizando el inventario…</div>
        ) : (
          (data?.validaciones ?? []).map((v) => (
            <details className="inv-detalle" key={v.codigo}>
              <summary>
                <span className={`badge ${claseSeveridad(v.severidad)}`}>{v.severidad}</span>
                <strong>{v.titulo}</strong>
                <span className="stat-value" style={{ fontSize: 15 }}>{v.cantidad}</span>
              </summary>
              <p>{v.descripcion}</p>
              {v.datos.length > 0 && (
                <ul>
                  {v.datos.slice(0, 5).map((d, i) => (
                    <li key={i}>{String(d["nombre"] ?? d["sku"] ?? d["id"] ?? "Producto")}</li>
                  ))}
                  {v.datos.length > 5 && <li>y {v.datos.length - 5} más…</li>}
                </ul>
              )}
            </details>
          ))
        )}
        <div className="detail-values mt-2">
          <div><span>Productos con IVA</span><strong>{alertas?.conIva.length ?? 0}</strong></div>
          <div><span>Costo superior al precio real</span><strong>{alertas?.costoMayorAVenta.length ?? 0}</strong></div>
          <div><span>Agotados</span><strong>{metricas?.productosSinStock ?? 0}</strong></div>
          <div><span>Valor de mercancía inactiva</span><strong>{metricas ? usdSiempre(metricas.valorInactivos) : "—"}</strong></div>
        </div>
        <p className="inv-nota">
          La salud de datos detecta SKU duplicados, precios en cero, costo mayor a venta, stock
          negativo, productos sin unidad de medida y venta por peso sin precio por kilo. Corregirlos
          evita errores de facturación y reportes de ganancia inflados.
        </p>
      </section>
    </>
  );
}
