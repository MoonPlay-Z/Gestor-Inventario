import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Camera,
  CheckCircle2,
  Clock3,
  Expand,
  Info,
  Maximize2,
  Minimize2,
  Package,
  RefreshCw,
  ScanLine,
  Search,
  Tag,
  X,
} from "lucide-react";
import { API, type ApiError, type Producto } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useRole } from "./roles";
import { Empty } from "./ui";

const VISOR_MS = 12000;

/** Precio vigente respetando la regla de venta por peso. */
function precioDe(p: Producto) {
  const porPeso = Boolean(p.esVentaPorPeso) && p.precioPorKilo != null;
  const usd = porPeso ? p.precioPorKiloUsd ?? p.precioPorKilo : p.precioUsd ?? p.precioVenta;
  const ves = porPeso ? p.precioPorKiloVes ?? p.precioVes : p.precioVes;
  return {
    usd: String(usd ?? "0"),
    ves: ves != null ? String(ves) : null,
    porPeso,
    etiqueta: porPeso ? "Precio por kilo" : "Precio de venta",
    unidad: porPeso ? "/ kg" : "",
  };
}

function fmtUSD(valor: string): string {
  const n = Number(valor);
  return Number.isFinite(n)
    ? `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    : "$0.00";
}

function fmtVES(valor: string | null): string {
  if (valor == null) return "—";
  const n = Number(valor);
  return Number.isFinite(n)
    ? `Bs. ${n.toLocaleString("es-VE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    : "—";
}

export function VisorPrecios() {
  const { user, empresa } = useAuth();
  const { role } = useRole();
  const [termino, setTermino] = useState("");
  const [categoria, setCategoria] = useState("Todas");
  const [modo, setModo] = useState<"mostrador" | "catalogo">("mostrador");
  const [producto, setProducto] = useState<Producto | null>(null);
  const [codigoMostrado, setCodigoMostrado] = useState("");
  const [estado, setEstado] = useState<"listo" | "cargando" | "noencontrado" | "error">("listo");
  const [mensajeError, setMensajeError] = useState<string | null>(null);
  const [countdown, setCountdown] = useState(VISOR_MS / 1000);
  const [pausado, setPausado] = useState(false);
  const [esPantallaCompleta, setEsPantallaCompleta] = useState(false);
  const [pseudoPantallaCompleta, setPseudoPantallaCompleta] = useState(false);
  // Se inicializa vacío para que SSR e hidratación coincide; se fija al montar.
  const [hora, setHora] = useState<Date | null>(null);
  const [camaraActiva, setCamaraActiva] = useState(false);
  const [camaraError, setCamaraError] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const { data: tasa } = useQuery({ queryKey: ["tasa"], queryFn: () => API.getTasa() });
  const { data: categorias } = useQuery({
    queryKey: ["productos", "categorias"],
    queryFn: () => API.getCategorias(),
  });
  const params = useMemo(() => {
    const p: Record<string, string> = { page: "1", limit: "100" };
    if (termino.trim()) p["q"] = termino.trim();
    if (categoria !== "Todas") p["categoria"] = categoria;
    return p;
  }, [termino, categoria]);
  const { data: catalogo, isLoading, error, refetch } = useQuery({
    queryKey: ["visor", "productos", params],
    queryFn: () => API.getProductos(params),
  });

  const tasaValor = Number(tasa?.tasa ?? 0);
  const productos = catalogo?.data ?? [];
  const productosConStock = productos.filter((p) => Number(p.stockActual ?? 0) > 0).length;

  // Reloj del mostrador
  useEffect(() => {
    setHora(new Date());
    const id = window.setInterval(() => setHora(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // El input siempre tiene el foco: funciona con teclado y con lector USB HID.
  useEffect(() => {
    if (modo === "mostrador" && estado !== "cargando") inputRef.current?.focus();
  }, [modo, estado, producto]);

  // Estado de pantalla completa
  useEffect(() => {
    const onChange = () => setEsPantallaCompleta(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  // Auto-reset del mostrador
  useEffect(() => {
    if (!producto || pausado) return;
    if (countdown <= 0) {
      limpiarPantalla();
      return;
    }
    const id = window.setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [producto, countdown, pausado]);

  const detenerCamara = () => {
    if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCamaraActiva(false);
  };
  useEffect(() => () => detenerCamara(), []);

  const enPantallaCompleta = esPantallaCompleta || pseudoPantallaCompleta;

  const alternarPantallaCompleta = async () => {
    if (enPantallaCompleta) {
      if (document.fullscreenElement) {
        try {
          await document.exitFullscreen();
        } catch {
          /* modo visual se apaga de todos modos */
        }
      }
      setPseudoPantallaCompleta(false);
      return;
    }
    // Activamos primero el modo visual: algunos kioscos o WebViews bloquean
    // la Fullscreen API. Así la función siempre cumple su propósito.
    setPseudoPantallaCompleta(true);
    try {
      await document.documentElement.requestFullscreen();
    } catch {
      setCamaraError("Fullscreen del navegador no disponible: se activó el modo pantalla de la app.");
    }
  };

  const abrirCamara = async () => {
    setCamaraError(null);
    try {
      const Detector = (window as unknown as {
        BarcodeDetector?: new (options: { formats: string[] }) => {
          detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue: string }>>;
        };
      }).BarcodeDetector;
      if (!Detector || !navigator.mediaDevices?.getUserMedia) {
        setCamaraError("Lectura por cámara no disponible. Usa el lector USB o escribe el código.");
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      streamRef.current = stream;
      setCamaraActiva(true);
      window.setTimeout(() => {
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        void video.play();
        const detector = new Detector({
          formats: ["code_128", "ean_13", "ean_8", "upc_a", "qr_code"],
        });
        const tick = async () => {
          if (!streamRef.current || !videoRef.current) return;
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes.length > 0) {
              detenerCamara();
              await buscar(codes[0]!.rawValue);
              return;
            }
          } catch {
            /* cuadro sin código */
          }
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      }, 50);
    } catch {
      setCamaraError("No se pudo acceder a la cámara. Revisa los permisos del navegador.");
    }
  };

  const buscar = async (codigo: string) => {
    const limpio = codigo.trim();
    if (!limpio) return;
    detenerCamara();
    setModo("mostrador");
    setCodigoMostrado(limpio);
    setEstado("cargando");
    setMensajeError(null);
    setPausado(false);
    try {
      const encontrado = await API.lookupProducto(limpio);
      setProducto(encontrado);
      setEstado("listo");
      setCountdown(VISOR_MS / 1000);
      setTermino("");
    } catch (err) {
      const apiErr = err as ApiError;
      setProducto(null);
      setEstado(apiErr.status === 404 ? "noencontrado" : "error");
      setMensajeError(
        apiErr.status === 404
          ? `No se encontró ningún producto con el código "${limpio}".`
          : apiErr.message || "No se pudo consultar el producto.",
      );
    }
  };

  const limpiarPantalla = () => {
    detenerCamara();
    setProducto(null);
    setEstado("listo");
    setCodigoMostrado("");
    setTermino("");
    setPausado(false);
    setCountdown(VISOR_MS / 1000);
    window.setTimeout(() => inputRef.current?.focus(), 0);
  };

  const mostrarDelCatalogo = (p: Producto) => {
    setCodigoMostrado(String(p.sku ?? p.id));
    setProducto(p);
    setEstado("listo");
    setPausado(false);
    setCountdown(VISOR_MS / 1000);
    setModo("mostrador");
  };

  const precio = producto ? precioDe(producto) : null;

  return (
    <section
      className={`visor-page ${enPantallaCompleta ? "visor-page--fullscreen" : ""}`}
    >
      <div className="visor-head">
        <div className="visor-head__brand">
          <span className="visor-head__mark">WT</span>
          <div>
            <div className="visor-head__title">Visor de precios</div>
            <div className="visor-head__sub">
              {empresa?.nombre ?? user?.nombre ?? "Mi negocio"} · {role.shortLabel}
            </div>
          </div>
        </div>
        <div className="visor-head__meta">
          <span className="visor-only-read">
            <CheckCircle2 size={14} /> Solo lectura
          </span>
          <span className="visor-rate">
            Tasa BCV: <strong>{tasaValor > 0 ? `${tasaValor.toFixed(2)} Bs./$` : "—"}</strong>
          </span>
          <span className="visor-clock">
            <Clock3 size={14} />
            {hora
              ? hora.toLocaleTimeString("es-VE", { hour: "2-digit", minute: "2-digit" })
              : "--:--"}
          </span>
          <button
            type="button"
            className="visor-fullscreen-btn"
            onClick={() => void alternarPantallaCompleta()}
            title={enPantallaCompleta ? "Salir de pantalla completa" : "Pantalla completa"}
            aria-label={enPantallaCompleta ? "Salir de pantalla completa" : "Pantalla completa"}
          >
            {enPantallaCompleta ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
            <span>{enPantallaCompleta ? "Salir" : "Pantalla completa"}</span>
          </button>
        </div>
      </div>

      <div className="visor-body">
        <div className="visor-search-panel">
          <label htmlFor="visor-codigo" className="visor-search-label">
            Código de barras / SKU / nombre
          </label>
          <div className="visor-search-row">
            <div className="visor-search-field">
              <Search size={20} aria-hidden="true" />
              <input
                id="visor-codigo"
                ref={inputRef}
                type="text"
                autoComplete="off"
                placeholder="Escanea o escribe el código y pulsa Enter…"
                value={termino}
                onChange={(e) => setTermino(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void buscar(termino);
                }}
              />
            </div>
            <button
              type="button"
              className="visor-search-btn"
              onClick={() => void buscar(termino)}
              disabled={estado === "cargando" || !termino.trim()}
            >
              {estado === "cargando" ? (
                <RefreshCw size={18} className="visor-spin" />
              ) : (
                <ScanLine size={18} />
              )}
              <span>Consultar</span>
            </button>
            <button
              type="button"
              className="visor-camera-btn"
              onClick={() => void abrirCamara()}
              title="Escanear con la cámara"
              aria-label="Escanear con la cámara"
            >
              <Camera size={20} />
            </button>
            <button
              type="button"
              className="visor-catalog-btn"
              onClick={() => setModo(modo === "mostrador" ? "catalogo" : "mostrador")}
              title="Ver catálogo"
            >
              <Package size={18} />
              <span>{modo === "mostrador" ? "Catálogo" : "Mostrador"}</span>
            </button>
          </div>
          {camaraError ? (
            <p className="visor-hint visor-hint--error">
              <Info size={14} /> {camaraError}
            </p>
          ) : (
            <p className="visor-hint">
              Lectores USB (HID), cámara con códigos de barras o escritura manual. El foco vuelve
              automáticamente al buscador.
            </p>
          )}
        </div>

        {modo === "mostrador" ? (
          <div className="visor-stage-wrap">
            {camaraActiva ? (
              <div className="visor-camera-box">
                <video ref={videoRef} playsInline muted className="visor-camera-video" />
                <button type="button" className="visor-camera-close" onClick={detenerCamara}>
                  <X size={16} /> Detener cámara
                </button>
              </div>
            ) : null}

            {estado === "cargando" ? (
              <div className="visor-stage visor-stage--loading">
                <RefreshCw size={54} className="visor-spin" />
                <p>Buscando código <strong>{codigoMostrado}</strong>…</p>
              </div>
            ) : estado === "noencontrado" || estado === "error" ? (
              <div className="visor-stage visor-stage--error">
                <div className="visor-stage__code">CÓDIGO: {codigoMostrado}</div>
                <h2>Producto no encontrado</h2>
                <p>{mensajeError}</p>
                <button type="button" className="visor-stage__btn" onClick={limpiarPantalla}>
                  <ScanLine size={18} /> Escanear otro
                </button>
              </div>
            ) : producto && precio ? (
              <div
                className={
                  enPantallaCompleta
                    ? "visor-stage visor-stage--producto visor-stage--fullscreen"
                    : "visor-stage visor-stage--producto"
                }
              >
                <div className="visor-stage__top">
                  <span className="visor-stage__cat">
                    <Tag size={14} /> {producto.categoria ?? "General"}
                    {precio.porPeso ? " · Precio por kilo" : ""}
                  </span>
                  <span className="visor-stage__code">CÓDIGO: {codigoMostrado}</span>
                </div>

                <h2 className="visor-stage__name">{producto.nombre}</h2>
                {producto.descripcion ? (
                  <p className="visor-stage__desc">{producto.descripcion}</p>
                ) : null}

                <div className="visor-stage__media">
                  {producto.imagenUrl ? (
                    <img
                      className="visor-stage__img"
                      src={producto.imagenUrl}
                      alt={producto.nombre}
                      onError={(e) => {
                        const el = e.currentTarget;
                        if (el) el.style.visibility = "hidden";
                      }}
                    />
                  ) : (
                    <div className="visor-stage__imgplaceholder">
                      <Package size={44} strokeWidth={1.4} />
                    </div>
                  )}
                </div>

                <div className="visor-stage__prices">
                  <div className="visor-price visor-price--usd">
                    <span>PRECIO USD</span>
                    <strong>
                      {fmtUSD(precio.usd)}
                      {precio.unidad ? <small>{precio.unidad}</small> : null}
                    </strong>
                  </div>
                  <div className="visor-price visor-price--ves">
                    <span>PRECIO Bs.</span>
                    <strong>{fmtVES(precio.ves)}</strong>
                  </div>
                </div>

                <div className="visor-stage__foot">
                  <span
                    className={Number(producto.stockActual ?? 0) > 0 ? "visor-in" : "visor-out"}
                  >
                    {Number(producto.stockActual ?? 0) > 0
                      ? `${producto.stockActual} unidades disponibles`
                      : "Sin existencia"}
                  </span>
                  <span>Tasa BCV: {tasaValor > 0 ? `${tasaValor.toFixed(2)} Bs./$` : "—"}</span>
                  <button
                    type="button"
                    className="visor-stage__keep"
                    onClick={() => setPausado((v) => !v)}
                  >
                    {pausado ? "Reanudar" : "Mantener en pantalla"}
                  </button>
                  <button
                    type="button"
                    className="visor-stage__btn"
                    onClick={limpiarPantalla}
                  >
                    <ScanLine size={18} /> Escanear otro
                  </button>
                </div>

                {!pausado ? (
                  <div className="visor-countdown">
                    <span
                      className="visor-countdown__bar"
                      style={{ width: `${(countdown / (VISOR_MS / 1000)) * 100}%` }}
                    />
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="visor-stage visor-stage--idle">
                <div className="visor-stage__reticle">
                  <Expand size={64} strokeWidth={1.2} />
                </div>
                <h2>Escanea un producto</h2>
                <p>Acerca el lector al código de barras o escribe el código y pulsa Enter.</p>
                <span className="visor-stage__hint">
                  Precios en USD y Bs. · Tasa BCV {tasaValor > 0 ? tasaValor.toFixed(2) : "—"}
                </span>
              </div>
            )}
          </div>
        ) : (
          <div className="visor-catalog">
            <div className="visor-chips" role="group" aria-label="Filtrar por categoría">
              {["Todas", ...(categorias ?? [])].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`visor-chip ${categoria === cat ? "is-active" : ""}`}
                  onClick={() => setCategoria(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="visor-stats">
              <div className="visor-stat">
                <span>Productos</span>
                <strong>{catalogo?.total ?? productos.length}</strong>
              </div>
              <div className="visor-stat">
                <span>Con existencia</span>
                <strong>{productosConStock}</strong>
              </div>
              <div className="visor-stat">
                <span>Categorías</span>
                <strong>{(categorias ?? []).length}</strong>
              </div>
              <div className="visor-stat visor-stat--rate">
                <span>Tasa vigente</span>
                <strong>{tasaValor > 0 ? tasaValor.toFixed(2) : "—"}</strong>
              </div>
            </div>

            {isLoading ? (
              <div className="visor-loading">Cargando catálogo de precios…</div>
            ) : error ? (
              <div className="visor-error" role="alert">
                <Info size={18} />
                <span>{(error as ApiError).message || "No se pudo cargar el catálogo."}</span>
                <button type="button" onClick={() => void refetch()}>
                  Reintentar
                </button>
              </div>
            ) : productos.length === 0 ? (
              <Empty
                title="Sin productos para mostrar"
                description="Prueba con otra búsqueda o selecciona otra categoría."
                icon={Package}
              />
            ) : (
              <div className="visor-grid">
                {productos.map((p) => {
                  const pr = precioDe(p);
                  const sinStock = Number(p.stockActual ?? 0) <= 0;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      className={`visor-card ${sinStock ? "visor-card--out" : ""}`}
                      onClick={() => mostrarDelCatalogo(p)}
                    >
                      <div className="visor-card__media">
                        {p.imagenUrl ? (
                          <img
                            className="visor-card__img"
                            src={p.imagenUrl}
                            alt={p.nombre}
                            onError={(e) => {
                              const el = e.currentTarget;
                              if (el) el.style.visibility = "hidden";
                            }}
                          />
                        ) : (
                          <div className="visor-card__mediaph">
                            <Package size={22} strokeWidth={1.6} />
                          </div>
                        )}
                      </div>
                      <div className="visor-card__top">
                        <span className="visor-card__cat">
                          <Tag size={12} /> {p.categoria ?? "General"}
                        </span>
                        {pr.porPeso ? <span className="visor-card__weight">Por peso</span> : null}
                      </div>
                      <div className="visor-card__name">{p.nombre}</div>
                      <div className="visor-card__sku">{p.sku ?? p.id}</div>
                      <div className="visor-card__prices">
                        <strong className="visor-card__usd">
                          {fmtUSD(pr.usd)}
                          <small>{pr.unidad}</small>
                        </strong>
                        <span className="visor-card__ves">{fmtVES(pr.ves)}</span>
                      </div>
                      <div className="visor-card__foot">
                        <span className={sinStock ? "visor-out" : "visor-in"}>
                          {sinStock ? "Sin existencia" : `${p.stockActual} uds.`}
                        </span>
                        <span>Ver en pantalla</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
