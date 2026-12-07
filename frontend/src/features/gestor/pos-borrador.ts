/**
 * Borrador del POS: carrito y selección del cliente sobreviven al cambio de
 * módulo, a la recarga y a poner la app en segundo plano.
 *
 * Se almacena con `lib/local/db.ts` (IndexedDB con fallback a localStorage),
 * versionado y con `empresaId` para no mezclar tenants. Solo guarda IDs y
 * cantidades: los precios y el stock se revalidan contra el backend al volver.
 * Nunca se persiste la referencia de la transacción ni el estado del intento
 * de idempotencia (ese vive en `lib/local/intento.ts`).
 */
import { borrarLocal, empresaActivaId, leerLocal, escribirLocal } from "@/lib/local/db";

export type BorradorItem = {
  productoId: string;
  quantity: number;
  quantityText: string;
  unidadPeso: "kg" | "g";
};

export type BorradorPos = {
  clienteId: string;
  items: BorradorItem[];
  metodoPago: string;
  monedaPago: "USD" | "VES";
  cuotas: number;
  diasVencimiento: number;
  verMonedaContraria: boolean;
  actualizadoEn: number;
};

export type DatosBorradorPos = Omit<BorradorPos, "actualizadoEn">;

const KEY = "pos:carrito-borrador";
const DOMINIO = "pos-borrador";

function esNumero(valor: unknown): valor is number {
  return typeof valor === "number" && Number.isFinite(valor);
}

function validar(datos: unknown): BorradorPos | null {
  if (!datos || typeof datos !== "object") return null;
  const d = datos as Record<string, unknown>;
  const itemsRaw = Array.isArray(d["items"]) ? d["items"] : [];
  const items: BorradorItem[] = [];
  for (const entrada of itemsRaw) {
    if (!entrada || typeof entrada !== "object") continue;
    const i = entrada as Record<string, unknown>;
    const productoId = typeof i["productoId"] === "string" ? i["productoId"] : "";
    if (!productoId || !esNumero(i["quantity"]) || (i["quantity"] as number) <= 0) continue;
    items.push({
      productoId,
      quantity: i["quantity"] as number,
      quantityText:
        typeof i["quantityText"] === "string"
          ? i["quantityText"]
          : String(i["quantity"]),
      unidadPeso: i["unidadPeso"] === "g" ? "g" : "kg",
    });
  }
  const monedaPago = d["monedaPago"] === "VES" ? "VES" : "USD";
  return {
    clienteId: typeof d["clienteId"] === "string" ? d["clienteId"] : "",
    items,
    metodoPago: typeof d["metodoPago"] === "string" ? d["metodoPago"] : "EFECTIVO_USD",
    monedaPago,
    cuotas: esNumero(d["cuotas"]) ? (d["cuotas"] as number) : 1,
    diasVencimiento: esNumero(d["diasVencimiento"]) ? (d["diasVencimiento"] as number) : 15,
    verMonedaContraria: Boolean(d["verMonedaContraria"]),
    actualizadoEn: esNumero(d["actualizadoEn"]) ? (d["actualizadoEn"] as number) : 0,
  };
}

export async function leerBorrador(
  empresaId: string = empresaActivaId(),
): Promise<BorradorPos | null> {
  const entrada = await leerLocal<Record<string, unknown>>(KEY, empresaId);
  return entrada ? validar(entrada.data) : null;
}

export async function guardarBorrador(
  datos: DatosBorradorPos,
  empresaId: string = empresaActivaId(),
): Promise<void> {
  await escribirLocal(KEY, empresaId, DOMINIO, {
    ...datos,
    actualizadoEn: Date.now(),
  } satisfies BorradorPos);
}

export async function borrarBorrador(_empresaId: string = empresaActivaId()): Promise<void> {
  // `borrarLocal` borra por clave; la validación de empresa ya impide leer
  // un borrador de otro tenant con esta misma clave.
  await borrarLocal(KEY);
}
