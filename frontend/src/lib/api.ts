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

    if (error.response?.status === 403) {
      const data = (error.response.data ?? {}) as
        | { error?: string; message?: string; code?: string; fields?: Record<string, string>; details?: unknown }
        | undefined;
      const safeData = data || {};
      if (safeData.code === 'PAYMENT_REQUIRED') {
        dispatchAuthEvent('subscription:expired');
        throw new ApiError(
          safeData.message || 'Debe cancelar la mensualidad para continuar utilizando el sistema.',
          403,
          undefined,
          'PAYMENT_REQUIRED',
          safeData,
        );
      }
    }

    return Promise.reject(error);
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
    cantidad?: string | number;
    totalLinea?: string;
    producto?: { id?: string; sku?: string; nombre?: string } | null;
  }>;
  pagosAnulados?: Array<Record<string, any>>;
  observaciones?: string | null;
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
  usuario?: { id: string; username: string; nombre: string; rol?: string } | null;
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

  getCajaStatus: () => request<CajaStatus>('/caja/status'),

  emitirFactura: (data: Record<string, any>) =>
    request<Record<string, any>>('/facturas', { method: 'POST', body: data }),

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

  abrirCaja: (data: {
    montoInicialUSD: string;
    montoInicialVES?: string | undefined;
    observaciones?: string | undefined;
  }) => request<CajaStatus>('/caja/open', { method: 'POST', body: data }),

  cerrarCaja: (data: {
    montoFinal?: string | undefined;
    observaciones?: string | undefined;
  }) => request<CajaStatus>('/caja/close', { method: 'POST', body: data }),

  getCajaPreview: () => request<Record<string, any>>('/caja/preview'),

  getCajaHistorial: (params?: Record<string, string>) => {
    const qs = new URLSearchParams(params ?? {}).toString();
    return request<Paginated<CajaStatus>>(`/caja${qs ? `?${qs}` : ''}`);
  },

  getProductos: (params?: Record<string, string>) => {
    const qs = new URLSearchParams(params ?? {}).toString();
    return request<Paginated<Producto>>(`/productos${qs ? `?${qs}` : ''}`);
  },

  getProductoMetricas: () => request<ProductoMetricas>('/productos/metricas'),

  getProducto: (id: string) => request<Producto>(`/productos/${id}`),

  lookupProducto: (codigo: string) =>
    request<Producto>(`/productos/lookup/${encodeURIComponent(codigo)}`),

  getCategorias: () => request<string[]>('/productos/categorias'),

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

  activarEmpresaManual: (id: string, planType: string, meses: number, dias?: number) =>
    request<Record<string, any>>(`/activaciones/${id}/activar-manual`, {
      method: 'PUT',
      body: { plan_type: planType, meses, dias },
    }),

  reportarPago: (data: {
    metodoPago: string;
    referencia: string;
    plan?: string;
    whatsapp?: string;
    nombreEmpresa?: string;
    dataUrlComprobante?: string;
    montoHecho?: string;
    telefonoEmisor?: string;
  }) =>
    request<Record<string, any>>('/auth/reportar-pago', { method: 'POST', body: data }),

  downloadBackup: async (): Promise<Blob> => {
    const token = (typeof window !== 'undefined' && window.localStorage.getItem(TOKEN_KEY)) || null;
    const response = await fetch(`${API_URL}/backup/export`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!response.ok) {
      const data = (await response.json().catch(() => null)) as { message?: string; error?: string } | null;
      throw new ApiError(data?.message || data?.error || 'No se pudo generar el respaldo.', response.status);
    }
    return response.blob();
  },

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
