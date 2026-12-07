import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  Search,
  Truck,
  ArrowDownUp,
  UserCircle2,
  ArrowRight,
  Info,
  Package,
  Scale,
  Check,
  TrendingDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Heading, Empty, Stat } from "./ui";
import { usd, usdSiempre } from "./money";
import { moduleNames } from "./data";
import { useRole } from "./roles";
import { useAuth } from "@/lib/auth";
import {
  API,
  type ApiError,
  type ProductoProveedorOferta,
  type Proveedor,
} from "@/lib/api";
import { InicioPage } from "./inicio";

export function HomePage() {
  return <InicioPage />;
}

const UNIDADES_COMPRA = [
  "UNIDAD",
  "CAJA",
  "BULTO",
  "PAQUETE",
  "SACO",
  "DOCENA",
  "KILOGRAMO",
  "GRAMO",
  "LITRO",
] as const;

const ESTADO_INICIAL_VINCULO = {
  modo: "existente" as "existente" | "nuevo",
  productoId: "",
  costoUnitario: "",
  moneda: "USD" as "USD" | "VES",
  unidadCompra: "UNIDAD",
  factorConversion: "1",
  skuProveedor: "",
  tiempoEntregaDias: "",
  esPrincipal: true,
  actualizarCostoInventario: true,
  nuevoNombre: "",
  nuevoSku: "",
  nuevoPrecioVenta: "",
  nuevoStockActual: "0",
  nuevoCategoria: "General",
  nuevoEsPeso: false,
  nuevoPrecioPorKilo: "",
};

export function SuppliersPage() {
  const [tab, setTab] = useState<"Directorio" | "Comparador">("Directorio");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [compQuery, setCompQuery] = useState("");
  const [soloMultiples, setSoloMultiples] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editando, setEditando] = useState<Proveedor>();
  const [form, setForm] = useState({
    nombre: "",
    rif: "",
    contacto: "",
    telefono: "",
    email: "",
    categoria: "General",
    notas: "",
  });

  const [proveedorProductos, setProveedorProductos] = useState<Proveedor | null>(null);
  const [vinculoFormOpen, setVinculoFormOpen] = useState(false);
  const [editandoVinculo, setEditandoVinculo] = useState<ProductoProveedorOferta | null>(null);
  const [vForm, setVForm] = useState(ESTADO_INICIAL_VINCULO);

  const [error, setError] = useState<string | null>(null);
  const [vinculoError, setVinculoError] = useState<string | null>(null);
  const [compMensaje, setCompMensaje] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const queryClient = useQueryClient();

  const params: Record<string, string> = { page: String(page), limit: "25" };
  if (query.trim()) params["q"] = query.trim();

  const { data, isLoading, error: listError } = useQuery({
    queryKey: ["proveedores", params],
    queryFn: () => API.getProveedores(params),
  });

  const compParams: Record<string, string> = {};
  if (compQuery.trim()) compParams["q"] = compQuery.trim();
  if (soloMultiples) compParams["soloConMultiples"] = "true";

  const { data: comparacionData, isLoading: cargandoComp } = useQuery({
    queryKey: ["proveedores", "comparar", compParams],
    queryFn: () => API.compararPreciosProveedores(compParams),
    enabled: tab === "Comparador",
  });

  const { data: provProductosData, isLoading: cargandoProvProductos } = useQuery({
    queryKey: ["proveedores", proveedorProductos?.id ?? "ninguno", "productos"],
    queryFn: () => API.getProveedorProductos(proveedorProductos!.id),
    enabled: !!proveedorProductos,
  });

  const { data: catalogoInventario } = useQuery({
    queryKey: ["productos", "selector-proveedores"],
    queryFn: () => API.getProductos({ limit: "100" }),
    enabled: !!proveedorProductos && vinculoFormOpen,
  });

  const proveedores = data?.data ?? [];
  const total = Number(data?.total ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / Number(data?.limit ?? 25)));

  const invalidarTodo = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["proveedores"] }),
      queryClient.invalidateQueries({ queryKey: ["productos"] }),
      queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
    ]);
  };

  const abrirCrear = () => {
    setEditando(undefined);
    setForm({
      nombre: "",
      rif: "",
      contacto: "",
      telefono: "",
      email: "",
      categoria: "General",
      notas: "",
    });
    setError(null);
    setFormOpen(true);
  };

  const abrirEditar = (p: Proveedor) => {
    setEditando(p);
    setForm({
      nombre: p.nombre,
      rif: p.rif ?? "",
      contacto: p.contacto ?? "",
      telefono: p.telefono ?? "",
      email: p.email ?? "",
      categoria: p.categoria ?? "General",
      notas: p.notas ?? "",
    });
    setError(null);
    setFormOpen(true);
  };

  const guardar = async () => {
    if (!form.nombre.trim()) {
      setError("El nombre del proveedor es obligatorio.");
      return;
    }
    setSending(true);
    setError(null);
    try {
      const body = {
        nombre: form.nombre.trim(),
        rif: form.rif.trim(),
        contacto: form.contacto.trim(),
        telefono: form.telefono.trim(),
        email: form.email.trim(),
        categoria: form.categoria.trim() || "General",
        notas: form.notas.trim(),
      };
      if (editando) await API.editarProveedor(editando.id, { ...body, activo: true });
      else await API.crearProveedor(body);
      await invalidarTodo();
      setFormOpen(false);
    } catch (err) {
      setError((err as ApiError).message || "No se pudo guardar el proveedor.");
    } finally {
      setSending(false);
    }
  };

  const eliminar = async (p: Proveedor) => {
    if (!window.confirm(`¿Eliminar el proveedor "${p.nombre}"?`)) return;
    try {
      await API.eliminarProveedor(p.id);
      await invalidarTodo();
    } catch (err) {
      setError((err as ApiError).message || "No se pudo eliminar el proveedor.");
    }
  };

  const abrirProductosProveedor = (p: Proveedor) => {
    setProveedorProductos(p);
    setVinculoFormOpen(false);
    setEditandoVinculo(null);
    setVinculoError(null);
    setVForm(ESTADO_INICIAL_VINCULO);
  };

  const abrirEnlazarNuevo = () => {
    setEditandoVinculo(null);
    setVinculoError(null);
    setVForm(ESTADO_INICIAL_VINCULO);
    setVinculoFormOpen(true);
  };

  const abrirEditarVinculo = (oferta: ProductoProveedorOferta) => {
    setEditandoVinculo(oferta);
    setVinculoError(null);
    setVForm({
      ...ESTADO_INICIAL_VINCULO,
      modo: "existente",
      productoId: oferta.productoId,
      costoUnitario: oferta.costoUnitario,
      moneda: oferta.moneda === "VES" ? "VES" : "USD",
      unidadCompra: oferta.unidadCompra || "UNIDAD",
      factorConversion: String(Number(oferta.factorConversion || 1)),
      skuProveedor: oferta.skuProveedor ?? "",
      tiempoEntregaDias: oferta.tiempoEntregaDias != null ? String(oferta.tiempoEntregaDias) : "",
      esPrincipal: oferta.esPrincipal,
      actualizarCostoInventario: oferta.esPrincipal,
    });
    setVinculoFormOpen(true);
  };

  const guardarVinculo = async () => {
    if (!proveedorProductos) return;
    if (vForm.costoUnitario.trim() === "" || Number(vForm.costoUnitario) < 0) {
      setVinculoError("Indica un costo de compra válido.");
      return;
    }
    if (Number(vForm.factorConversion) <= 0) {
      setVinculoError("El factor de conversión debe ser mayor a 0.");
      return;
    }

    setSending(true);
    setVinculoError(null);
    try {
      if (editandoVinculo) {
        await API.editarProveedorProducto(proveedorProductos.id, editandoVinculo.productoId, {
          costoUnitario: Number(vForm.costoUnitario),
          moneda: vForm.moneda,
          unidadCompra: vForm.unidadCompra,
          factorConversion: Number(vForm.factorConversion || 1),
          skuProveedor: vForm.skuProveedor.trim() || undefined,
          tiempoEntregaDias: vForm.tiempoEntregaDias ? Number(vForm.tiempoEntregaDias) : null,
          esPrincipal: vForm.esPrincipal,
          actualizarCostoInventario: vForm.actualizarCostoInventario,
        });
      } else if (vForm.modo === "nuevo") {
        if (!vForm.nuevoNombre.trim() || Number(vForm.nuevoPrecioVenta) <= 0) {
          setVinculoError("El nombre y precio de venta mayor a 0 son obligatorios.");
          setSending(false);
          return;
        }
        await API.guardarProveedorProducto(proveedorProductos.id, {
          costoUnitario: Number(vForm.costoUnitario),
          moneda: vForm.moneda,
          unidadCompra: vForm.unidadCompra,
          factorConversion: Number(vForm.factorConversion || 1),
          skuProveedor: vForm.skuProveedor.trim() || undefined,
          tiempoEntregaDias: vForm.tiempoEntregaDias ? Number(vForm.tiempoEntregaDias) : null,
          esPrincipal: vForm.esPrincipal,
          actualizarCostoInventario: vForm.actualizarCostoInventario,
          nuevoProducto: {
            nombre: vForm.nuevoNombre.trim(),
            ...(vForm.nuevoSku.trim() ? { sku: vForm.nuevoSku.trim() } : {}),
            precioVenta: Number(vForm.nuevoPrecioVenta),
            stockActual: Number(vForm.nuevoStockActual || 0),
            categoria: vForm.nuevoCategoria.trim() || "General",
            esVentaPorPeso: vForm.nuevoEsPeso,
            unidadMedida: vForm.nuevoEsPeso ? "KILOGRAMO" : "UNIDAD",
            ...(vForm.nuevoEsPeso
              ? { precioPorKilo: Number(vForm.nuevoPrecioPorKilo || vForm.nuevoPrecioVenta) }
              : {}),
          },
        });
      } else {
        if (!vForm.productoId) {
          setVinculoError("Selecciona un producto de tu inventario.");
          setSending(false);
          return;
        }
        await API.guardarProveedorProducto(proveedorProductos.id, {
          productoId: vForm.productoId,
          costoUnitario: Number(vForm.costoUnitario),
          moneda: vForm.moneda,
          unidadCompra: vForm.unidadCompra,
          factorConversion: Number(vForm.factorConversion || 1),
          skuProveedor: vForm.skuProveedor.trim() || undefined,
          tiempoEntregaDias: vForm.tiempoEntregaDias ? Number(vForm.tiempoEntregaDias) : null,
          esPrincipal: vForm.esPrincipal,
          actualizarCostoInventario: vForm.actualizarCostoInventario,
        });
      }
      await invalidarTodo();
      setVinculoFormOpen(false);
      setEditandoVinculo(null);
    } catch (err) {
      setVinculoError((err as ApiError).message || "No se pudo guardar el producto del proveedor.");
    } finally {
      setSending(false);
    }
  };

  const quitarVinculo = async (oferta: ProductoProveedorOferta) => {
    if (!proveedorProductos) return;
    if (!window.confirm(`¿Desvincular "${oferta.producto?.nombre ?? "este producto"}" de ${proveedorProductos.nombre}?`)) {
      return;
    }
    try {
      await API.eliminarProveedorProducto(proveedorProductos.id, oferta.productoId);
      await invalidarTodo();
    } catch (err) {
      setVinculoError((err as ApiError).message || "No se pudo desvincular el producto.");
    }
  };

  const aplicarCostoEnInventario = async (proveedorId: string, productoId: string, etiqueta?: string) => {
    setCompMensaje(null);
    try {
      const actualizado = await API.aplicarCostoProveedor(proveedorId, productoId);
      await invalidarTodo();
      setCompMensaje(
        `Costo de ${etiqueta ?? actualizado.producto?.nombre ?? "producto"} actualizado en Inventario a ${usdSiempre(actualizado.costoUnitarioUSD)}.`,
      );
    } catch (err) {
      setVinculoError((err as ApiError).message || "No se pudo aplicar el costo al inventario.");
    }
  };

  return (
    <div className="modulo-proveedores">
      <Heading
        title="Proveedores"
        description="Registra tus proveedores, enlaza sus productos con Inventario y compara precios."
      >
        <Button onClick={abrirCrear}>
          <Plus />
          Nuevo proveedor
        </Button>
      </Heading>

      <div className="panel mb-5">
        <div className="tabs-row">
          {(["Directorio", "Comparador"] as const).map((t) => (
            <Button
              key={t}
              variant="ghost"
              className={tab === t ? "active" : ""}
              onClick={() => {
                setTab(t);
                setCompMensaje(null);
              }}
            >
              {t === "Directorio" ? "Directorio de proveedores" : "Comparador de precios"}
            </Button>
          ))}
        </div>
      </div>

      {tab === "Directorio" ? (
        listError ? (
          <div className="panel settings-content">
            <Empty
              title="No se pudieron cargar los proveedores"
              description={(listError as ApiError).message}
              icon={Truck}
            />
          </div>
        ) : (
          <section className="panel">
            <div className="toolbar">
              <div className="search-field">
                <Search />
                <Input
                  aria-label="Buscar proveedor"
                  placeholder="Buscar por nombre, contacto o RIF…"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(1);
                  }}
                />
              </div>
              <span className="text-xs text-muted-foreground">{total} proveedores</span>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Proveedor</th>
                    <th>Contacto</th>
                    <th>Teléfono</th>
                    <th>Productos</th>
                    <th>Categoría</th>
                    <th>Estado</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {isLoading ? (
                    <tr>
                      <td colSpan={7} className="text-muted-foreground">
                        Cargando proveedores…
                      </td>
                    </tr>
                  ) : proveedores.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="text-muted-foreground">
                        Sin proveedores para los filtros seleccionados.
                      </td>
                    </tr>
                  ) : (
                    proveedores.map((p) => {
                      const cantProductos = Number(p._count?.productos ?? 0);
                      return (
                        <tr key={p.id}>
                          <td>
                            <div className="customer-cell">
                              <span className="tiny-avatar">
                                {p.nombre
                                  .split(" ")
                                  .map((n) => n[0] ?? "")
                                  .join("")
                                  .slice(0, 2)
                                  .toUpperCase()}
                              </span>
                              <div>
                                <strong>{p.nombre}</strong>
                                {p.rif ? (
                                  <div className="text-muted-foreground text-[11px] mt-1">
                                    {p.rif}
                                  </div>
                                ) : null}
                              </div>
                            </div>
                          </td>
                          <td>{p.contacto ?? "—"}</td>
                          <td>{p.telefono ?? "—"}</td>
                          <td>
                            <span className="badge neutral">
                              {cantProductos} {cantProductos === 1 ? "producto" : "productos"}
                            </span>
                          </td>
                          <td>{p.categoria ?? "—"}</td>
                          <td>
                            {p.activo === false ? (
                              <span className="badge danger">
                                <span className="badge-dot" />
                                Inactivo
                              </span>
                            ) : (
                              <span className="badge">
                                <span className="badge-dot" />
                                Activo
                              </span>
                            )}
                          </td>
                          <td>
                            <div className="flex justify-end gap-1">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => abrirProductosProveedor(p)}
                              >
                                <Package size={14} />
                                Productos
                              </Button>
                              <Button variant="ghost" size="sm" onClick={() => abrirEditar(p)}>
                                Editar
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-destructive hover:text-destructive"
                                onClick={() => void eliminar(p)}
                              >
                                Eliminar
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            <div className="table-footer">
              <span>{total} proveedores</span>
              <div>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage(page - 1)}
                >
                  Anterior
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage(page + 1)}
                >
                  Siguiente
                </Button>
              </div>
            </div>
          </section>
        )
      ) : (
        <>
          <div className="stats-grid">
            <Stat
              label="Productos comparados"
              value={String(comparacionData?.resumen?.totalProductosComparados ?? 0)}
              icon={Package}
              foot="Con al menos un proveedor"
            />
            <Stat
              label="Con varios proveedores"
              value={String(comparacionData?.resumen?.productosConMultiples ?? 0)}
              icon={Scale}
              tone="info"
              foot="Comparación directa disponible"
            />
            <Stat
              label="Ahorro potencial"
              value={usd(comparacionData?.resumen?.ahorroPotencialTotalUSD ?? "0")}
              icon={TrendingDown}
              tone="warning"
              foot="Diferencia entre mayor y menor costo"
            />
            <Stat
              label="Tasa de referencia"
              value={`${String(comparacionData?.tasaCambio ?? 1)} Bs`}
              icon={Truck}
              tone="neutral"
              foot="Para ofertas en bolívares"
            />
          </div>

          {compMensaje ? (
            <div className="pos-success-notice mb-4" role="status">
              <span className="flex items-center gap-2">
                <Check size={15} />
                {compMensaje}
              </span>
              <Link to="/inventario" className="panel-link">
                Ver inventario
                <ArrowRight size={13} />
              </Link>
            </div>
          ) : null}

          <section className="panel">
            <div className="toolbar">
              <div className="search-field">
                <Search />
                <Input
                  aria-label="Buscar producto a comparar"
                  placeholder="Buscar por nombre o SKU…"
                  value={compQuery}
                  onChange={(e) => setCompQuery(e.target.value)}
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-muted-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={soloMultiples}
                  onChange={(e) => setSoloMultiples(e.target.checked)}
                  className="h-4 w-4"
                />
                Solo productos con 2 o más proveedores
              </label>
            </div>

            {cargandoComp ? (
              <div className="p-6 text-sm text-muted-foreground">Calculando comparación de precios…</div>
            ) : (comparacionData?.data ?? []).length === 0 ? (
              <Empty
                title="Sin productos para comparar"
                description="Enlaza productos a tus proveedores desde el Directorio para comparar costos en USD y Bs."
                icon={Scale}
              >
                <Button variant="outline" onClick={() => setTab("Directorio")}>
                  Ir al directorio
                </Button>
              </Empty>
            ) : (
              <div className="divide-y divide-border">
                {(comparacionData?.data ?? []).map((item) => (
                  <div className="p-5" key={item.producto.id}>
                    <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                      <div>
                        <strong className="text-sm">{item.producto.nombre}</strong>
                        <div className="text-xs text-muted-foreground mt-0.5">
                          SKU: {item.producto.sku} · Venta: {usd(item.producto.precioVenta)} · Costo actual en Inventario:{" "}
                          <strong>{usd(item.producto.costoCompra)}</strong>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {Number(item.ahorroUSD) > 0 ? (
                          <span className="badge">
                            Ahorro hasta {usdSiempre(item.ahorroUSD)} ({item.ahorroPct}%)
                          </span>
                        ) : null}
                        <span className="badge neutral">
                          {item.cantidadProveedores}{" "}
                          {item.cantidadProveedores === 1 ? "proveedor" : "proveedores"}
                        </span>
                      </div>
                    </div>

                    <div className="table-wrap border border-border rounded-lg">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Proveedor</th>
                            <th>Presentación</th>
                            <th>Costo oferta</th>
                            <th>Unit. USD</th>
                            <th>Margen est.</th>
                            <th>Comparación</th>
                            <th />
                          </tr>
                        </thead>
                        <tbody>
                          {item.ofertas.map((of) => (
                            <tr key={of.id}>
                              <td>
                                <strong>{of.proveedor?.nombre ?? "—"}</strong>
                                {of.skuProveedor ? (
                                  <div className="text-[11px] text-muted-foreground">
                                    Ref: {of.skuProveedor}
                                  </div>
                                ) : null}
                              </td>
                              <td>
                                {of.unidadCompra} (×{Number(of.factorConversion)})
                              </td>
                              <td>
                                {of.moneda === "VES"
                                  ? `Bs ${of.costoUnitario}`
                                  : usdSiempre(of.costoUnitario)}
                              </td>
                              <td>
                                <strong>{usdSiempre(of.costoUnitarioUSD)}</strong>
                              </td>
                              <td>{of.margenEstimadoPct}%</td>
                              <td>
                                <div className="flex flex-wrap gap-1">
                                  {of.esMejorPrecio ? (
                                    <span className="badge">
                                      <span className="badge-dot" />
                                      Mejor precio
                                    </span>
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
                                  variant={of.esMejorPrecio ? "default" : "outline"}
                                  size="sm"
                                  onClick={() =>
                                    void aplicarCostoEnInventario(
                                      of.proveedorId,
                                      of.productoId,
                                      item.producto.nombre,
                                    )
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
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editando ? "Editar proveedor" : "Nuevo proveedor"}</DialogTitle>
            <DialogDescription>Los datos se guardan en la empresa de tu sesión.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="form-field">
              <label htmlFor="prv-nombre">Nombre</label>
              <Input
                id="prv-nombre"
                value={form.nombre}
                onChange={(e) => setForm({ ...form, nombre: e.target.value })}
              />
            </div>
            <div className="detail-grid">
              <div className="form-field">
                <label htmlFor="prv-rif">RIF</label>
                <Input
                  id="prv-rif"
                  value={form.rif}
                  onChange={(e) => setForm({ ...form, rif: e.target.value })}
                />
              </div>
              <div className="form-field">
                <label htmlFor="prv-cat">Categoría</label>
                <Input
                  id="prv-cat"
                  value={form.categoria}
                  onChange={(e) => setForm({ ...form, categoria: e.target.value })}
                />
              </div>
            </div>
            <div className="detail-grid">
              <div className="form-field">
                <label htmlFor="prv-contacto">Contacto</label>
                <Input
                  id="prv-contacto"
                  value={form.contacto}
                  onChange={(e) => setForm({ ...form, contacto: e.target.value })}
                />
              </div>
              <div className="form-field">
                <label htmlFor="prv-tel">Teléfono</label>
                <Input
                  id="prv-tel"
                  value={form.telefono}
                  onChange={(e) => setForm({ ...form, telefono: e.target.value })}
                />
              </div>
            </div>
            <div className="form-field">
              <label htmlFor="prv-email">Correo</label>
              <Input
                id="prv-email"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div className="form-field">
              <label htmlFor="prv-notas">Notas</label>
              <Input
                id="prv-notas"
                value={form.notas}
                onChange={(e) => setForm({ ...form, notas: e.target.value })}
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
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={() => void guardar()} disabled={sending}>
              {sending ? "Guardando…" : "Guardar proveedor"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!proveedorProductos}
        onOpenChange={(v) => {
          if (!v) {
            setProveedorProductos(null);
            setVinculoFormOpen(false);
            setEditandoVinculo(null);
          }
        }}
      >
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Productos de {proveedorProductos?.nombre}</DialogTitle>
            <DialogDescription>
              Asocia productos existentes de Inventario o crea productos nuevos enlazados a este proveedor.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">
              Tasa actual: {String(provProductosData?.tasaCambio ?? 1)} Bs/USD
            </span>
            {!vinculoFormOpen ? (
              <Button size="sm" onClick={abrirEnlazarNuevo}>
                <Plus size={15} />
                Enlazar producto
              </Button>
            ) : null}
          </div>

          {vinculoFormOpen ? (
            <div className="pos-payment-box mt-2">
              <div className="flex items-center justify-between gap-2">
                <strong className="text-sm">
                  {editandoVinculo ? "Editar precio del proveedor" : "Enlazar producto con Inventario"}
                </strong>
                {!editandoVinculo ? (
                  <div className="flex gap-1">
                    <Button
                      type="button"
                      size="sm"
                      variant={vForm.modo === "existente" ? "default" : "outline"}
                      onClick={() => setVForm({ ...vForm, modo: "existente" })}
                    >
                      Existente en Inventario
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={vForm.modo === "nuevo" ? "default" : "outline"}
                      onClick={() => setVForm({ ...vForm, modo: "nuevo" })}
                    >
                      Crear nuevo en Inventario
                    </Button>
                  </div>
                ) : null}
              </div>

              {!editandoVinculo && vForm.modo === "existente" ? (
                <div className="form-field">
                  <label htmlFor="vinc-producto">Producto de Inventario</label>
                  <select
                    id="vinc-producto"
                    className="select-control w-full"
                    value={vForm.productoId}
                    onChange={(e) => setVForm({ ...vForm, productoId: e.target.value })}
                  >
                    <option value="">Selecciona un producto…</option>
                    {(catalogoInventario?.data ?? []).map((prod) => (
                      <option key={prod.id} value={prod.id}>
                        {prod.nombre} ({prod.sku ?? "—"}) · Venta {usd(String(prod.precioVenta))}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}

              {!editandoVinculo && vForm.modo === "nuevo" ? (
                <div className="detail-grid">
                  <div className="form-field">
                    <label htmlFor="vinc-nuevo-nombre">Nombre del producto *</label>
                    <Input
                      id="vinc-nuevo-nombre"
                      value={vForm.nuevoNombre}
                      onChange={(e) => setVForm({ ...vForm, nuevoNombre: e.target.value })}
                      placeholder="Ej. Harina P.A.N. 1 kg"
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="vinc-nuevo-sku">SKU (opcional)</label>
                    <Input
                      id="vinc-nuevo-sku"
                      value={vForm.nuevoSku}
                      onChange={(e) => setVForm({ ...vForm, nuevoSku: e.target.value })}
                      placeholder="Auto si queda vacío"
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="vinc-nuevo-venta">Precio venta USD *</label>
                    <Input
                      id="vinc-nuevo-venta"
                      type="number"
                      min="0"
                      step="0.01"
                      value={vForm.nuevoPrecioVenta}
                      onChange={(e) => setVForm({ ...vForm, nuevoPrecioVenta: e.target.value })}
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="vinc-nuevo-stock">Stock inicial</label>
                    <Input
                      id="vinc-nuevo-stock"
                      type="number"
                      min="0"
                      step="any"
                      value={vForm.nuevoStockActual}
                      onChange={(e) => setVForm({ ...vForm, nuevoStockActual: e.target.value })}
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="vinc-nuevo-cat">Categoría</label>
                    <Input
                      id="vinc-nuevo-cat"
                      value={vForm.nuevoCategoria}
                      onChange={(e) => setVForm({ ...vForm, nuevoCategoria: e.target.value })}
                    />
                  </div>
                  <div className="form-field">
                    <label className="flex items-center gap-2 mt-5">
                      <input
                        type="checkbox"
                        checked={vForm.nuevoEsPeso}
                        onChange={(e) => setVForm({ ...vForm, nuevoEsPeso: e.target.checked })}
                        className="h-4 w-4"
                      />
                      Venta por peso (kg)
                    </label>
                  </div>
                </div>
              ) : null}

              <div className="detail-grid">
                <div className="form-field">
                  <label htmlFor="vinc-costo">Costo de compra *</label>
                  <Input
                    id="vinc-costo"
                    type="number"
                    min="0"
                    step="0.01"
                    value={vForm.costoUnitario}
                    onChange={(e) => setVForm({ ...vForm, costoUnitario: e.target.value })}
                    placeholder="0.00"
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="vinc-moneda">Moneda del proveedor</label>
                  <select
                    id="vinc-moneda"
                    className="select-control w-full"
                    value={vForm.moneda}
                    onChange={(e) =>
                      setVForm({ ...vForm, moneda: e.target.value as "USD" | "VES" })
                    }
                  >
                    <option value="USD">USD ($)</option>
                    <option value="VES">Bolívares (VES)</option>
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="vinc-unidad">Presentación de compra</label>
                  <select
                    id="vinc-unidad"
                    className="select-control w-full"
                    value={vForm.unidadCompra}
                    onChange={(e) => setVForm({ ...vForm, unidadCompra: e.target.value })}
                  >
                    {UNIDADES_COMPRA.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="vinc-factor">Unidades por presentación</label>
                  <Input
                    id="vinc-factor"
                    type="number"
                    min="0.0001"
                    step="any"
                    value={vForm.factorConversion}
                    onChange={(e) => setVForm({ ...vForm, factorConversion: e.target.value })}
                    placeholder="1"
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="vinc-sku">Código del proveedor (opcional)</label>
                  <Input
                    id="vinc-sku"
                    value={vForm.skuProveedor}
                    onChange={(e) => setVForm({ ...vForm, skuProveedor: e.target.value })}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="vinc-entrega">Días de entrega (opcional)</label>
                  <Input
                    id="vinc-entrega"
                    type="number"
                    min="0"
                    step="1"
                    value={vForm.tiempoEntregaDias}
                    onChange={(e) => setVForm({ ...vForm, tiempoEntregaDias: e.target.value })}
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-4 text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={vForm.esPrincipal}
                    onChange={(e) =>
                      setVForm({
                        ...vForm,
                        esPrincipal: e.target.checked,
                        actualizarCostoInventario: e.target.checked
                          ? true
                          : vForm.actualizarCostoInventario,
                      })
                    }
                    className="h-4 w-4"
                  />
                  Proveedor principal
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={vForm.actualizarCostoInventario}
                    onChange={(e) =>
                      setVForm({ ...vForm, actualizarCostoInventario: e.target.checked })
                    }
                    className="h-4 w-4"
                  />
                  Actualizar costo en Inventario
                </label>
              </div>

              {vinculoError ? (
                <div className="notice" role="alert">
                  <Info size={15} className="shrink-0" />
                  <span>{vinculoError}</span>
                </div>
              ) : null}

              <div className="form-actions mt-1">
                <Button
                  variant="outline"
                  onClick={() => {
                    setVinculoFormOpen(false);
                    setEditandoVinculo(null);
                    setVinculoError(null);
                  }}
                >
                  Cancelar
                </Button>
                <Button onClick={() => void guardarVinculo()} disabled={sending}>
                  {sending ? "Guardando…" : "Guardar enlace"}
                </Button>
              </div>
            </div>
          ) : null}

          {compMensaje ? (
            <div className="pos-success-notice" role="status">
              <span>{compMensaje}</span>
            </div>
          ) : null}

          <div className="table-wrap border border-border rounded-lg mt-2">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Producto</th>
                  <th>Presentación</th>
                  <th>Costo</th>
                  <th>Unit. USD</th>
                  <th>Stock Inv.</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {cargandoProvProductos ? (
                  <tr>
                    <td colSpan={6} className="text-muted-foreground">
                      Cargando productos del proveedor…
                    </td>
                  </tr>
                ) : (provProductosData?.data ?? []).length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-muted-foreground">
                      Este proveedor aún no tiene productos enlazados.
                    </td>
                  </tr>
                ) : (
                  (provProductosData?.data ?? []).map((of) => (
                    <tr key={of.id}>
                      <td>
                        <strong>{of.producto?.nombre ?? "—"}</strong>
                        <div className="text-[11px] text-muted-foreground">
                          {of.producto?.sku}
                          {of.skuProveedor ? ` · Cód. prov: ${of.skuProveedor}` : ""}
                        </div>
                      </td>
                      <td>
                        {of.unidadCompra} (×{Number(of.factorConversion)})
                      </td>
                      <td>
                        {of.moneda === "VES" ? `Bs ${of.costoUnitario}` : usdSiempre(of.costoUnitario)}
                      </td>
                      <td>
                        <strong>{usdSiempre(of.costoUnitarioUSD)}</strong>
                        {of.esPrincipal ? (
                          <div className="mt-0.5">
                            <span className="badge">Principal</span>
                          </div>
                        ) : null}
                      </td>
                      <td>{of.producto?.stockActual ?? "0"}</td>
                      <td>
                        <div className="flex justify-end gap-1">
                          {!of.esPrincipal ? (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                void aplicarCostoEnInventario(
                                  of.proveedorId,
                                  of.productoId,
                                  of.producto?.nombre,
                                )
                              }
                            >
                              Usar costo
                            </Button>
                          ) : null}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => abrirEditarVinculo(of)}
                          >
                            Editar
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-destructive hover:text-destructive"
                            onClick={() => void quitarVinculo(of)}
                          >
                            Quitar
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
export function MovementsPage() {
  const params: Record<string, string> = { page: "1", limit: "50" };
  const { data, isLoading, error } = useQuery({
    queryKey: ["movimientos", params],
    queryFn: () => API.getMovimientos(params),
  });
  const movimientos = data?.data ?? [];
  const total = Number(data?.total ?? 0);
  const claseTipo = (tipo: string) =>
    tipo === "SALIDA" ? "danger" : tipo === "ENTRADA" ? "neutral" : "warning";

  return (
    <div className="modulo-movimientos">
      <Heading title="Movimientos de inventario" description="Entradas, salidas y ajustes de stock en WindyTech POS." />
      <section className="panel">
        {error ? (
          <Empty title="No se pudo cargar el historial" description={(error as ApiError).message} icon={ArrowDownUp} />
        ) : isLoading ? (
          <Empty title="Cargando movimientos…" description="Consultando el historial de stock." icon={ArrowDownUp} />
        ) : movimientos.length === 0 ? (
          <Empty
            title="Sin movimientos registrados"
            description="Las entradas, salidas y ajustes de stock aparecerán aquí."
            icon={ArrowDownUp}
          >
            <Button variant="outline" asChild>
              <Link to="/inventario">Ir a inventario</Link>
            </Button>
          </Empty>
        ) : (
          <>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Tipo</th>
                    <th>Producto</th>
                    <th className="text-right">Cantidad</th>
                    <th>Referencia</th>
                    <th>Detalle</th>
                  </tr>
                </thead>
                <tbody>
                  {movimientos.map((m) => (
                    <tr key={m.id}>
                      <td>{new Date(m.fecha).toLocaleString("es-VE")}</td>
                      <td>
                        <span className={`badge ${claseTipo(m.tipo)}`}>
                          <span className="badge-dot" />
                          {m.tipo}
                        </span>
                      </td>
                      <td>{m.productoNombre ?? "—"}</td>
                      <td className="text-right">{m.cantidad != null ? `${Number(m.cantidad)} ${m.unidadMedida ?? ""}`.trim() : "—"}</td>
                      <td>{m.referencia ?? "—"}</td>
                      <td className="text-muted-foreground">{m.descripcion}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="table-footer">
              <span className="text-muted-foreground">Movimientos registrados: {total}</span>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
export function ProfilePage() {
  const { user, empresa } = useAuth();
  const { role } = useRole();
  return (
    <>
      <Heading title="Mi perfil" description="Datos de tu cuenta y módulos habilitados por el servidor." />
      <section className="panel settings-content">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b">
          <div className="flex items-center gap-3">
            <span className="brand-mark">
              <UserCircle2 size={20} />
            </span>
            <div>
              <h3 className="m-0">{user?.nombre ?? "—"}</h3>
              <p className="text-sm text-muted-foreground m-0">@{user?.username ?? "—"}</p>
            </div>
          </div>
          <span className={`badge ${user?.rol === "SUPER_ADMIN" ? "danger" : "neutral"}`}>
            <span className="badge-dot" />
            {role.label}
          </span>
        </div>
        <div className="detail-values mt-5">
          <div><span>Empresa</span><strong>{empresa?.nombre ?? "—"}</strong></div>
          <div><span>RIF</span><strong>{empresa?.rif ?? "—"}</strong></div>
          <div><span>Rol asignado</span><strong>{user?.rol ?? "—"}</strong></div>
          <div><span>Estado de suscripción</span><strong>{user?.subscriptionStatus ?? "—"}</strong></div>
          <div>
            <span>Vigencia</span>
            <strong>
              {user?.currentPeriodEnd
                ? new Date(user.currentPeriodEnd).toLocaleDateString("es-VE")
                : user?.trialEndsAt
                  ? new Date(user.trialEndsAt).toLocaleDateString("es-VE")
                  : "—"}
            </strong>
          </div>
          <div><span>Moneda de exhibición</span><strong>{empresa?.monedaExhibicion ?? "USD"}</strong></div>
        </div>
        <h3 className="mt-7">Módulos disponibles para tu rol</h3>
        <div className="flex flex-wrap gap-2 mt-3">
          {role.allowedPaths.map((path) => (
            <Button key={path} variant="outline" size="sm" asChild>
              <Link to={path as "/"}>
                {moduleNames[path] ?? path}
                <ArrowRight size={14} />
              </Link>
            </Button>
          ))}
        </div>
      </section>
    </>
  );
}
