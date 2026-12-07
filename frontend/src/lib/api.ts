// Cliente HTTP de la API de GestorPOS (backend Express + Prisma).
//
// Fachada única para las llamadas autenticadas:
//  - JWT access (12h) + refresh token (7d rotativo) con renovación automática
//    ante 401 (un refresh por petición, con dedupe para peticiones concurrentes).
//  - Normalización del error shape del backend: { error, message, code, fields, details }.
//  - Eventos de sesión: `auth:unauthorized` (expiró todo) y `subscription:expired`.

import {
  clearSession,
  getRefreshToken,
  setRefreshToken,
  setSession,
  type Session,
  type SessionEmpresa,
  type SessionUser,
} from './auth-store';
import axios, { type AxiosError, type AxiosRequestConfig } from 'axios';

export const API_URL = import.meta.env['VITE_API_URL'] || '/api';

/** API key del ecosistema B2B (App Empresa → backend). Se expone al navegador
 *  solo para el middleware de la app externa; las rutas internas no la usan. */
// API key del ecosistema B2B (App Empresa → backend).
// Por seguridad NO se expone automáticamente en import.meta.env para evitar
// que la clave quede visible en el bundle del navegador.
// Si es necesario usarla, el frontend debe obtenerla de forma segura
// (ej. endpoint propio o incluida en el payload del login).
export const getB2BApiKey = () => '';

export const TOKEN_KEY = 'token';
export const REFRESH_TOKEN_KEY = 'refreshToken';
export const USER_KEY = 'user';
export const EMPRESA_KEY = 'empresa';

export class ApiError extends Error {
  status: number;
  fields?: Record<string, string> | undefined;
  code?: string | undefined;
  data?: unknown;
  constructor(
    message: string,
    status: number,
    fields?: Record<string, string> | undefined,
    code?: string | undefined,
    data?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fields = fields;
    this.code = code;
    this.data = data;
  }
}

const REQUEST_TIMEOUT_MS = 20000;

const dispatchAuthEvent = (name: string) => {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(name));
};

/**
 * Cliente HTTP con Axios (framework para manipular la API):
 * - baseURL + timeout centralizados.
 * - Interceptor de respuesta: renovación automática del access token ante 401
 *   (excluyendo /auth/login y /auth/refresh) con dedupe para peticiones concurrentes.
 * - Normalización de errores de red/timeout.
 */
const api = axios.create({
  baseURL: API_URL,
  timeout: REQUEST_TIMEOUT_MS,
  headers: { 'Content-Type': 'application/json' },
});

// Adjunta el access token vigente a cada petición. Sin este interceptor toda
// llamada autenticada salía sin `Authorization`, recibía 401 y dependía de un
// refresh + reintento para funcionar.
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = window.localStorage.getItem(TOKEN_KEY);
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const status = error.response?.status;
    const url = error.config?.url ?? '';
    const isAuthEndpoint = url.startsWith('/auth/login') || url.startsWith('/auth/refresh');

    if (status === 401 && !isAuthEndpoint && error.config) {
      try {
        const newToken = await refreshAccessToken();
        const retryConfig = {
          ...error.config,
          headers: { ...(error.config.headers as unknown as Record<string, string>), Authorization: `Bearer ${newToken}` },
        } as unknown as AxiosRequestConfig;
        return await api.request(retryConfig);
      } catch {
        clearSession();
        dispatchAuthEvent('auth:unauthorized');
        throw new ApiError('Sesión expirada', 401);
      }
    }

    if (!error.response) {
      const isTimeout = error.code === 'ECONNABORTED';
      throw new ApiError(
        isTimeout
          ? 'El servidor tardó demasiado en responder. Verifica tu conexión e inténtalo de nuevo.'
          : 'No se pudo conectar con el servidor. Verifica tu conexión a internet e inténtalo de nuevo.',
        0,
        undefined,
        isTimeout ? 'TIMEOUT' : 'NETWORK_ERROR',
      );
    }

    const data = (error.response.data ?? {}) as
      | { error?: string; message?: string; code?: string; fields?: Record<string, string>; details?: unknown }
      | undefined;
    const safeData = data || {};
    const statusCode = error.response.status;

    if (statusCode === 403 && safeData.code === 'PAYMENT_REQUIRED') {
      dispatchAuthEvent('subscription:expired');
      throw new ApiError(
        safeData.message || 'Debe cancelar la mensualidad para continuar utilizando el sistema.',
        403,
        undefined,
        'PAYMENT_REQUIRED',
        safeData,
      );
    }

    throw new ApiError(
      safeData.message || safeData.error || `Ha ocurrido un error inesperado (HTTP ${statusCode})`,
      statusCode,
      safeData.fields,
      safeData.code,
      safeData,
    );
  },
);

let refreshPromise: Promise<string> | null = null;

/**
 * Renueva el access token con el refresh token. El backend rota el refresh
 * token (devuelve uno nuevo). Las llamadas concurrentes comparten la misma
 * promesa para no disparar varios refreshes a la vez.
 */
export function refreshAccessToken(): Promise<string> {
  const current = getRefreshToken();
  if (!current) return Promise.reject(new ApiError('Sin refresh token', 401));
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    try {
      const data = await request<{ token: string; refreshToken: string }>('/auth/refresh', {
        method: 'POST',
        body: { refreshToken: current },
      });
      setSession({ token: data.token, refreshToken: data.refreshToken });
      return data.token;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

export async function request<T = unknown>(
  endpoint: string,
  options: { method?: string; body?: unknown; headers?: Record<string, string> | undefined } = {},
): Promise<T> {
  const response = await api.request<T>({
    url: endpoint,
    method: options.method || 'GET',
    ...(options.body !== undefined && options.body !== null ? { data: options.body as unknown } : {}),
    headers: { ...(options.headers || {}) },
  });

  if (response.status === 204) return null as T;

  const data = (response.data ?? null) as
    | { error?: string; message?: string; code?: string; fields?: Record<string, string>; details?: unknown }
    | null;
  const safeData = data || {};

  if (response.status >= 200 && response.status < 300) {
    return data as T;
  }

  throw new ApiError(
    safeData.message || safeData.error || `Ha ocurrido un error inesperado (HTTP ${response.status})`,
    response.status,
    safeData.fields,
    safeData.code,
    safeData,
  );
}

// Tipos del módulo de Cuentas por Cobrar. Los montos llegan como string porque
// Prisma serializa Decimal como texto; el frontend nunca los compara con < o >.
export type ConversionAplicada = {
  montoIngresado: string;
  monedaIngresada: string;
  montoUsd: string;
  montoUsdAplicado: string;
  montoVes: string;
  equivalentes: { USD: string; VES: string };
  tasaUsada: number;
  tasaInversa: number | null;
  tasaDeFactura: number | null;
};

export type CxcConversion = {
  cuentaId: string;
  moneda: string;
  pendienteUsd: string;
  tasaUsada: number;
  tasaInversa: number | null;
  tasaDeFactura: number | null;
  monedaBase: string;
  monedaExhibicion: string;
  maximoAceptable: string;
  montoUsd?: string;
  montoVes?: string;
  equivalentes?: { USD: string; VES: string };
  excedePendiente?: boolean;
  usdAplicable?: string;
};

export type CuentaCxC = {
  id: string;
  estado: string;
  fechaVencimiento: string;
  diasVencido: number;
  montoPendiente: string;
  montoOriginal: string;
  montoCobrado: string;
  cliente: {
    id?: string;
    razonSocial?: string;
    rifCedula?: string;
    telefono?: string;
    correo?: string;
  } | null;
  factura: {
    id?: string;
    numeroFactura?: string;
    fechaEmision?: string;
    fechaVencimiento?: string;
    moneda?: string;
    tasaCambio?: number | string | null;
    subtotal?: string;
    impuestoTotal?: string;
    total?: string;
    totalPagado?: string;
    estado?: string;
    observaciones?: string;
    items?: Array<{
      id?: string;
      descripcionHistorica?: string;
      cantidad?: string | number;
      totalLinea?: string;
      producto?: { id?: string; sku?: string; nombre?: string } | null;
    }>;
    pagos?: Array<{
      id: string;
      monto: string;
      montoUsd?: string;
      notas?: string | null;
      referenciaTransaccion?: string | null;
      fechaPago: string;
      metodoPago: string;
      monedaPago: string;
      estado: string;
      motivoAnulacion?: string | null;
      descripcionAnulacion?: string | null;
    }>;
  } | null;
  usuario?: { id?: string; username?: string; nombre?: string } | null;
  ultimaGestion?: string | null;
  gestions?: Array<Record<string, any>>;
  tasaConversion?: {
    tasa: number;
    monedaFactura: string;
    tasaDeFactura: number | null;
  };
  _count?: { gestions?: number };
};

export type CuentasCxcResponse = {
  data: CuentaCxC[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

export type Paginated<T> = {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages?: number;
};

export type FacturaListRow = {
  id: string;
  numeroFactura: string | number;
  fechaEmision: string;
  fechaVencimiento: string;
  estado: string;
  moneda: string;
  metodoPago?: string | null;
  subtotal: string;
  impuestoTotal: string;
  total: string;
  totalUSD: string;
  totalVES: string;
  saldoPendiente: string;
  totalPagado: string;
  estaVencida: boolean;
  cliente: { id: string; razonSocial: string; rifCedula?: string | null } | null;
  usuario?: { id: string; username: string; nombre: string; rol?: string } | null;
  items?: Array<{
    id?: string;
    descripcionHistorica?: string;
    unidadMedida?: string | null;
    cantidad?: string | number;
    precioUnitarioHistorico?: string;
    tasaImpuestoAplicada?: string | number;
    subtotalLinea?: string;
    impuestoLinea?: string;
    totalLinea?: string;
    producto?: { id?: string; sku?: string; nombre?: string } | null;
  }>;
  pagosAnulados?: Array<Record<string, any>>;
  observaciones?: string | null;
  _count?: { items?: number };
};

export type FacturaDetalle = FacturaListRow & {
  tasaCambio?: number | string | null;
  balancePendiente: string;
  anuladoPor?: string | null;
  motivoAnulacion?: string | null;
  descripcionAnulacion?: string | null;
  fechaAnulacion?: string | null;
  pagos?: Array<{
    id: string;
    monto: string;
    montoUsd?: string;
    notas?: string | null;
    monedaPago: string;
    metodoPago: string;
    referenciaTransaccion?: string | null;
    fechaPago: string;
    estado: string;
    motivoAnulacion?: string | null;
    descripcionAnulacion?: string | null;
  }>;
};

export type PagoRow = {
  id: string;
  facturaId?: string;
  monto: string;
  monedaPago: string;
  metodoPago: string;
  referenciaTransaccion?: string | null;
  fechaPago: string;
  notas?: string | null;
  estado: string;
  motivoAnulacion?: string | null;
  descripcionAnulacion?: string | null;
  anuladoPor?: string | null;
  fechaAnulacion?: string | null;
  factura?: {
    id?: string;
    numeroFactura?: string | number;
    estado?: string;
    total?: string;
    moneda?: string;
    cliente?: { id?: string; razonSocial?: string; rifCedula?: string | null } | null;
  } | null;
};

export type CajaStatus = {
  status: 'OPEN' | 'CLOSED' | string;
  id?: string;
  fechaApertura?: string;
  fechaCierre?: string | null;
  montoInicial?: string;
  montoInicialUSD?: string;
  montoInicialVES?: string;
  montoFinal?: string | null;
  ingresosEfectivo?: string;
  ingresosBanco?: string;
  ingresosEfectivoVES?: string;
  ingresosBancoVES?: string;
  estado?: string;
  observaciones?: string | null;
  arqueoDetalle?: string | null;
  usuario?: { id: string; username: string; nombre: string; rol?: string } | null;
};

/** Fila del desglose por método de pago devuelta por GET /caja/preview. */
export type PagoPorMetodo = {
  metodo: string;
  metodoNormalizado: string;
  label: string;
  moneda: 'USD' | 'VES' | string;
  /** Normalizado a USD con la tasa correcta (tasa de factura o de empresa). */
  totalUSD: string;
  /** Monto original en bolívares (0 cuando el pago fue en USD). */
  totalVES: string;
  /** Monto en la moneda original del pago. */
  totalOriginal: string;
  cantidad: number;
  conReferencia: number;
  requiereReferencia: boolean;
  esFinanciamiento: boolean;
  esEfectivo: boolean;
};

export type CajaPreview = {
  caja: CajaStatus & { montoInicialVES?: string };
  montoInicialUSD: string;
  montoInicialVES: string;
  fondoInicialVES: number;
  desglose: {
    efectivo: string;
    pagoMovil: string;
    punto: string;
    transferencia: string;
  };
  desgloseVES: {
    efectivo: string;
    pagoMovil: string;
    punto: string;
    transferencia: string;
  };
  porMetodo: PagoPorMetodo[];
  ingresosEfectivoUSD: string;
  ingresosBancoUSD: string;
  totalIngresosUSD: string;
  montoEsperadoCajaUSD: string;
  totalTransacciones: number;
  tasaCambio: number;
  efectivoRecibido: { USD: string; VES: string };
  verificados: { totalConReferencia: number };
};

export type Producto = {
  id: string;
  sku?: string | null;
  nombre: string;
  descripcion?: string | null;
  categoria?: string | null;
  unidadMedida?: string;
  activo?: boolean;
  esVentaPorPeso?: boolean;
  precioPorKilo?: string | null;
  toleranciaPeso?: string | null;
  stockActual?: number | string;
  stockMinimo?: number | string;
  stockBajoMinimo?: boolean;
  precioVenta: string;
  costoCompra: string;
  tasaImpuesto?: number | string;
  precioUsd?: string;
  precioVes?: string;
  tasaCambio?: number;
  imagenUrl?: string | null;
  /** Precio por kilo ya convertido por el backend (venta por peso). */
  precioPorKiloUsd?: string | null;
  precioPorKiloVes?: string | null;
  /** Campos del endpoint lookup/:codigo */
  precioBase?: string;
  precioExhibicion?: string;
  tasaBcv?: number;
};

export type ProductoMetricas = {
  valorTotalVenta: string;
  valorTotalCosto: string;
  gananciaPotencial: string;
  tasaCambio: number;
  totalProductos: number;
  productosConStock: number;
  productosSinStock: number;
  productosStockBajo: number;
  productosPorReponer: number;
  productosStockNegativo: number;
  productosInactivosConStock: number;
  valorInactivos: string;
};

/** Validaciones de calidad de datos devueltas por GET /productos/integridad. */
export type ValidacionInventario = {
  codigo: string;
  titulo: string;
  descripcion: string;
  severidad: "critica" | "alta" | "media" | "baja";
  cantidad: number;
  datos: Array<Record<string, any>>;
};

export type ProductoIntegridad = {
  resumen: {
    totalProductos: number;
    productosActivos: number;
    productosInactivos: number;
    totalAlertas: number;
    porSeveridad: { critica: number; alta: number; media: number; baja: number };
    estadoGeneral: string;
  };
  validaciones: ValidacionInventario[];
  timestamp: string;
};

/** Alertas de pricing devueltas por GET /productos/alertas. */
export type ProductoAlertas = {
  conIva: Array<{
    id: string;
    sku: string;
    nombre: string;
    tasaImpuesto: number;
    precioVenta: number;
    costoCompra: number;
    unidadMedida: string;
  }>;
  costoMayorAVenta: Array<{
    id: string;
    sku: string;
    nombre: string;
    tasaImpuesto: number;
    precioVenta: number;
    precioReal: number;
    costoCompra: number;
    unidadMedida: string;
    diferencia: number;
  }>;
};

/** Resultado del dry-run de POST /backup/validar (nunca modifica datos). */
export type ValidacionRespaldo = {
  valido: boolean;
  errores: string[];
  advertencias: string[];
  resumen: Record<string, number>;
  version: string | null;
  generadoEn: string | null;
  checksumValido: boolean;
  firmaValida: boolean;
  tenantCoincide: boolean;
  alcance: "EMPRESA" | "GLOBAL";
  tenantRespaldo: {
    empresaRefId?: string | null;
    usuarioPadreId?: string | null;
    nombre?: string | null;
    alcance?: string;
  } | null;
  nombreEmpresaRespaldo: string | null;
  empresaSesion: {
    nombre: string | null;
    empresaRefId: string | null;
    esSuperAdmin: boolean;
  };
};

export type RespuestaImportacion = {
  message: string;
  resumen: Record<string, number>;
  conteos: Record<string, number>;
  version: string;
  tenant: { nombre: string | null; empresaRefId: string | null };
};

export type RespaldoServidor = {
  id: string;
  empresaRefId: string;
  version: string;
  checksum: string;
  firma: string;
  alcance: string;
  estado: string;
  createdAt: string;
};

export type PaqueteMigracion = {
  token: string;
  expiraEn: string;
  paquete: Record<string, any>;
  message: string;
};

export type Cliente = {
  id: string;
  razonSocial: string;
  rifCedula: string;
  direccion?: string | null;
  telefono?: string | null;
  correo?: string | null;
  createdAt?: string;
  _count?: { facturas?: number };
  facturas?: Array<Record<string, any>>;
};

export type Proveedor = {
  id: string;
  nombre: string;
  rif?: string | null;
  contacto?: string | null;
  telefono?: string | null;
  email?: string | null;
  categoria?: string | null;
  notas?: string | null;
  empresaId?: string | null;
  activo?: boolean;
  createdAt?: string;
  updatedAt?: string;
  _count?: { productos?: number };
};

export type ProductoProveedorOferta = {
  id: string;
  productoId: string;
  proveedorId: string;
  skuProveedor?: string | null;
  costoUnitario: string;
  moneda: 'USD' | 'VES' | string;
  unidadCompra: string;
  factorConversion: string;
  costoPorUnidadOriginal: string;
  costoUnitarioUSD: string;
  costoUnitarioUSDPreciso: string;
  esPrincipal: boolean;
  tiempoEntregaDias?: number | null;
  notas?: string | null;
  ultimaActualizacion?: string | null;
  margenEstimadoUSD: string;
  margenEstimadoPct: string;
  esMejorPrecio: boolean;
  diferenciaVsMejorUSD: string;
  proveedor?: {
    id: string;
    nombre: string;
    rif?: string | null;
    telefono?: string | null;
    activo?: boolean;
  };
  producto?: {
    id: string;
    sku: string;
    nombre: string;
    categoria: string;
    unidadMedida: string;
    esVentaPorPeso: boolean;
    precioVenta: string;
    precioPorKilo?: string | null;
    costoCompra: string;
    stockActual: string;
  };
};

export type ComparacionProductoItem = {
  producto: {
    id: string;
    sku: string;
    nombre: string;
    categoria: string;
    unidadMedida: string;
    esVentaPorPeso: boolean;
    precioVenta: string;
    costoCompra: string;
    stockActual: string;
  };
  cantidadProveedores: number;
  mejorPrecioUSD: string | null;
  peorPrecioUSD: string | null;
  ahorroUSD: string;
  ahorroPct: string;
  ofertas: ProductoProveedorOferta[];
};

export type ComparacionPreciosResponse = {
  tasaCambio: number;
  resumen: {
    totalProductosComparados: number;
    productosConMultiples: number;
    ahorroPotencialTotalUSD: string;
  };
  data: ComparacionProductoItem[];
};

export type EstadoTasa = {
  tasa: number | null;
  modo: 'AUTO' | 'MANUAL';
  fuente: string;
  actualizadaEn?: string | null;
  empresaId?: string | null;
  monedaBase?: string;
  monedaExhibicion?: string;
};

export type ConfigSistema = {
  empresa: { nombre: string; rif?: string | null; direccion?: string | null; telefono?: string | null; email?: string | null };
  moneda: {
    simbolo: string;
    codigo: string;
    tasaDolar: number | string;
    monedaBase: string;
    monedaExhibicion: string;
    tasaDolarModo?: string;
    tasaDolarActualizadaEn?: string | null;
  };
  tasaFuente: string;
  ivaDefault?: number;
  tipoDocumento?: string;
};

export type ReporteVentas = {
  periodo: string;
  etiqueta: string;
  total: string;
  impuestos: string;
  subtotal: string;
  cantidadFacturas: number;
  promedioVenta: string;
  agrupacion: Array<{ fecha: string; total: string; cantidad: number }>;
  comparacion: { porcentajeCambio: number; tendencia: string; totalAnterior: string } | null;
  comparacionSubtotal?: string | null;
};

export type ReporteVentasDetalle = {
  periodo: string;
  etiqueta: string;
  moneda: string;
  totalIngresos: string;
  gananciaTotal: string | null;
  facturasConCosto: number;
  facturasSinCosto: number;
  productosConPerdida: Array<Record<string, any>>;
  detalle: Array<Record<string, any>>;
  paginacion: { page: number; limit: number; total: number; totalPages: number };
};

export type ReporteImpuestos = {
  periodo: string;
  totalImpuestos: string;
  baseImponible: string;
  tasaEfectiva: string;
};

export type ReporteGanancias = {
  periodo: string;
  etiqueta: string;
  etiquetaGanancia: string;
  ingresosTotales: string;
  costoVendido: string;
  gananciaBruta: string | null;
  margen: string | null;
  facturasConCosto: number;
  facturasSinCosto: number;
  productosConPerdida: Array<Record<string, any>>;
  gananciaPorProducto: Array<Record<string, any>>;
  comparacion: Record<string, any> | null;
};

export type Usuario = {
  id: string;
  username: string;
  nombre: string;
  rol: string;
  activo: boolean;
  createdAt?: string;
  _count?: { facturas?: number; cierresCaja?: number };
};

export type BitacoraEntry = {
  id: string;
  /** El backend devuelve `creadoEn` desde la auditoría (ver routes/bitacora.js). */
  creadoEn?: string;
  fecha?: string;
  createdAt?: string;
  categoria: string;
  accion: string;
  modulo?: string | null;
  descripcion?: string | null;
  usuario?: { id?: string; username?: string; nombre?: string } | null;
  datosAnteriores?: unknown;
  datosNuevos?: unknown;
};

/** Resultado de la verificación de cadena de hashes de la bitácora (GET /api/bitacora/integridad). */
export type IntegridadBitacora = {
  valido: boolean;
  registroId?: string | null;
  motivo?: string | null;
  registrosVerificados?: number;
  limite?: number;
};

export type Permiso = {
  id: string;
  modulo: string;
  accion: string;
  descripcion?: string | null;
};

export type Cotizacion = {
  id: string;
  numero: string | number;
  fechaEmision: string;
  fechaValidez: string;
  estado: string;
  moneda: string;
  subtotal: string;
  impuestoTotal: string;
  total: string;
  cliente: { id: string; razonSocial: string; rifCedula?: string | null } | null;
  factura?: { numeroFactura?: string | number } | null;
  _count?: { items?: number };
};

export const API = {
  login: (credentials: { username: string; password: string }) =>
    request<{
      token: string;
      refreshToken: string;
      usuario: SessionUser;
      empresa: SessionEmpresa | null;
    }>('/auth/login', { method: 'POST', body: credentials }),

  refresh: () =>
    request<{ token: string; refreshToken: string }>('/auth/refresh', {
      method: 'POST',
      body: { refreshToken: getRefreshToken() || '' },
    }),

  me: () => request<SessionUser>('/auth/me'),

  registrarCliente: (data: { username: string; password: string; nombre: string }) =>
    request<{ message: string; token: string; usuario: SessionUser }>('/auth/register-client', {
      method: 'POST',
      body: data,
    }),

  getDashboardStats: (periodo = 'mes') =>
    request<{
      ingresosDelMes: string;
      facturasVencidas: number;
      productosStockBajo: number;
      facturasRecientes: Array<Record<string, any>>;
      totalesPorEstado: Array<Record<string, any>>;
      ingresosHistorico: Array<Record<string, any>>;
    }>(`/dashboard?periodo=${periodo}`),

  emitirFactura: (data: Record<string, any>) =>
    request<Record<string, any>>('/facturas', { method: 'POST', body: data }),

  /** Consulta un intento de venta por su requestId SIN reenviar el POST. */
  consultarIntentoVenta: (requestId: string) =>
    request<Record<string, any>>(`/facturas/por-request/${encodeURIComponent(requestId)}`),

  getFacturas: (params?: Record<string, string>) => {
    const qs = new URLSearchParams(params ?? {}).toString();
    return request<Paginated<FacturaListRow>>(`/facturas${qs ? `?${qs}` : ''}`);
  },

  getFacturaDetalle: (id: string) => request<FacturaDetalle>(`/facturas/${id}`),

  anularFactura: (
    id: string,
    data: {
      confirmacion: 'anular';
      motivo: string;
      descripcion: string;
      codigoAnulacion?: string | undefined;
    },
  ) => request<FacturaDetalle>(`/facturas/${id}/anular`, { method: 'PATCH', body: data }),

  // Facturas de prueba (códigos tipo "#000123"): lookup y edición de escenarios.
  getFacturaPrueba: (codigo: string) =>
    request<Record<string, any>>(`/facturas-pruebas?codigo=${encodeURIComponent(codigo)}`),

  editarFacturaPrueba: (id: string, data: Record<string, any>) =>
    request<Record<string, any>>(`/facturas-pruebas/${id}`, { method: 'PUT', body: data }),

  getPagos: (params?: Record<string, string>) => {
    const qs = new URLSearchParams(params ?? {}).toString();
    return request<Paginated<PagoRow>>(`/pagos${qs ? `?${qs}` : ''}`);
  },

  getPagosAnulados: (params?: Record<string, string>) => {
    const qs = new URLSearchParams(params ?? {}).toString();
    return request<Paginated<PagoRow>>(`/pagos/anulados${qs ? `?${qs}` : ''}`);
  },

  anularPago: (
    id: string,
    data: {
      confirmacion: 'anular';
      motivo: string;
      descripcion: string;
      codigoAnulacion?: string | undefined;
    },
  ) => request<Record<string, any>>(`/pagos/${id}/anular`, { method: 'PATCH', body: data }),

  /** Registra un pago contra una factura (transacción atómica; idempotencia por requestId). */
  registrarPago: (facturaId: string, data: Record<string, any>, requestId?: string) =>
    request<{ pago: Record<string, any>; factura: Record<string, any> }>(`/pagos`, {
      method: 'POST',
      body: { facturaId, requestId: requestId || `pos-${Date.now()}`, ...data },
    }),

  /** Backfill de tasas BCV en pagos históricos que quedaron sin tasa registrada. */
  backfillTasaBcv: () =>
    request<{ actualizados: number; sinDatos: number; total: number }>('/pagos/backfill-tasa-bcv', {
      method: 'POST',
      body: {},
    }),

  abrirCaja: (data: {
    montoInicialUSD: string;
    montoInicialVES?: string | undefined;
    observaciones?: string | undefined;
  }) => request<CajaStatus>('/caja/open', { method: 'POST', body: data }),

  cerrarCaja: (data: {
    montoFinal?: string | undefined;
    observaciones?: string | undefined;
    arqueoDetalle?: Record<string, any> | undefined;
    /** EMPRESA puede cerrar el turno de un cajero; CAJA siempre es el propio. */
    usuarioId?: string | undefined;
  }) => request<CajaStatus>('/caja/close', { method: 'POST', body: data }),

  getCajaStatus: (params?: { usuarioId?: string }) => {
    const qs = new URLSearchParams(params ?? {}).toString();
    return request<CajaStatus>(`/caja/status${qs ? `?${qs}` : ''}`);
  },

  getCajaPreview: (params?: { usuarioId?: string }) => {
    const qs = new URLSearchParams(params ?? {}).toString();
    return request<CajaPreview>(`/caja/preview${qs ? `?${qs}` : ''}`);
  },

  getCajaHistorial: (params?: Record<string, string>) => {
    const qs = new URLSearchParams(params ?? {}).toString();
    return request<Paginated<CajaStatus>>(`/caja${qs ? `?${qs}` : ''}`);
  },

  getProductos: (params?: Record<string, string>) => {
    const qs = new URLSearchParams(params ?? {}).toString();
    return request<Paginated<Producto>>(`/productos${qs ? `?${qs}` : ''}`);
  },

  getProductoMetricas: () => request<ProductoMetricas>('/productos/metricas'),

  getProductoIntegridad: () => request<ProductoIntegridad>('/productos/integridad'),

  getProductoAlertas: () => request<ProductoAlertas>('/productos/alertas'),

  getProducto: (id: string) => request<Producto>(`/productos/${id}`),

  getProductoProveedores: (id: string) =>
    request<{ tasaCambio: number } & ComparacionProductoItem>(`/productos/${id}/proveedores`),

  lookupProducto: (codigo: string) =>
    request<Producto>(`/productos/lookup/${encodeURIComponent(codigo)}`),

  getCategorias: () => request<string[]>('/productos/categorias'),

  /** Siguiente SKU del correlativo del servidor (GET /productos/next-sku). */
  getNextSku: () => request<{ sku: string }>('/productos/next-sku'),

  crearProducto: (data: Record<string, any>) =>
    request<Producto>('/productos', { method: 'POST', body: data }),

  editarProducto: (id: string, data: Record<string, any>) =>
    request<Producto>(`/productos/${id}`, { method: 'PUT', body: data }),

  ajustarStock: (id: string, data: Record<string, any>) =>
    request<Producto>(`/productos/${id}/stock`, { method: 'PATCH', body: data }),

  getClientes: (params?: Record<string, string>) => {
    const qs = new URLSearchParams(params ?? {}).toString();
    return request<Paginated<Cliente>>(`/clientes${qs ? `?${qs}` : ''}`);
  },

  getCliente: (id: string) => request<Cliente>(`/clientes/${id}`),

  crearCliente: (data: Record<string, any>) =>
    request<Cliente>('/clientes', { method: 'POST', body: data }),

  editarCliente: (id: string, data: Record<string, any>) =>
    request<Cliente>(`/clientes/${id}`, { method: 'PUT', body: data }),

  getProveedores: (params?: Record<string, string>) => {
    const qs = new URLSearchParams(params ?? {}).toString();
    return request<Paginated<Proveedor>>(`/proveedores${qs ? `?${qs}` : ''}`);
  },

  crearProveedor: (data: Record<string, any>) =>
    request<Proveedor>('/proveedores', { method: 'POST', body: data }),

  editarProveedor: (id: string, data: Record<string, any>) =>
    request<Proveedor>(`/proveedores/${id}`, { method: 'PUT', body: data }),

  eliminarProveedor: (id: string) =>
    request<void>(`/proveedores/${id}`, { method: 'DELETE' }),

  eliminarCliente: (id: string) =>
    request<void>(`/clientes/${id}`, { method: 'DELETE' }),

  eliminarUsuario: (id: string) =>
    request<{ message: string; usuario?: Record<string, any> }>(`/usuarios/${id}`, { method: 'DELETE' }),

  getProveedorProductos: (proveedorId: string) =>
    request<{ proveedor: Proveedor; tasaCambio: number; data: ProductoProveedorOferta[] }>(
      `/proveedores/${proveedorId}/productos`,
    ),

  guardarProveedorProducto: (proveedorId: string, data: Record<string, any>) =>
    request<ProductoProveedorOferta>(`/proveedores/${proveedorId}/productos`, {
      method: 'POST',
      body: data,
    }),

  editarProveedorProducto: (proveedorId: string, productoId: string, data: Record<string, any>) =>
    request<ProductoProveedorOferta>(`/proveedores/${proveedorId}/productos/${productoId}`, {
      method: 'PUT',
      body: data,
    }),

  eliminarProveedorProducto: (proveedorId: string, productoId: string) =>
    request<{ ok: boolean }>(`/proveedores/${proveedorId}/productos/${productoId}`, {
      method: 'DELETE',
    }),

  aplicarCostoProveedor: (proveedorId: string, productoId: string) =>
    request<ProductoProveedorOferta>(
      `/proveedores/${proveedorId}/productos/${productoId}/aplicar-costo`,
      { method: 'POST' },
    ),

  compararPreciosProveedores: (params?: Record<string, string>) => {
    const qs = new URLSearchParams(params ?? {}).toString();
    return request<ComparacionPreciosResponse>(`/proveedores/comparar${qs ? `?${qs}` : ''}`);
  },

  getCxcResumen: () =>
    request<{
      totalPendienteUSD: string;
      totalPendiente: string;
      cantidadPendientes: number;
      totalVencidoUSD: string;
      totalVencido: string;
      cantidadVencidas: number;
      porEstado: Array<{ estado: string; monto: string; montoUSD: string; cantidad: number }>;
      agingUSD: Record<string, string>;
      aging: Record<string, string>;
    }>('/cxc/resumen'),

  getCxc: (params?: Record<string, string>) => {
    const qs = new URLSearchParams(params ?? {}).toString();
    return request<CuentasCxcResponse>(`/cxc${qs ? `?${qs}` : ''}`);
  },

  getCxcDetalle: (id: string) => request<CuentaCxC>(`/cxc/${id}`),

  /** Cuentas por cobrar de un cliente específico (sin paginación de listados). */
  getCxcCliente: (clienteId: string) =>
    request<{ data: CuentaCxC[]; totalPendiente: string }>(`/cxc/cliente/${encodeURIComponent(clienteId)}`),

  // Cotiza un abono sin cobrarlo: el backend devuelve la tasa y las
  // equivalencias en USD y VES. El frontend nunca recalcula la conversión.
  getCxcConversion: (id: string, params?: { monto?: string; moneda?: string }) => {
    const qs = new URLSearchParams(
      Object.fromEntries(Object.entries(params ?? {}).filter(([, v]) => v !== undefined && v !== '')),
    ).toString();
    return request<CxcConversion>(`/cxc/${id}/conversion${qs ? `?${qs}` : ''}`);
  },

  registrarPagoCxc: (id: string, data: Record<string, any>) =>
    request<{
      pago: Record<string, any> & { descripcion?: string | null };
      conversion: ConversionAplicada;
      cuenta: CuentaCxC;
    }>(`/cxc/${id}/pago`, { method: 'POST', body: data }),

  registrarGestionCxc: (id: string, data: { accion: string; notas: string }) =>
    request<Record<string, any>>(`/cxc/${id}/gestion`, { method: 'POST', body: data }),

  // El backend devuelve text/csv, no JSON: se descarga con el token en la
  // cabecera en vez de usar `request` (que intentaría parsear la respuesta).
  getTasa: () => request<EstadoTasa>('/tasa'),

  getTasaBcv: () => request<{ tasa: number; fuente: string }>('/tasa/bcv'),

  getTasaHistorico: (fecha: string) =>
    request<{ fecha: string; tasa: number }>(`/tasa/historico?fecha=${encodeURIComponent(fecha)}`),

  actualizarTasaBcv: () => request<EstadoTasa>('/tasa/actualizar', { method: 'POST' }),

  guardarTasa: (data: { tasaDolar?: number; modo?: 'AUTO' | 'MANUAL' }) =>
    request<EstadoTasa>('/tasa', { method: 'PUT', body: data }),

  getConfig: () => request<ConfigSistema>('/config'),

  guardarConfigEmpresa: (id: string, data: Record<string, any>) =>
    request<Record<string, any>>(`/config/empresas/${id}/config`, { method: 'PUT', body: data }),

  getReporteVentas: (params?: Record<string, string>) => {
    const qs = new URLSearchParams(params ?? {}).toString();
    return request<ReporteVentas>(`/reportes/ventas${qs ? `?${qs}` : ''}`);
  },

  getReporteVentasDetalle: (params?: Record<string, string>) => {
    const qs = new URLSearchParams(params ?? {}).toString();
    return request<ReporteVentasDetalle>(`/reportes/ventas-detalle${qs ? `?${qs}` : ''}`);
  },

  getReporteImpuestos: (params?: Record<string, string>) => {
    const qs = new URLSearchParams(params ?? {}).toString();
    return request<ReporteImpuestos>(`/reportes/impuestos${qs ? `?${qs}` : ''}`);
  },

  getReporteGanancias: (params?: Record<string, string>) => {
    const qs = new URLSearchParams(params ?? {}).toString();
    return request<ReporteGanancias>(`/reportes/ganancias${qs ? `?${qs}` : ''}`);
  },

  getReporteCaja: () => request<Record<string, any>>('/reportes/caja'),

  getReporteInversion: () => request<Record<string, any>>('/reportes/inversion'),

  getProductosTop: (params?: Record<string, string>) => {
    const qs = new URLSearchParams(params ?? {}).toString();
    return request<Paginated<{ nombre: string; sku?: string; cantidadVendida: number; ingresos: string }>>(
      `/reportes/productos-top${qs ? `?${qs}` : ''}`,
    );
  },

  getClientesTop: (params?: Record<string, string>) => {
    const qs = new URLSearchParams(params ?? {}).toString();
    return request<Paginated<{ nombre: string; rif?: string; cantidadFacturas: number; totalCompras: string }>>(
      `/reportes/clientes-top${qs ? `?${qs}` : ''}`,
    );
  },

  getUsuarios: (params?: Record<string, string>) => {
    const qs = new URLSearchParams(params ?? {}).toString();
    return request<Paginated<Usuario>>(`/usuarios${qs ? `?${qs}` : ''}`);
  },

  crearUsuario: (data: Record<string, any>) => request<Usuario>('/usuarios', { method: 'POST', body: data }),

  editarUsuario: (id: string, data: Record<string, any>) =>
    request<Usuario>(`/usuarios/${id}`, { method: 'PUT', body: data }),

  getFiscalStatus: () => request<Record<string, any>>('/fiscal/status'),

  getFiscalConfig: () => request<Record<string, any>>('/fiscal/config'),

  conectarFiscal: (data: { port?: number; baudRate?: number; marca?: string }) =>
    request<Record<string, any>>('/fiscal/connect', { method: 'POST', body: data }),

  desconectarFiscal: () =>
    request<Record<string, any>>('/fiscal/disconnect', { method: 'POST' }),

  reporteFiscalX: () => request<Record<string, any>>('/fiscal/reporte-x', { method: 'POST' }),

  reporteFiscalZ: () => request<Record<string, any>>('/fiscal/reporte-z', { method: 'POST' }),

  imprimirFiscal: (facturaId: string) =>
    request<Record<string, any>>(`/fiscal/imprimir/${encodeURIComponent(facturaId)}`, {
      method: 'POST',
    }),

  getMovimientos: (params?: Record<string, string>) => {
    const qs = new URLSearchParams(params ?? {}).toString();
    return request<Paginated<{ id: string; tipo: string; tipoAfectacion: string; categoria: string; accion: string; modulo: string; entidad: string; entidadId: string | null; usuarioId: string | null; usuarioNombre: string | null; usuarioRol: string | null; descripcion: string; monto: string | null; fecha: string; referencia: string | null; productoId: string | null; productoNombre: string | null; cantidad: number | null; unidadMedida: string | null; stockAnterior: number | null; stockNuevo: number | null }>>(
      `/productos/movimientos${qs ? `?${qs}` : ''}`,
    );
  },

  getBitacora: (params?: Record<string, string>) => {
    const qs = new URLSearchParams(params ?? {}).toString();
    return request<{ datos: BitacoraEntry[]; siguienteCursor: string | null }>(`/bitacora${qs ? `?${qs}` : ''}`);
  },

  getIntegridadBitacora: () => request<IntegridadBitacora>('/bitacora/integridad'),

  /** Catálogo de permisos (modulo + accion) del sistema. Lo consume el contexto de roles. */
  getPermisos: () => request<Permiso[]>('/roles/permisos'),

  getCotizaciones: (params?: Record<string, string>) => {
    const qs = new URLSearchParams(params ?? {}).toString();
    return request<Paginated<Cotizacion>>(`/cotizaciones${qs ? `?${qs}` : ''}`);
  },

  crearCotizacion: (data: Record<string, any>) =>
    request<Cotizacion>('/cotizaciones', { method: 'POST', body: data }),

  convertirCotizacion: (id: string, data: Record<string, any> = {}) =>
    request<Record<string, any>>(`/cotizaciones/${id}/convert`, { method: 'POST', body: data }),

  getActivaciones: (params?: Record<string, string>) => {
    const qs = new URLSearchParams(params ?? {}).toString();
    return request<Array<Record<string, any>>>(`/activaciones${qs ? `?${qs}` : ''}`);
  },

  getActivacionesEmpresas: () =>
    request<Array<Record<string, any>>>('/activaciones/empresas'),

  getActivacionesSalud: () => request<Array<Record<string, any>>>('/activaciones/salud'),

  getActivacionesAuditoria: (params?: Record<string, string>) => {
    const qs = new URLSearchParams(params ?? {}).toString();
    return request<Paginated<Record<string, any>>>(`/activaciones/auditoria${qs ? `?${qs}` : ''}`);
  },

  aprobarActivacion: (id: string, data: Record<string, any>) =>
    request<Record<string, any>>(`/activaciones/${id}/aprobar`, { method: 'PUT', body: data }),

  rechazarActivacion: (id: string, data: Record<string, any>) =>
    request<Record<string, any>>(`/activaciones/${id}/rechazar`, { method: 'PUT', body: data }),

  setEmpresaEstado: (id: string, data: { activo: boolean }) =>
    request<Record<string, any>>(`/activaciones/empresas/${id}/estado`, { method: 'PUT', body: data }),

  /** Restaura una empresa archivada y cancela su borrado programado. */
  restaurarEmpresa: (id: string) =>
    request<{ message: string }>(`/activaciones/empresas/${id}/restaurar`, { method: 'POST', body: {} }),

  /** Lista de cuentas del panel Super Admin (incluye archivadas, paginado). */
  getActivacionesUsuarios: (params?: Record<string, string>) => {
    const qs = new URLSearchParams(params ?? {}).toString();
    return request<Paginated<Record<string, any>>>('/activaciones/usuarios' + (qs ? `?${qs}` : ''));
  },

  /** Restaura una cuenta de usuario archivada. */
  restaurarUsuario: (id: string) =>
    request<{ message: string }>(`/activaciones/usuarios/${id}/restaurar`, { method: 'POST', body: {} }),

  /** Cambia la contraseña de cualquier usuario e invalida sus sesiones. */
  resetPasswordUsuario: (id: string, newPassword: string) =>
    request<{ message: string }>(`/activaciones/usuarios/${id}/reset-password`, {
      method: 'PUT',
      body: { newPassword },
    }),

  activarEmpresaManual: (id: string, planType: string, meses: number, dias?: number) =>
    request<Record<string, any>>(`/activaciones/${id}/activar-manual`, {
      method: 'PUT',
      body: { plan_type: planType, meses, dias },
    }),

  // B2B (App Empresa → backend): activación de suscripción con API key.
  // La clave ya no se envía automáticamente desde el frontend por seguridad;
  // el backend la gestiona por separado. Si es necesario reactuar este flujo,
  // deberás implementar un endpoint propio para entregar la clave o usarla
  // desde el backend directamente.
  activateB2BSubscription: (data: {
    saas_user_id: string;
    plan_type: 'monthly' | 'lifetime';
    payment_reference: string;
    valid_until?: string;
  }) =>
    request<Record<string, any>>('/v1/b2b/activate-subscription', {
      method: 'POST',
      body: data,
    }),

  // B2B: estado de suscripción de un usuario (App Empresa consulta su estado).
  getB2BUserStatus: (userId: string) =>
    request<Record<string, any>>(`/v1/b2b/user-status/${encodeURIComponent(userId)}`, {
      // headers: { 'X-Api-Key': getB2BApiKey() }, // Quitado por seguridad
    }),

  // Activaciones — gestión de promociones (SUPER_ADMIN)
  getPromociones: () => request<Array<Record<string, any>>>('/activaciones/promociones'),

  crearPromocion: (data: Record<string, any>) =>
    request<Record<string, any>>('/activaciones/promociones', { method: 'POST', body: data }),

  actualizarPromocion: (id: string, data: Record<string, any>) =>
    request<Record<string, any>>(`/activaciones/promociones/${id}`, { method: 'PUT', body: data }),

  eliminarPromocion: (id: string) =>
    request<Record<string, any>>(`/activaciones/promociones/${id}`, { method: 'DELETE' }),

  // Activaciones — noticias/anuncios para la Landing Page (SUPER_ADMIN)
  getNoticias: () => request<Array<Record<string, any>>>('/activaciones/noticias'),

  crearNoticia: (data: Record<string, any>) =>
    request<Record<string, any>>('/activaciones/noticias', { method: 'POST', body: data }),

  actualizarNoticia: (id: string, data: Record<string, any>) =>
    request<Record<string, any>>(`/activaciones/noticias/${id}`, { method: 'PUT', body: data }),

  eliminarNoticia: (id: string) =>
    request<Record<string, any>>(`/activaciones/noticias/${id}`, { method: 'DELETE' }),

  // Activaciones — archivados (purga definitiva de empresas/usuarios archivados)
  purgarArchivados: () =>
    request<{ message: string; empresas?: number[]; usuarios?: number[] }>('/activaciones/archivados/purgar', {
      method: 'POST',
      body: {},
    }),

  // Activaciones — comprobantes de pago (imágenes servidas por el backend)
  getComprobante: async (archivo: string): Promise<Blob> => {
    const response = await api.get<Blob>(`/activaciones/comprobantes/${encodeURIComponent(archivo)}`, {
      responseType: 'blob',
    });
    return response.data;
  },

  reportarPago: (data: {
    metodoPago: string;
    referencia: string;
    plan?: string;
    whatsapp?: string;
    nombreEmpresa?: string;
    dataUrlComprobante?: string;
    montoHecho?: string | number;
    telefonoEmisor?: string;
  }) =>
    request<Record<string, any>>('/auth/reportar-pago', { method: 'POST', body: data }),

  downloadBackup: async (): Promise<Blob> => {
    // Se usa el cliente axios (no fetch directo) para heredar el interceptor
    // de renovación ante 401: antes un token vencido dejaba el respaldo sin
    // generar y sin mensaje útil.
    const response = await api.request<Blob>({
      url: '/backup/export',
      method: 'GET',
      responseType: 'blob',
    });
    return response.data;
  },

  validarBackup: (payload: Record<string, any>) =>
    request<ValidacionRespaldo>('/backup/validar', { method: 'POST', body: payload }),

  importarBackup: (payload: Record<string, any>) =>
    request<RespuestaImportacion>('/backup/import', { method: 'POST', body: payload }),

  getHistorialRespaldos: () =>
    request<{ data: RespaldoServidor[] }>('/backup/historial'),

  crearMigracion: () =>
    request<PaqueteMigracion>('/backup/migracion/crear', { method: 'POST', body: {} }),

  aplicarMigracion: (payload: Record<string, any>) =>
    request<RespuestaImportacion>('/backup/migracion/aplicar', { method: 'POST', body: payload }),

  revocarMigracion: (token: string) =>
    request<{ message: string }>('/backup/migracion/revocar', { method: 'POST', body: { token } }),

  getVersionManifest: async (): Promise<Record<string, any>> => {
    const response = await fetch('/descargas/version.json', { cache: 'no-store' });
    if (!response.ok) throw new ApiError('No hay un manifiesto de versión publicado.', response.status);
    return (await response.json()) as Record<string, any>;
  },

  downloadCxcExport: async (params?: Record<string, string>): Promise<Blob> => {
    const qs = new URLSearchParams(params ?? {}).toString();
    const token = (typeof window !== 'undefined' && window.localStorage.getItem(TOKEN_KEY)) || null;
    const response = await fetch(`${API_URL}/cxc/export${qs ? `?${qs}` : ''}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!response.ok) {
      const data = (await response.json().catch(() => null)) as
        | { message?: string; error?: string }
        | null;
      throw new ApiError(
        data?.message || data?.error || 'No se pudo exportar el reporte de cuentas por cobrar.',
        response.status,
      );
    }
    return response.blob();
  },
};
