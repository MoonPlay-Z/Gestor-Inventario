/**
 * Intento de venta del POS: la clave de idempotencia y su estado viven en
 * almacenamiento local, NO se regeneran en cada envío.
 *
 * Regla crítica acordada: ante un resultado "desconocido" (timeout, red caída,
 * 401 a mitad del POST) se CONSULTA al servidor con la misma requestId; nunca
 * se reenvía a ciegas. Así un reintento no puede generar una segunda factura,
 * pago ni descuento de stock.
 */
import { borrarLocal, empresaActivaId, escribirLocal, leerLocal } from "./db";

export type EstadoIntento =
  | "borrador"
  | "enviando"
  | "confirmado"
  | "rechazado"
  | "desconocido";

export type IntentoVenta = {
  requestId: string;
  estado: EstadoIntento;
  creadoEn: number;
  actualizadoEn: number;
  facturaId?: string | null;
  numeroFactura?: number | string | null;
  mensaje?: string | null;
  idempotent?: boolean;
};

const KEY = "pos:intento-activo";
const DOMINIO = "intento-venta";

export function nuevoRequestId(): string {
  const c = typeof crypto !== "undefined" ? crypto : undefined;
  if (c && typeof c.randomUUID === "function") return c.randomUUID();
  return `pos-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export async function obtenerIntento(
  empresaId: string = empresaActivaId(),
): Promise<IntentoVenta | null> {
  const entrada = await leerLocal<IntentoVenta>(KEY, empresaId);
  return entrada?.data ?? null;
}

/**
 * Devuelve el intento activo. Si hay uno en curso o sin confirmar, REUTILIZA
 * su requestId (no crea otra clave). Si el anterior terminó, abre uno nuevo.
 */
export async function iniciarIntento(
  empresaId: string = empresaActivaId(),
): Promise<IntentoVenta> {
  const actual = await obtenerIntento(empresaId);
  if (actual && (actual.estado === "enviando" || actual.estado === "desconocido" || actual.estado === "borrador")) {
    return actual;
  }
  const ahora = Date.now();
  const intento: IntentoVenta = {
    requestId: nuevoRequestId(),
    estado: "borrador",
    creadoEn: ahora,
    actualizadoEn: ahora,
  };
  await escribirLocal(KEY, empresaId, DOMINIO, intento);
  return intento;
}

export async function marcarIntento(
  patch: Partial<IntentoVenta>,
  empresaId: string = empresaActivaId(),
): Promise<IntentoVenta | null> {
  const actual = await obtenerIntento(empresaId);
  if (!actual) return null;
  const siguiente: IntentoVenta = { ...actual, ...patch, actualizadoEn: Date.now() };
  await escribirLocal(KEY, empresaId, DOMINIO, siguiente);
  return siguiente;
}

export async function cerrarIntento(empresaId: string = empresaActivaId()): Promise<void> {
  await borrarLocal(KEY);
  void empresaId;
}
