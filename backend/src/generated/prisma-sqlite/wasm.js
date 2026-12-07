
Object.defineProperty(exports, "__esModule", { value: true });

const {
  Decimal,
  objectEnumValues,
  makeStrictEnum,
  Public,
  getRuntime,
  skip
} = require('./runtime/index-browser.js')


const Prisma = {}

exports.Prisma = Prisma
exports.$Enums = {}

/**
 * Prisma Client JS version: 5.22.0
 * Query Engine version: 605197351a3c8bdd595af2d2a9bc3025bca48ea2
 */
Prisma.prismaVersion = {
  client: "5.22.0",
  engine: "605197351a3c8bdd595af2d2a9bc3025bca48ea2"
}

Prisma.PrismaClientKnownRequestError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`PrismaClientKnownRequestError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)};
Prisma.PrismaClientUnknownRequestError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`PrismaClientUnknownRequestError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.PrismaClientRustPanicError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`PrismaClientRustPanicError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.PrismaClientInitializationError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`PrismaClientInitializationError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.PrismaClientValidationError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`PrismaClientValidationError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.NotFoundError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`NotFoundError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.Decimal = Decimal

/**
 * Re-export of sql-template-tag
 */
Prisma.sql = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`sqltag is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.empty = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`empty is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.join = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`join is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.raw = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`raw is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.validator = Public.validator

/**
* Extensions
*/
Prisma.getExtensionContext = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`Extensions.getExtensionContext is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.defineExtension = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`Extensions.defineExtension is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}

/**
 * Shorthand utilities for JSON filtering
 */
Prisma.DbNull = objectEnumValues.instances.DbNull
Prisma.JsonNull = objectEnumValues.instances.JsonNull
Prisma.AnyNull = objectEnumValues.instances.AnyNull

Prisma.NullTypes = {
  DbNull: objectEnumValues.classes.DbNull,
  JsonNull: objectEnumValues.classes.JsonNull,
  AnyNull: objectEnumValues.classes.AnyNull
}



/**
 * Enums
 */

exports.Prisma.TransactionIsolationLevel = makeStrictEnum({
  Serializable: 'Serializable'
});

exports.Prisma.EmpresaScalarFieldEnum = {
  id: 'id',
  nombre: 'nombre',
  rif: 'rif',
  direccion: 'direccion',
  telefono: 'telefono',
  email: 'email',
  monedaSimbolo: 'monedaSimbolo',
  monedaCodigo: 'monedaCodigo',
  tasaDolar: 'tasaDolar',
  tasaDolarModo: 'tasaDolarModo',
  tasaDolarActualizadaEn: 'tasaDolarActualizadaEn',
  activo: 'activo',
  subscriptionStatus: 'subscriptionStatus',
  planType: 'planType',
  trialStartsAt: 'trialStartsAt',
  trialEndsAt: 'trialEndsAt',
  currentPeriodEnd: 'currentPeriodEnd',
  archivedAt: 'archivedAt',
  scheduledDeletionAt: 'scheduledDeletionAt',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.RolScalarFieldEnum = {
  id: 'id',
  empresaId: 'empresaId',
  nombre: 'nombre',
  descripcion: 'descripcion',
  createdAt: 'createdAt'
};

exports.Prisma.PermisoScalarFieldEnum = {
  id: 'id',
  modulo: 'modulo',
  accion: 'accion',
  descripcion: 'descripcion'
};

exports.Prisma.RolPermisoScalarFieldEnum = {
  rolId: 'rolId',
  permisoId: 'permisoId'
};

exports.Prisma.AuditLogScalarFieldEnum = {
  id: 'id',
  empresaId: 'empresaId',
  usuarioId: 'usuarioId',
  accion: 'accion',
  entidad: 'entidad',
  entidadId: 'entidadId',
  datosAnteriores: 'datosAnteriores',
  datosNuevos: 'datosNuevos',
  ipAddress: 'ipAddress',
  userAgent: 'userAgent',
  createdAt: 'createdAt'
};

exports.Prisma.ClienteScalarFieldEnum = {
  id: 'id',
  razonSocial: 'razonSocial',
  rifCedula: 'rifCedula',
  direccion: 'direccion',
  telefono: 'telefono',
  correo: 'correo',
  empresaId: 'empresaId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.ProveedorScalarFieldEnum = {
  id: 'id',
  nombre: 'nombre',
  rif: 'rif',
  contacto: 'contacto',
  telefono: 'telefono',
  email: 'email',
  categoria: 'categoria',
  notas: 'notas',
  empresaId: 'empresaId',
  activo: 'activo',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.ProductoScalarFieldEnum = {
  id: 'id',
  sku: 'sku',
  nombre: 'nombre',
  descripcion: 'descripcion',
  imagenUrl: 'imagenUrl',
  unidadMedida: 'unidadMedida',
  stockActual: 'stockActual',
  stockMinimo: 'stockMinimo',
  esVentaPorPeso: 'esVentaPorPeso',
  precioPorKilo: 'precioPorKilo',
  toleranciaPeso: 'toleranciaPeso',
  precioVenta: 'precioVenta',
  costoCompra: 'costoCompra',
  tasaImpuesto: 'tasaImpuesto',
  categoria: 'categoria',
  activo: 'activo',
  empresaId: 'empresaId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.ProductoProveedorScalarFieldEnum = {
  id: 'id',
  empresaId: 'empresaId',
  productoId: 'productoId',
  proveedorId: 'proveedorId',
  skuProveedor: 'skuProveedor',
  costoUnitario: 'costoUnitario',
  moneda: 'moneda',
  unidadCompra: 'unidadCompra',
  factorConversion: 'factorConversion',
  esPrincipal: 'esPrincipal',
  tiempoEntregaDias: 'tiempoEntregaDias',
  notas: 'notas',
  ultimaActualizacion: 'ultimaActualizacion',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.FacturaScalarFieldEnum = {
  id: 'id',
  numeroFactura: 'numeroFactura',
  clienteId: 'clienteId',
  usuarioId: 'usuarioId',
  empresaId: 'empresaId',
  fechaEmision: 'fechaEmision',
  fechaVencimiento: 'fechaVencimiento',
  subtotal: 'subtotal',
  impuestoTotal: 'impuestoTotal',
  total: 'total',
  estado: 'estado',
  moneda: 'moneda',
  tasaCambio: 'tasaCambio',
  cuotasTotales: 'cuotasTotales',
  observaciones: 'observaciones',
  anuladoPor: 'anuladoPor',
  motivoAnulacion: 'motivoAnulacion',
  descripcionAnulacion: 'descripcionAnulacion',
  fechaAnulacion: 'fechaAnulacion',
  tasaAnulacion: 'tasaAnulacion',
  requestId: 'requestId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.ItemFacturaScalarFieldEnum = {
  id: 'id',
  facturaId: 'facturaId',
  productoId: 'productoId',
  descripcionHistorica: 'descripcionHistorica',
  cantidad: 'cantidad',
  unidadMedida: 'unidadMedida',
  pesoReal: 'pesoReal',
  precioUnitarioHistorico: 'precioUnitarioHistorico',
  costoUnitarioHistoricoUSD: 'costoUnitarioHistoricoUSD',
  tasaImpuestoAplicada: 'tasaImpuestoAplicada',
  subtotalLinea: 'subtotalLinea',
  impuestoLinea: 'impuestoLinea',
  totalLinea: 'totalLinea',
  createdAt: 'createdAt'
};

exports.Prisma.PagoScalarFieldEnum = {
  id: 'id',
  facturaId: 'facturaId',
  monto: 'monto',
  monedaPago: 'monedaPago',
  metodoPago: 'metodoPago',
  referenciaTransaccion: 'referenciaTransaccion',
  fechaPago: 'fechaPago',
  notas: 'notas',
  tasaBCV: 'tasaBCV',
  estado: 'estado',
  motivoAnulacion: 'motivoAnulacion',
  descripcionAnulacion: 'descripcionAnulacion',
  anuladoPor: 'anuladoPor',
  fechaAnulacion: 'fechaAnulacion',
  createdAt: 'createdAt'
};

exports.Prisma.CorrelativoScalarFieldEnum = {
  id: 'id',
  nombre: 'nombre',
  valor: 'valor'
};

exports.Prisma.CierreCajaScalarFieldEnum = {
  id: 'id',
  usuarioId: 'usuarioId',
  empresaId: 'empresaId',
  fechaApertura: 'fechaApertura',
  fechaCierre: 'fechaCierre',
  montoInicial: 'montoInicial',
  montoFinal: 'montoFinal',
  ingresosEfectivo: 'ingresosEfectivo',
  ingresosBanco: 'ingresosBanco',
  ingresosEfectivoVES: 'ingresosEfectivoVES',
  ingresosBancoVES: 'ingresosBancoVES',
  estado: 'estado',
  observaciones: 'observaciones',
  arqueoDetalle: 'arqueoDetalle',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.CotizacionScalarFieldEnum = {
  id: 'id',
  numero: 'numero',
  clienteId: 'clienteId',
  usuarioId: 'usuarioId',
  empresaId: 'empresaId',
  fechaEmision: 'fechaEmision',
  fechaValidez: 'fechaValidez',
  subtotal: 'subtotal',
  impuestoTotal: 'impuestoTotal',
  total: 'total',
  moneda: 'moneda',
  estado: 'estado',
  facturaId: 'facturaId'
};

exports.Prisma.ItemCotizacionScalarFieldEnum = {
  id: 'id',
  cotizacionId: 'cotizacionId',
  productoId: 'productoId',
  descripcion: 'descripcion',
  cantidad: 'cantidad',
  precioUnitario: 'precioUnitario',
  totalLinea: 'totalLinea'
};

exports.Prisma.UsuarioScalarFieldEnum = {
  id: 'id',
  username: 'username',
  passwordHash: 'passwordHash',
  nombre: 'nombre',
  email: 'email',
  rol: 'rol',
  rolId: 'rolId',
  activo: 'activo',
  empresaId: 'empresaId',
  empresaRefId: 'empresaRefId',
  subscriptionStatus: 'subscriptionStatus',
  planType: 'planType',
  trialStartsAt: 'trialStartsAt',
  trialEndsAt: 'trialEndsAt',
  currentPeriodEnd: 'currentPeriodEnd',
  mfaEnabled: 'mfaEnabled',
  mfaSecret: 'mfaSecret',
  sessionVersion: 'sessionVersion',
  refreshTokenId: 'refreshTokenId',
  sudoModeExpiresAt: 'sudoModeExpiresAt',
  registrationIp: 'registrationIp',
  registrationLatitude: 'registrationLatitude',
  registrationLongitude: 'registrationLongitude',
  lastLoginIp: 'lastLoginIp',
  lastLoginAt: 'lastLoginAt',
  deletedAt: 'deletedAt',
  scheduledDeletionAt: 'scheduledDeletionAt',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.SolicitudActivacionScalarFieldEnum = {
  id: 'id',
  usuarioId: 'usuarioId',
  plan: 'plan',
  metodoPago: 'metodoPago',
  referencia: 'referencia',
  estado: 'estado',
  notas: 'notas',
  revisadoPor: 'revisadoPor',
  revisadoEn: 'revisadoEn',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.NoticiaScalarFieldEnum = {
  id: 'id',
  titulo: 'titulo',
  subtitulo: 'subtitulo',
  contenido: 'contenido',
  imagenUrl: 'imagenUrl',
  videoUrl: 'videoUrl',
  categoria: 'categoria',
  destacado: 'destacado',
  publicado: 'publicado',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.PromocionScalarFieldEnum = {
  id: 'id',
  codigo: 'codigo',
  titulo: 'titulo',
  descripcion: 'descripcion',
  descuentoPorc: 'descuentoPorc',
  diasExtraTrial: 'diasExtraTrial',
  planDestino: 'planDestino',
  usosMaximos: 'usosMaximos',
  usosActuales: 'usosActuales',
  fechaFin: 'fechaFin',
  activo: 'activo',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.CuentaPorCobrarScalarFieldEnum = {
  id: 'id',
  empresaId: 'empresaId',
  facturaId: 'facturaId',
  clienteId: 'clienteId',
  usuarioId: 'usuarioId',
  montoOriginal: 'montoOriginal',
  montoCobrado: 'montoCobrado',
  montoPendiente: 'montoPendiente',
  fechaEmision: 'fechaEmision',
  fechaVencimiento: 'fechaVencimiento',
  estado: 'estado',
  diasVencido: 'diasVencido',
  ultimaGestion: 'ultimaGestion',
  notas: 'notas',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.GestionCobranzaScalarFieldEnum = {
  id: 'id',
  cuentaPorCobrarId: 'cuentaPorCobrarId',
  empresaId: 'empresaId',
  usuarioId: 'usuarioId',
  accion: 'accion',
  notas: 'notas',
  fecha: 'fecha',
  createdAt: 'createdAt'
};

exports.Prisma.SortOrder = {
  asc: 'asc',
  desc: 'desc'
};

exports.Prisma.NullsOrder = {
  first: 'first',
  last: 'last'
};


exports.Prisma.ModelName = {
  Empresa: 'Empresa',
  Rol: 'Rol',
  Permiso: 'Permiso',
  RolPermiso: 'RolPermiso',
  AuditLog: 'AuditLog',
  Cliente: 'Cliente',
  Proveedor: 'Proveedor',
  Producto: 'Producto',
  ProductoProveedor: 'ProductoProveedor',
  Factura: 'Factura',
  ItemFactura: 'ItemFactura',
  Pago: 'Pago',
  Correlativo: 'Correlativo',
  CierreCaja: 'CierreCaja',
  Cotizacion: 'Cotizacion',
  ItemCotizacion: 'ItemCotizacion',
  Usuario: 'Usuario',
  SolicitudActivacion: 'SolicitudActivacion',
  Noticia: 'Noticia',
  Promocion: 'Promocion',
  CuentaPorCobrar: 'CuentaPorCobrar',
  GestionCobranza: 'GestionCobranza'
};

/**
 * This is a stub Prisma Client that will error at runtime if called.
 */
class PrismaClient {
  constructor() {
    return new Proxy(this, {
      get(target, prop) {
        let message
        const runtime = getRuntime()
        if (runtime.isEdge) {
          message = `PrismaClient is not configured to run in ${runtime.prettyName}. In order to run Prisma Client on edge runtime, either:
- Use Prisma Accelerate: https://pris.ly/d/accelerate
- Use Driver Adapters: https://pris.ly/d/driver-adapters
`;
        } else {
          message = 'PrismaClient is unable to run in this browser environment, or has been bundled for the browser (running in `' + runtime.prettyName + '`).'
        }
        
        message += `
If this is unexpected, please open an issue: https://pris.ly/prisma-prisma-bug-report`

        throw new Error(message)
      }
    })
  }
}

exports.PrismaClient = PrismaClient

Object.assign(exports, Prisma)
