import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  Search,
  Download,
  Truck,
  ArrowDownUp,
  UserCircle2,
  ShieldCheck,
  ArrowRight,
  Info,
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
import { Heading, Empty } from "./ui";
import { moduleNames } from "./data";
import { useRole } from "./roles";
import { useAuth } from "@/lib/auth";
import { API, type ApiError, type Proveedor } from "@/lib/api";

export function SuppliersPage() {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editando, setEditando] = useState<Proveedor>();
  const [form, setForm] = useState({ nombre: "", rif: "", contacto: "", telefono: "", email: "", categoria: "General", notas: "" });
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const queryClient = useQueryClient();

  const params: Record<string, string> = { page: String(page), limit: "25" };
  if (query.trim()) params['q'] = query.trim();

  const { data, isLoading, error: listError } = useQuery({
    queryKey: ["proveedores", params],
    queryFn: () => API.getProveedores(params),
  });

  const proveedores = data?.data ?? [];
  const total = Number(data?.total ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / Number(data?.limit ?? 25)));

  const abrirCrear = () => {
    setEditando(undefined);
    setForm({ nombre: "", rif: "", contacto: "", telefono: "", email: "", categoria: "General", notas: "" });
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
      await queryClient.invalidateQueries({ queryKey: ["proveedores"] });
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
      await queryClient.invalidateQueries({ queryKey: ["proveedores"] });
    } catch (err) {
      setError((err as ApiError).message || "No se pudo eliminar el proveedor.");
    }
  };

  return (
    <>
      <Heading title="Proveedores" description="Directorio de proveedores de tu empresa.">
        <Button onClick={abrirCrear}>
          <Plus />
          Nuevo proveedor
        </Button>
      </Heading>
      {listError ? (
        <div className="panel settings-content">
          <Empty title="No se pudieron cargar los proveedores" description={(listError as ApiError).message} icon={Truck} />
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
                onChange={(e) => { setQuery(e.target.value); setPage(1); }}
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
                  <th>Email</th>
                  <th>Categoría</th>
                  <th>Estado</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr><td colSpan={7} className="text-muted-foreground">Cargando proveedores…</td></tr>
                ) : proveedores.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-muted-foreground">Sin proveedores para los filtros seleccionados.</td>
                  </tr>
                ) : (
                  proveedores.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <div className="customer-cell">
                          <span className="tiny-avatar">{p.nombre.split(" ").map((n) => n[0] ?? "").join("").slice(0, 2).toUpperCase()}</span>
                          <div>
                            <strong>{p.nombre}</strong>
                            {p.rif ? <div className="text-muted-foreground text-[9px] mt-1">{p.rif}</div> : null}
                          </div>
                        </div>
                      </td>
                      <td>{p.contacto ?? "—"}</td>
                      <td>{p.telefono ?? "—"}</td>
                      <td>{p.email ?? "—"}</td>
                      <td>{p.categoria ?? "—"}</td>
                      <td>{p.activo === false ? <span className="badge danger"><span className="badge-dot" />Inactivo</span> : <span className="badge neutral"><span className="badge-dot" />Activo</span>}</td>
                      <td>
                        <div className="flex gap-2">
                          <Button variant="ghost" size="sm" onClick={() => abrirEditar(p)}>Editar</Button>
                          <Button variant="ghost" size="sm" onClick={() => void eliminar(p)}>Eliminar</Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="table-footer">
            <span>{total} proveedores</span>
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
            <DialogTitle>{editando ? "Editar proveedor" : "Nuevo proveedor"}</DialogTitle>
            <DialogDescription>Los datos se guardan en la empresa de tu sesión.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="form-field"><label htmlFor="prv-nombre">Nombre</label><Input id="prv-nombre" value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} /></div>
            <div className="form-field"><label htmlFor="prv-rif">RIF</label><Input id="prv-rif" value={form.rif} onChange={(e) => setForm({ ...form, rif: e.target.value })} /></div>
            <div className="form-field"><label htmlFor="prv-contacto">Contacto</label><Input id="prv-contacto" value={form.contacto} onChange={(e) => setForm({ ...form, contacto: e.target.value })} /></div>
            <div className="form-field"><label htmlFor="prv-tel">Teléfono</label><Input id="prv-tel" value={form.telefono} onChange={(e) => setForm({ ...form, telefono: e.target.value })} /></div>
            <div className="form-field"><label htmlFor="prv-email">Correo</label><Input id="prv-email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
            <div className="form-field"><label htmlFor="prv-cat">Categoría</label><Input id="prv-cat" value={form.categoria} onChange={(e) => setForm({ ...form, categoria: e.target.value })} /></div>
            <div className="form-field"><label htmlFor="prv-notas">Notas</label><Input id="prv-notas" value={form.notas} onChange={(e) => setForm({ ...form, notas: e.target.value })} /></div>
          </div>
          {error ? <div className="notice mt-4" role="alert"><Info size={15} className="shrink-0" /><span>{error}</span></div> : null}
          <div className="form-actions">
            <Button variant="outline" onClick={() => setFormOpen(false)}>Cancelar</Button>
            <Button onClick={() => void guardar()} disabled={sending}>{sending ? "Guardando…" : "Guardar proveedor"}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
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
    <>
      <Heading title="Movimientos de inventario" description="Entradas, salidas y ajustes de stock en GestorPOS." />
      <section className="panel settings-content">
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
    </>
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
