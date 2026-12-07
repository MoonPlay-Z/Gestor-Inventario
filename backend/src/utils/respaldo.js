/**
 * Utilidades puras del módulo de respaldos (sin acceso a BD).
 *
 * v3 = sobre firmado: el tenant, la configuración de la empresa y los datos
 * quedan DENTRO del checksum, y el checksum se autentica con HMAC(JWT_SECRET).
 * Así una empresa no puede editar la cabecera de tenant de un respaldo ajeno
 * y adoptarlo como propio: cambiar una sola coma invalida checksum o firma.
 */
const crypto = require('crypto');

const VERSION_RESPALDO = '3.0.0';
const SCHEMA_VERSION = 3;
const VERSIONES_SOPORTADAS = new Set(['1.0.0', '2.0.0', '3.0.0']);
const VERSIONES_FIRMADAS = new Set(['3.0.0']);
const COLECCIONES = [
  'clientes', 'proveedores', 'productos', 'productoProveedores',
  'facturas', 'itemsFactura', 'pagos',
  'cierresCaja', 'cotizaciones', 'itemsCotizacion',
  'cuentasPorCobrar', 'gestionesCobranza',
  'correlativos',
];

/** Serialización determinista (Prisma Decimal/Date exponen toJSON). */
function ordenarEstable(valor) {
  if (valor === undefined) return undefined;
  if (valor === null) return null;
  if (valor instanceof Date) return valor.toISOString();
  if (typeof valor === 'object' && !Array.isArray(valor) && typeof valor.toJSON === 'function') {
    return valor.toJSON();
  }
  if (Array.isArray(valor)) return valor.map(ordenarEstable);
  if (typeof valor === 'object') {
    const salida = {};
    for (const clave of Object.keys(valor).sort()) {
      const v = ordenarEstable(valor[clave]);
      if (v !== undefined) salida[clave] = v;
    }
    return salida;
  }
  return valor;
}

function sha256(texto) {
  return crypto.createHash('sha256').update(texto).digest('hex');
}

/** Checksum legacy (sólo `data`): se conserva para respaldos v1/v2. */
function calcularChecksum(data) {
  return sha256(JSON.stringify(ordenarEstable(data)));
}

/** Checksum v3: cubre versión + tenant + configEmpresa + data. */
function calcularChecksumSobre(body) {
  return sha256(JSON.stringify(ordenarEstable({
    version: body.version,
    tenant: body.tenant ?? null,
    configEmpresa: body.configEmpresa ?? null,
    data: body.data ?? null,
  })));
}

/** Firma HMAC: autentica el ORIGEN, no sólo la integridad. */
function firmar(checksum, empresaRefId, secret) {
  return crypto
    .createHmac('sha256', secret)
    .update(`${empresaRefId || 'GLOBAL'}:${checksum}`)
    .digest('hex');
}

function verificarFirma(body, secret) {
  if (!secret || typeof body.firma !== 'string' || typeof body.checksum !== 'string') return false;
  const esperada = firmar(body.checksum, body.tenant?.empresaRefId || 'GLOBAL', secret);
  const a = Buffer.from(body.firma, 'utf8');
  const b = Buffer.from(esperada, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function construirResumen(data) {
  const resumen = {};
  for (const clave of COLECCIONES) {
    resumen[clave] = Array.isArray(data?.[clave]) ? data[clave].length : 0;
  }
  resumen.total = COLECCIONES.reduce((suma, clave) => suma + resumen[clave], 0);
  return resumen;
}

/** Doble confirmación: acción exacta + nombre real de la empresa de la sesión. */
function verificarConfirmacion(confirmacion, accion, nombreEmpresa) {
  if (!confirmacion || typeof confirmacion !== 'object') return false;
  if (confirmacion.accion !== accion) return false;
  if (!nombreEmpresa || typeof confirmacion.nombre !== 'string') return false;
  return confirmacion.nombre.trim() === String(nombreEmpresa).trim();
}

/**
 * Validación en SECO: no modifica nada.
 * @param {object} contexto { empresaRefId, usuarioPadreId, nombre, esSuperAdmin, secret }
 * @param {object} opciones { paraImportar }
 */
function validarRespaldo(body, contexto = {}, opciones = {}) {
  const errores = [];
  const advertencias = [];
  const data = body?.data;
  const resumen = construirResumen(data || {});

  const base = {
    errores,
    advertencias,
    resumen,
    version: String(body?.version || '1.0.0'),
    generadoEn: body?.generadoEn || body?.timestamp || null,
    checksumValido: false,
    firmaValida: false,
    tenantCoincide: false,
    alcance: body?.tenant?.alcance || 'EMPRESA',
    tenantRespaldo: body?.tenant ?? null,
    nombreEmpresaRespaldo: body?.tenant?.nombre ?? null,
  };

  if (!data || typeof data !== 'object') {
    errores.push('El archivo no contiene la sección de datos.');
    return { ...base, valido: false };
  }
  for (const clave of ['clientes', 'productos', 'facturas', 'itemsFactura', 'pagos']) {
    if (!Array.isArray(data[clave])) errores.push(`Falta la colección "${clave}" o no es una lista.`);
  }
  if (!VERSIONES_SOPORTADAS.has(base.version)) {
    errores.push(`Versión de respaldo no soportada: ${base.version}.`);
  }

  const esFirmada = VERSIONES_FIRMADAS.has(base.version);
  if (esFirmada) {
    if (!body.tenant || !body.tenant.empresaRefId) {
      errores.push('El respaldo no declara el tenant (empresaRefId).');
    }
    base.checksumValido = typeof body.checksum === 'string' && calcularChecksumSobre(body) === body.checksum;
    if (!base.checksumValido) {
      errores.push('El checksum no coincide: el archivo está corrupto o fue modificado.');
    }
    base.firmaValida = verificarFirma(body, contexto.secret);
    if (!base.firmaValida) {
      errores.push('La firma HMAC no es válida: el respaldo no fue generado por este servidor.');
    }

    const alcance = body.tenant?.alcance || 'EMPRESA';
    if (alcance === 'GLOBAL') {
      if (!contexto.esSuperAdmin) {
        errores.push('Un respaldo GLOBAL sólo puede restaurarlo un SUPER_ADMIN.');
      } else {
        base.tenantCoincide = true;
        advertencias.push('Respaldo GLOBAL: afectará a todas las empresas.');
      }
    } else {
      const coincideEmpresa = body.tenant?.empresaRefId === contexto.empresaRefId;
      const coincideUsuario = !contexto.usuarioPadreId || body.tenant?.usuarioPadreId === contexto.usuarioPadreId;
      base.tenantCoincide = Boolean(coincideEmpresa && coincideUsuario);
      if (!base.tenantCoincide) {
        errores.push('El respaldo pertenece a otra empresa; no se puede restaurar aquí.');
      }
    }
  } else {
    // Compatibilidad hacia atrás: se puede INSPECCIONAR, nunca restaurar.
    base.checksumValido = typeof body.checksum === 'string' && calcularChecksum(data) === body.checksum;
    if (!base.checksumValido && body.checksum) {
      errores.push('El checksum legacy no coincide.');
    }
    advertencias.push('Respaldo de versión antigua sin firma HMAC.');
    if (opciones.paraImportar) {
      errores.push('Los respaldos sin firma no se pueden restaurar; genera uno nuevo (v3).');
    } else {
      advertencias.push('Podrás inspeccionarlo, pero la restauración exigirá un respaldo v3.');
    }
  }

  advertencias.push('Restaurar REEMPLAZA los datos de la empresa indicada.');
  advertencias.push('No se incluyen usuarios, contraseñas, roles, bitácora ni datos globales.');

  return { ...base, valido: errores.length === 0 };
}

module.exports = {
  VERSION_RESPALDO,
  SCHEMA_VERSION,
  VERSIONES_SOPORTADAS,
  VERSIONES_FIRMADAS,
  COLECCIONES,
  ordenarEstable,
  sha256,
  calcularChecksum,
  calcularChecksumSobre,
  firmar,
  verificarFirma,
  construirResumen,
  verificarConfirmacion,
  validarRespaldo,
};
