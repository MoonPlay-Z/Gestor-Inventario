const express = require('express');
const router  = express.Router();
const crypto  = require('crypto');
const prisma = require('../db/prisma');
const { requireRole, JWT_SECRET } = require('../middleware/auth');
const { resolverTenant, construirAlcances } = require('../utils/respaldoTenant');
const { registrar: registrarBitacora, contexto: contextoBitacora } = require('../services/bitacora');
const { invalidarTasaEmpresa } = require('../utils/tasaEmpresaCache');
const {
  VERSION_RESPALDO,
  SCHEMA_VERSION,
  calcularChecksumSobre,
  firmar,
  construirResumen,
  validarRespaldo,
  verificarConfirmacion,
} = require('../utils/respaldo');
const migracionRouter = require('./backupMigracion');

// Exportar/importar reemplaza datos de una empresa: solo el dueño o el super
// admin. CAJA/INVENTARIO/VISOR jamás pueden generar ni restaurar respaldos.
router.use(requireRole('EMPRESA', 'SUPER_ADMIN'));
router.use('/migracion', migracionRouter);

const CAMPOS_CONFIG_EMPRESA = [
  'nombre', 'rif', 'direccion', 'telefono', 'email',
  'monedaSimbolo', 'monedaCodigo', 'tasaDolar', 'tasaDolarModo',
  'tasaDolarActualizadaEn', 'monedaBase', 'monedaExhibicion',
];

/** Fecha segura: un campo ausente/corrupto no invalida la restauración. */
function fecha(v, porDefecto = null) {
  if (v == null || v === '') return porDefecto;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? porDefecto : d;
}

function auditar(req, accion, descripcion, datos = {}) {
  try {
    registrarBitacora({
      contexto: contextoBitacora(req),
      categoria: 'INVENTARIO',
      modulo: 'backup',
      accion,
      entidad: 'Respaldo',
      descripcion,
      datosNuevos: datos,
    });
  } catch (err) {
    console.warn('[backup] No se pudo registrar en bitácora:', err.message);
  }
}

/** Registro del respaldo en BD. Best-effort: la migración puede no estar aplicada aún. */
async function registrarRespaldo(tenant, sobre) {
  try {
    if (!prisma.respaldoEmpresa || !tenant.empresaRefId) return null;
    return await prisma.respaldoEmpresa.create({
      data: {
        empresaRefId: tenant.empresaRefId,
        creadoPorId: null,
        version: sobre.version,
        checksum: sobre.checksum,
        firma: sobre.firma,
        alcance: sobre.tenant.alcance,
        resumen: JSON.stringify(sobre.resumen),
        estado: 'GENERADO',
      },
    });
  } catch (err) {
    console.warn('[backup] Historial en BD no disponible (¿migración pendiente?):', err.message);
    return null;
  }
}

/** Nombre del archivo: Empresa-AAAA-MM-DD-HHmm (hora corta, sin segundos). */
function nombreArchivoRespaldo(nombreEmpresa, iso) {
  const fecha = new Date(iso);
  // Mismo offset que fechaEnVenezuela() (UTC-4): fecha y hora en hora de Venezuela.
  const ve = new Date(fecha.getTime() - 4 * 60 * 60 * 1000);
  const slug = String(nombreEmpresa || 'empresa')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'empresa';
  const pad = (n) => String(n).padStart(2, '0');
  const dia = `${ve.getUTCFullYear()}-${pad(ve.getUTCMonth() + 1)}-${pad(ve.getUTCDate())}`;
  const hora = `${pad(ve.getUTCHours())}${pad(ve.getUTCMinutes())}`;
  return `${slug}-${dia}-${hora}.json`;
}

async function leerConfigEmpresa(tenant) {
  if (!tenant.empresaRefId) return null;
  const empresa = await prisma.empresa.findUnique({ where: { id: tenant.empresaRefId } });
  if (!empresa) return null;
  const cfg = {};
  for (const campo of CAMPOS_CONFIG_EMPRESA) cfg[campo] = empresa[campo] ?? null;
  return cfg;
}

/** Exporta TODAS las entidades del tenant (o global para SUPER_ADMIN). */
async function exportarDatos(tenant, alcance) {
  const global = alcance === 'GLOBAL';
  const a = global ? null : construirAlcances(tenant);
  const w = (clave) => (global ? {} : { where: a[clave] });

  const [
    clientes, proveedores, productos, productoProveedores,
    facturas, itemsFactura, pagos,
    cierresCaja, cotizaciones, itemsCotizacion,
    cuentasPorCobrar, gestionesCobranza,
  ] = await Promise.all([
    prisma.cliente.findMany(w('cliente')),
    prisma.proveedor.findMany(w('proveedor')),
    prisma.producto.findMany(w('producto')),
    prisma.productoProveedor.findMany(w('productoProveedor')),
    prisma.factura.findMany(w('factura')),
    prisma.itemFactura.findMany(w('itemFactura')),
    prisma.pago.findMany(w('pago')),
    prisma.cierreCaja.findMany(w('cierreCaja')),
    prisma.cotizacion.findMany(w('cotizacion')),
    prisma.itemCotizacion.findMany(w('itemCotizacion')),
    prisma.cuentaPorCobrar.findMany(w('cuentaPorCobrar')),
    prisma.gestionCobranza.findMany(w('gestionCobranza')),
  ]);

  return {
    clientes, proveedores, productos, productoProveedores,
    facturas, itemsFactura, pagos,
    cierresCaja, cotizaciones, itemsCotizacion,
    cuentasPorCobrar, gestionesCobranza,
    // Correlativos y numeración son GLOBALES: nunca se exportan por empresa.
    correlativos: global ? await prisma.correlativo.findMany() : [],
  };
}

function construirSobre(tenant, alcance, data, configEmpresa) {
  const generadoEn = new Date().toISOString();
  const sobre = {
    version: VERSION_RESPALDO,
    schemaVersion: SCHEMA_VERSION,
    timestamp: generadoEn,
    generadoEn,
    tenant: {
      empresaRefId: tenant.empresaRefId,
      usuarioPadreId: tenant.usuarioPadreId,
      nombre: tenant.nombre,
      alcance,
    },
    configEmpresa,
    resumen: construirResumen(data),
    data,
  };
  sobre.checksum = calcularChecksumSobre(sobre);
  sobre.firma = firmar(sobre.checksum, sobre.tenant.empresaRefId, JWT_SECRET);
  return sobre;
}

// GET /api/backup/export — Respaldo propio, completo y firmado.
router.get('/export', async (req, res, next) => {
  try {
    const tenant = await resolverTenant(req);
    // GLOBAL queda ACotado: sólo un SUPER_ADMIN que lo pida explícitamente.
    const alcance = tenant.esSuperAdmin && req.query.alcance === 'GLOBAL' ? 'GLOBAL' : 'EMPRESA';
    if (alcance === 'EMPRESA' && !tenant.empresaRefId) {
      return res.status(403).json({ error: 'No se pudo resolver la empresa de la sesión.' });
    }

    const data = await exportarDatos(tenant, alcance);
    const configEmpresa = alcance === 'GLOBAL' ? null : await leerConfigEmpresa(tenant);
    const sobre = construirSobre(tenant, alcance, data, configEmpresa);
    await registrarRespaldo(tenant, sobre);
    auditar(req, 'RESPALDO_GENERADO', `Generó respaldo ${alcance} de ${tenant.nombre || 'empresa'}`, {
      version: sobre.version,
      checksum: sobre.checksum,
      alcance,
      resumen: sobre.resumen,
    });

    const nombreArchivo = nombreArchivoRespaldo(
      alcance === 'GLOBAL' ? 'GLOBAL' : sobre.tenant.nombre,
      sobre.generadoEn,
    );
    res.setHeader('Content-disposition', `attachment; filename="${nombreArchivo}"`);
    res.setHeader('Content-type', 'application/json');
    res.write(JSON.stringify(sobre, null, 2));
    res.end();
  } catch (err) { next(err); }
});

// POST /api/backup/validar — Dry-run: firma + checksum + tenant, sin mutar nada.
router.post('/validar', async (req, res, next) => {
  try {
    const tenant = await resolverTenant(req);
    const resultado = validarRespaldo(req.body, { ...tenant, secret: JWT_SECRET });
    resultado.advertencias = resultado.advertencias.filter(
      (x) => !x.startsWith('Restaurar REEMPLAZA'),
    );
    resultado.empresaSesion = {
      nombre: tenant.nombre,
      empresaRefId: tenant.empresaRefId,
      esSuperAdmin: tenant.esSuperAdmin,
    };
    auditar(req, 'RESPALDO_VALIDADO', `Validó un respaldo para ${tenant.nombre || 'la sesión'}`, {
      valido: resultado.valido,
      version: resultado.version,
      checksum: req.body?.checksum ?? null,
      tenantCoincide: resultado.tenantCoincide,
    });
    res.json(resultado);
  } catch (err) { next(err); }
});

// GET /api/backup/historial — Respaldos registrados en BD de ESTA empresa.
router.get('/historial', async (req, res, next) => {
  try {
    const tenant = await resolverTenant(req);
    if (!prisma.respaldoEmpresa) {
      return res.status(503).json({ error: 'Aplica la migración de respaldos para usar el historial.' });
    }
    const filas = await prisma.respaldoEmpresa.findMany({
      where: tenant.esSuperAdmin ? {} : { empresaRefId: tenant.empresaRefId },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
    res.json({ data: filas });
  } catch (err) { next(err); }
});

/* ── Restauración aislada ───────────────────────────────────────────────── */

// Orden FK-safe: primero hijos, al final los padres.
const ORDEN_BORRADO = [
  ['gestionesCobranza', 'gestionCobranza'],
  ['cuentasPorCobrar', 'cuentaPorCobrar'],
  ['itemsCotizacion', 'itemCotizacion'],
  ['cotizaciones', 'cotizacion'],
  ['pagos', 'pago'],
  ['itemsFactura', 'itemFactura'],
  ['facturas', 'factura'],
  ['cierresCaja', 'cierreCaja'],
  ['productoProveedores', 'productoProveedor'],
  ['productos', 'producto'],
  ['proveedores', 'proveedor'],
  ['clientes', 'cliente'],
];

// Orden de inserción: padres primero. Cada entrada indica qué campos de fecha
// convertir y qué campos de tenant FORZAR (se ignoran los que traiga el archivo).
const ORDEN_INSERCION = [
  { clave: 'clientes', modelo: 'cliente', fechas: ['createdAt', 'updatedAt'],
    forzar: { empresaId: 'usuarioPadreId' } },
  { clave: 'proveedores', modelo: 'proveedor', fechas: ['createdAt', 'updatedAt'],
    forzar: { empresaId: 'usuarioPadreId' } },
  { clave: 'productos', modelo: 'producto', fechas: ['createdAt', 'updatedAt'],
    forzar: { empresaId: 'usuarioPadreId' } },
  { clave: 'productoProveedores', modelo: 'productoProveedor', fechas: ['ultimaActualizacion', 'createdAt', 'updatedAt'],
    forzar: { empresaId: 'usuarioPadreId' } },
  { clave: 'facturas', modelo: 'factura',
    fechas: ['fechaEmision', 'fechaVencimiento', 'fechaAnulacion', 'createdAt', 'updatedAt'],
    forzar: { empresaId: 'empresaRefId', usuarioId: 'usuario' }, regenerarRequestId: true },
  { clave: 'itemsFactura', modelo: 'itemFactura', fechas: ['createdAt'], forzar: {} },
  { clave: 'pagos', modelo: 'pago', fechas: ['fechaPago', 'fechaAnulacion', 'createdAt'], forzar: {} },
  { clave: 'cierresCaja', modelo: 'cierreCaja', fechas: ['fechaApertura', 'fechaCierre', 'createdAt', 'updatedAt'],
    forzar: { empresaId: 'empresaRefId', usuarioId: 'usuario' } },
  { clave: 'cotizaciones', modelo: 'cotizacion', fechas: ['fechaEmision', 'fechaValidez'],
    forzar: { empresaId: 'empresaRefId', usuarioId: 'usuario' } },
  { clave: 'itemsCotizacion', modelo: 'itemCotizacion', fechas: [], forzar: {} },
  { clave: 'cuentasPorCobrar', modelo: 'cuentaPorCobrar',
    fechas: ['fechaEmision', 'fechaVencimiento', 'ultimaGestion', 'createdAt', 'updatedAt'],
    forzar: { empresaId: 'empresaRefId', usuarioId: 'usuario' } },
  { clave: 'gestionesCobranza', modelo: 'gestionCobranza', fechas: ['fecha', 'createdAt'],
    forzar: { empresaId: 'empresaRefId', usuarioId: 'usuario' } },
];

function valorTenant(fuente, tenant, req) {
  if (fuente === 'usuarioPadreId') return tenant.usuarioPadreId;
  if (fuente === 'empresaRefId') return tenant.empresaRefId;
  return req.user.id;
}

function reasignar(item, cfg, tenant, req) {
  const out = { ...item };
  for (const campo of cfg.fechas) {
    if (campo in out) out[campo] = fecha(out[campo], campo === 'createdAt' || campo === 'updatedAt' ? new Date() : null);
  }
  for (const [campo, fuente] of Object.entries(cfg.forzar)) {
    out[campo] = valorTenant(fuente, tenant, req);
  }
  // requestId es @unique GLOBAL: se prefija con el tenant para que dos empresas
  // nunca colisionen al restaurar.
  if (cfg.regenerarRequestId && out.requestId) {
    out.requestId = `${tenant.empresaRefId}:${out.requestId}`;
  }
  return out;
}

async function restaurarEnTransaccion(tx, body, tenant, req, alcance) {
  const data = body.data;
  const global = alcance === 'GLOBAL';
  const a = global ? null : construirAlcances(tenant);

  // 1. Borrado ESTRICTAMENTE del tenant de la SESIÓN. Para GLOBAL se borra
  //    todo, pero sólo si el paquete está marcado y firmado como GLOBAL.
  for (const [clave, modelo] of ORDEN_BORRADO) {
    const where = global ? {} : { where: a[clave] };
    await tx[modelo].deleteMany(where);
  }
  if (global && Array.isArray(data.correlativos)) await tx.correlativo.deleteMany();

  // 2. Inserción forzando SIEMPRE el tenant de la sesión.
  const conteos = {};
  for (const cfg of ORDEN_INSERCION) {
    const filas = Array.isArray(data[cfg.clave]) ? data[cfg.clave] : [];
    conteos[cfg.clave] = filas.length;
    for (const item of filas) {
      await tx[cfg.modelo].create({ data: reasignar(item, cfg, tenant, req) });
    }
  }
  if (global && Array.isArray(data.correlativos)) {
    for (const item of data.correlativos) {
      await tx.correlativo.create({ data: { id: item.id, nombre: item.nombre, valor: item.valor } });
    }
  }

  // 3. Configuración POR EMPRESA. Nunca se escribe el config.json global:
  //    un respaldo no puede cambiar la tasa de otro tenant.
  if (!global && body.configEmpresa && tenant.empresaRefId) {
    const cfg = {};
    for (const campo of CAMPOS_CONFIG_EMPRESA) {
      if (campo === 'nombre' || campo === 'rif') continue; // identidad, no se pisa
      if (body.configEmpresa[campo] !== undefined) cfg[campo] = body.configEmpresa[campo];
    }
    if (Object.keys(cfg).length) {
      await tx.empresa.update({ where: { id: tenant.empresaRefId }, data: cfg });
    }
  }
  return conteos;
}

// POST /api/backup/import — Restauración con doble confirmación y firma.
router.post('/import', async (req, res, next) => {
  try {
    const tenant = await resolverTenant(req);
    const { confirmacion } = req.body;

    // Confirmación doble: acción + nombre REAL de la empresa de la sesión
    // (obtenido de BD, no del archivo).
    if (!verificarConfirmacion(confirmacion, 'RESTAURAR', tenant.nombre)) {
      return res.status(400).json({
        error: 'Confirmación requerida',
        code: 'CONFIRMACION_REQUERIDA',
        message: `Confirma con accion "RESTAURAR" y el nombre exacto de tu empresa (${tenant.nombre || '—'}).`,
      });
    }

    const validacion = validarRespaldo(req.body, { ...tenant, secret: JWT_SECRET }, { paraImportar: true });
    if (!validacion.valido) {
      return res.status(403).json({
        error: 'Respaldo no válido',
        code: 'RESPALDO_INVALIDO',
        message: validacion.errores.join(' '),
        errores: validacion.errores,
      });
    }

    const alcance = validacion.alcance;
    if (alcance === 'GLOBAL' && !tenant.esSuperAdmin) {
      return res.status(403).json({ error: 'Un respaldo GLOBAL requiere SUPER_ADMIN.' });
    }
    if (alcance === 'EMPRESA' && !tenant.empresaRefId) {
      return res.status(403).json({ error: 'No se pudo resolver la empresa de la sesión.' });
    }

    // Lock por empresa: update no-op sobre la fila Empresa serializa dos
    // restauraciones concurrentes del mismo tenant (SQLite ya serializa).
    const conteos = await prisma.$transaction(async (tx) => {
      if (alcance === 'EMPRESA' && tenant.empresaRefId) {
        await tx.empresa.update({ where: { id: tenant.empresaRefId }, data: { updatedAt: new Date() } });
      }
      return restaurarEnTransaccion(tx, req.body, tenant, req, alcance);
    }, { maxWait: 15000, timeout: 120000 });

    if (tenant.empresaRefId) invalidarTasaEmpresa(tenant.empresaRefId);
    auditar(req, 'RESPALDO_RESTAURADO', `Restauró respaldo ${alcance} en ${tenant.nombre || 'empresa'}`, {
      version: validacion.version,
      checksum: req.body.checksum,
      alcance,
      conteos,
    });

    res.json({
      message: `Respaldo restaurado en ${tenant.nombre}. Sólo se modificaron los datos de tu empresa.`,
      resumen: construirResumen(req.body.data),
      conteos,
      version: validacion.version,
      tenant: { nombre: tenant.nombre, empresaRefId: tenant.empresaRefId },
    });
  } catch (err) { next(err); }
});

module.exports = router;
module.exports.internos = {
  construirSobre,
  exportarDatos,
  reasignar,
  restaurarEnTransaccion,
  ORDEN_BORRADO,
  ORDEN_INSERCION,
  leerConfigEmpresa,
};
