/**
 * Catálogo de métodos de pago para el módulo de caja.
 *
 * Espejo del catálogo del backend (`backend/src/constants/metodosPago.js` y
 * `backend/src/config/pagos.js`). El backend ya agrupa los cobros del turno en
 * cuatro buckets; aquí conservamos la relación método → bucket para poder
 * explicar cada bucket y validar referencias sin inventar datos.
 */

export type BucketCaja = "efectivo" | "pagoMovil" | "punto" | "transferencia";

export type MetodoPagoCaja = {
  clave: string;
  label: string;
  monedaDefecto: "USD" | "VES";
  requiereReferencia: boolean;
  esFinanciamiento: boolean;
  esEfectivo: boolean;
  bucket: BucketCaja;
  descripcion: string;
};

export const METODOS_PAGO_CAJA: readonly MetodoPagoCaja[] = [
  {
    clave: "EFECTIVO_USD",
    label: "Efectivo USD",
    monedaDefecto: "USD",
    requiereReferencia: false,
    esFinanciamiento: false,
    esEfectivo: true,
    bucket: "efectivo",
    descripcion: "Billetes físicos en dólares",
  },
  {
    clave: "EFECTIVO_VES",
    label: "Efectivo Bs",
    monedaDefecto: "VES",
    requiereReferencia: false,
    esFinanciamiento: false,
    esEfectivo: true,
    bucket: "efectivo",
    descripcion: "Papel moneda local para vueltos",
  },
  {
    clave: "PAGO_MOVIL",
    label: "Pago Móvil",
    monedaDefecto: "VES",
    requiereReferencia: true,
    esFinanciamiento: false,
    esEfectivo: false,
    bucket: "pagoMovil",
    descripcion: "P2P / C2P vía banco",
  },
  {
    clave: "TARJETA_DEBITO",
    label: "Tarjeta de Débito",
    monedaDefecto: "VES",
    requiereReferencia: true,
    esFinanciamiento: false,
    esEfectivo: false,
    bucket: "punto",
    descripcion: "Punto de venta débito",
  },
  {
    clave: "TARJETA_CREDITO",
    label: "Tarjeta de Crédito",
    monedaDefecto: "VES",
    requiereReferencia: true,
    esFinanciamiento: false,
    esEfectivo: false,
    bucket: "punto",
    descripcion: "Punto de venta crédito",
  },
  {
    clave: "BIOPAGO",
    label: "Biopago",
    monedaDefecto: "VES",
    requiereReferencia: true,
    esFinanciamiento: false,
    esEfectivo: false,
    bucket: "punto",
    descripcion: "Pago biometricado",
  },
  {
    clave: "TRANSFERENCIA",
    label: "Transferencia",
    monedaDefecto: "VES",
    requiereReferencia: true,
    esFinanciamiento: false,
    esEfectivo: false,
    bucket: "transferencia",
    descripcion: "Transferencia bancaria",
  },
  {
    clave: "BINANCE",
    label: "Binance",
    monedaDefecto: "USD",
    requiereReferencia: true,
    esFinanciamiento: false,
    esEfectivo: false,
    bucket: "transferencia",
    descripcion: "Criptoactivos",
  },
  {
    clave: "CASHEA",
    label: "Cashea",
    monedaDefecto: "VES",
    requiereReferencia: true,
    esFinanciamiento: false,
    esEfectivo: false,
    bucket: "transferencia",
    descripcion: "Financiación Cashea",
  },
  {
    clave: "FINANCIAMIENTO",
    label: "Financiamiento",
    monedaDefecto: "USD",
    requiereReferencia: false,
    esFinanciamiento: true,
    esEfectivo: false,
    bucket: "transferencia",
    descripcion: "Crédito interno (genera CxC)",
  },
  // Variantes heredadas: retrocompatibilidad con datos antiguos.
  {
    clave: "CASH",
    label: "Efectivo (legado)",
    monedaDefecto: "USD",
    requiereReferencia: false,
    esFinanciamiento: false,
    esEfectivo: true,
    bucket: "efectivo",
    descripcion: "Valor heredado equivalente a EFECTIVO_USD",
  },
  {
    clave: "MOBILE_PAYMENT",
    label: "Pago Móvil (legado)",
    monedaDefecto: "VES",
    requiereReferencia: true,
    esFinanciamiento: false,
    esEfectivo: false,
    bucket: "pagoMovil",
    descripcion: "Valor heredado equivalente a PAGO_MOVIL",
  },
  {
    clave: "CREDIT_CARD",
    label: "Tarjeta (legado)",
    monedaDefecto: "VES",
    requiereReferencia: true,
    esFinanciamiento: false,
    esEfectivo: false,
    bucket: "punto",
    descripcion: "Valor heredado equivalente a TARJETA_CREDITO",
  },
  {
    clave: "BANK_TRANSFER",
    label: "Transferencia (legado)",
    monedaDefecto: "VES",
    requiereReferencia: true,
    esFinanciamiento: false,
    esEfectivo: false,
    bucket: "transferencia",
    descripcion: "Valor heredado equivalente a TRANSFERENCIA",
  },
] as const;

const POR_CLAVE = new Map<string, MetodoPagoCaja>(
  METODOS_PAGO_CAJA.map((metodo) => [metodo.clave, metodo]),
);

export function infoMetodoPago(clave: string): MetodoPagoCaja | undefined {
  return POR_CLAVE.get(clave);
}

export function bucketDeMetodo(clave: string): BucketCaja {
  const info = POR_CLAVE.get(clave);
  if (info) return info.bucket;
  if (clave === "CASH" || clave === "EFECTIVO_USD" || clave === "EFECTIVO_VES") return "efectivo";
  return "transferencia";
}

/** Métodos oficiales (excluye las variantes heredadas), agrupados para la UI. */
export const METODOS_OFICIALES_POR_BUCKET: Record<BucketCaja, readonly MetodoPagoCaja[]> = {
  efectivo: METODOS_PAGO_CAJA.filter((m) => m.bucket === "efectivo" && !m.label.includes("legado")),
  pagoMovil: METODOS_PAGO_CAJA.filter((m) => m.bucket === "pagoMovil" && !m.label.includes("legado")),
  punto: METODOS_PAGO_CAJA.filter((m) => m.bucket === "punto" && !m.label.includes("legado")),
  transferencia: METODOS_PAGO_CAJA.filter(
    (m) => m.bucket === "transferencia" && !m.label.includes("legado"),
  ),
};
