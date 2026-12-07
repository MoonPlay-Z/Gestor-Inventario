/**
 * Outbox de BORRADORES (no de ventas).
 *
 * Guarda formularios en curso (producto, conteo físico, ajuste de stock) para
 * que un cierre de pestaña, un 401 o una recarga no pierdan lo escrito.
 *
 * REGLA: este módulo NUNCA reenvía `POST /api/facturas` ni mutaciones
 * monetarias. Una venta sin confirmar se resuelve consultando por requestId
 * (ver `intento.ts`). Reenviar ventas automáticamente puede cobrar dos veces.
 */
import { borrarLocal, empresaActivaId, escribirLocal, leerLocal, listarLocal } from "./db";

export type EstadoBorrador = "pendiente" | "sincronizando" | "confirmado" | "fallido";

export type Borrador = {
  id: string;
  tipo: string;
  estado: EstadoBorrador;
  datos: Record<string, unknown>;
  creadoEn: number;
  actualizadoEn: number;
  error?: string | null;
};

const DOMINIO = "borrador";
const prefijo = (id: string) => `borrador:${id}`;

export async function guardarBorrador(
  id: string,
  tipo: string,
  datos: Record<string, unknown>,
  empresaId: string = empresaActivaId(),
): Promise<Borrador> {
  const ahora = Date.now();
  const anterior = await obtenerBorrador(id, empresaId);
  const borrador: Borrador = {
    id,
    tipo,
    estado: "pendiente",
    datos,
    creadoEn: anterior?.creadoEn ?? ahora,
    actualizadoEn: ahora,
  };
  await escribirLocal(prefijo(id), empresaId, DOMINIO, borrador);
  return borrador;
}

export async function obtenerBorrador(
  id: string,
  empresaId: string = empresaActivaId(),
): Promise<Borrador | null> {
  const entrada = await leerLocal<Borrador>(prefijo(id), empresaId);
  return entrada?.data ?? null;
}

export async function marcarBorrador(
  id: string,
  patch: Partial<Borrador>,
  empresaId: string = empresaActivaId(),
): Promise<void> {
  const actual = await obtenerBorrador(id, empresaId);
  if (!actual) return;
  await escribirLocal(
    prefijo(id),
    empresaId,
    DOMINIO,
    { ...actual, ...patch, actualizadoEn: Date.now() },
  );
}

export async function borrarBorrador(id: string): Promise<void> {
  await borrarLocal(prefijo(id));
}

export async function listarBorradores(
  empresaId: string = empresaActivaId(),
): Promise<Borrador[]> {
  const entradas = await listarLocal<Borrador>(DOMINIO, empresaId);
  return entradas.map((e) => e.data).sort((a, b) => b.actualizadoEn - a.actualizadoEn);
}

export async function contarPendientes(empresaId: string = empresaActivaId()): Promise<number> {
  const todos = await listarBorradores(empresaId);
  return todos.filter((b) => b.estado === "pendiente" || b.estado === "fallido").length;
}
