import Decimal from "decimal.js";

export function lineTotal(price: string, quantity: string, tax = "0") {
  const subtotal = new Decimal(price).mul(quantity);
  const impuesto = subtotal.mul(tax).div(100);
  return {
    subtotal: subtotal.toFixed(2),
    impuesto: impuesto.toFixed(2),
    total: subtotal.plus(impuesto).toFixed(2),
  };
}
export function totalCart(items: { price: string; quantity: number }[]) {
  return items
    .reduce((sum, item) => sum.plus(new Decimal(item.price).mul(item.quantity)), new Decimal(0))
    .toFixed(2);
}

function numero(value: Decimal.Value): string {
  return new Decimal(value || 0).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/**
 * Estado de formateo de dinero. Es observable (useSyncExternalStore) para que
 * un cambio de moneda o de tasa re-renderice la app: antes era un módulo mudo
 * escrito desde useEffect y el primer render mostraba la moneda anterior.
 */
let monedaActual: string = "USD";
let tasaActual: number | null = null;
let tasaSesion: number | null = null;
const suscriptores = new Set<() => void>();

function notificar() {
  for (const listener of suscriptores) listener();
}

export function subscribeDinero(listener: () => void): () => void {
  suscriptores.add(listener);
  return () => { suscriptores.delete(listener); };
}

/** Snapshot escalar y estable: React compara con Object.is. */
export function getSnapshotDinero(): string {
  return `${monedaActual}:${tasaActual ?? tasaSesion ?? 0}`;
}

/**
 * Hidratación SÍNCRONA desde la sesión. Se ejecuta al importar el módulo, antes
 * del primer render, para que una recarga directa en /inventario o /pos no
 * pinte "USD" cuando la empresa exhibe en BS (bug observado en producción).
 */
function hidratarDesdeSesion() {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem("empresa");
    if (!raw) return;
    const empresa = JSON.parse(raw) as { monedaExhibicion?: string; tasaDolar?: number | string };
    monedaActual = empresa.monedaExhibicion === "VES" ? "VES" : "USD";
    const tasa = Number(empresa.tasaDolar ?? 0);
    if (Number.isFinite(tasa) && tasa > 0) tasaSesion = tasa;
  } catch {
    // Sesión corrupta: se conservan los valores por defecto.
  }
}
hidratarDesdeSesion();

export function setMonedaActual(moneda: string | null | undefined) {
  const siguiente = moneda === "VES" ? "VES" : "USD";
  if (siguiente === monedaActual) return;
  monedaActual = siguiente;
  notificar();
}

/** Tasa obtenida de la API; sólo reemplaza la anterior cuando es válida. */
export function setTasaActual(tasa: number | string | null | undefined) {
  const n = Number(tasa);
  if (!Number.isFinite(n) || n <= 0 || n === tasaActual) return;
  tasaActual = n;
  notificar();
}

/** Tasa de respaldo que viene en la empresa de la sesión (login). */
export function setTasaSesion(tasa: number | string | null | undefined) {
  const n = Number(tasa);
  const siguiente = Number.isFinite(n) && n > 0 ? n : null;
  if (siguiente === tasaSesion) return;
  tasaSesion = siguiente;
  notificar();
}

export function getMonedaActual(): string {
  return monedaActual;
}

export function getTasaActual(): number | null {
  return tasaActual ?? tasaSesion;
}

/** Símbolo corto de una moneda para etiquetas ("USD" | "Bs."). */
export function simboloMoneda(moneda: string): string {
  return moneda === "VES" ? "Bs." : "USD";
}

/** Siempre en dólares: ignora la moneda de exhibición global. */
export function usdSiempre(value: Decimal.Value): string {
  return `$${numero(value)}`;
}

/** Siempre en bolívares, para un monto que YA está expresado en Bs. */
export function bsSiempre(value: Decimal.Value): string {
  return `Bs. ${numero(value)}`;
}

/**
 * Convierte un monto expresado en la moneda base (USD) a la moneda indicada y
 * lo formatea con su símbolo. VES aplica la tasa (Bs = monto_base × tasa).
 */
export function formatearEn(value: Decimal.Value, moneda: string, tasa: Decimal.Value): string {
  const base = new Decimal(value || 0);
  if (moneda === "VES") {
    const t = new Decimal(tasa || 0);
    return bsSiempre(t.gt(0) ? base.mul(t) : base);
  }
  return usdSiempre(base);
}

/** Formateo central: sigue la moneda de exhibición activa y convierte con tasa. */
export function usd(value: Decimal.Value) {
  if (monedaActual === "VES") return formatearEn(value, "VES", getTasaActual() ?? 0);
  return usdSiempre(value);
}
