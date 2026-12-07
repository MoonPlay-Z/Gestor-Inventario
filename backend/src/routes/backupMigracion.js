/**
 * Migración asistida de respaldos hacia un NUEVO usuario empresa.
 *
 * Es el ÚNICO camino por el que los datos de un tenant pueden acabar en otro,
 * y siempre es: token firmado de un solo uso + doble confirmación + auditoría.
 * Sin token (o con token caducado/revocado/de otra empresa) no se toca nada.
 */
const express = require('express');
const router  = express.Router();
const crypto  = require('crypto');
const prisma = require('../db/prisma');
const { JWT_SECRET } = require('../middleware/auth');
const { resolverTenant } = require('../utils/respaldoTenant');
const { registrar: registrarBitacora, contexto: contextoBitacora } = require('../services/bitacora');
const { invalidarTasaEmpresa } = require('../utils/tasaEmpresaCache');
const {
  VERSION_RESPALDO,
  calcularChecksumSobre,
  verificarFirma,
  verificarConfirmacion,
  construirResumen,
} = require('../utils/respaldo');

/** Evita el ciclo backup.js ↔ backupMigracion.js en tiempo de carga. */
function internos() {
  return require('./backup').internos;
}

const TOKEN_HORAS = 24;

function auditar(req, accion, descripcion, datos = {}) {
  try {
    registrarBitacora({
      contexto: contextoBitacora(req),
      categoria: 'INVENTARIO',
      modulo: 'backup',
      accion,
      entidad: 'MigracionRespaldo',
      descripcion,
      datosNuevos: datos,
    });
  } catch (err) {
    console.warn('[backup/migracion] bitácora no disponible:', err.message);
  }
}

function tablasDisponibles() {
  return Boolean(prisma.respaldoEmpresa && prisma.migracionRespaldo);
}

// POST /api/backup/migracion/crear — Genera el paquete y el token de un solo uso.
router.post('/crear', async (req, res, next) => {
  try {
    if (!tablasDisponibles()) {
      return res.status(503).json({ error: 'Aplica la migración de respaldos antes de usar la migración asistida.' });
    }
    const tenant = await resolverTenant(req);
    if (!tenant.empresaRefId) {
      return res.status(403).json({ error: 'No se pudo resolver la empresa de origen.' });
    }
    const { exportarDatos, construirSobre, leerConfigEmpresa } = internos();
    const data = await exportarDatos(tenant, 'EMPRESA');
    const configEmpresa = await leerConfigEmpresa(tenant);
    const paquete = construirSobre(tenant, 'EMPRESA', data, configEmpresa);

    const respaldo = await prisma.respaldoEmpresa.create({
      data: {
        empresaRefId: tenant.empresaRefId,
        creadoPorId: req.user.id,
        version: paquete.version,
        checksum: paquete.checksum,
        firma: paquete.firma,
        alcance: 'EMPRESA',
        resumen: JSON.stringify(paquete.resumen),
        estado: 'GENERADO',
      },
    });

    const token = crypto.randomBytes(32).toString('hex');
    const expiraEn = new Date(Date.now() + TOKEN_HORAS * 60 * 60 * 1000);
    const migracion = await prisma.migracionRespaldo.create({
      data: {
        token,
        respaldoId: respaldo.id,
        empresaOrigenId: tenant.empresaRefId,
        creadoPorId: req.user.id,
        expiraEn,
        estado: 'PENDIENTE',
      },
    });

    auditar(req, 'MIGRACION_CREADA', `Generó token de migración desde ${tenant.nombre}`, {
      migracionId: migracion.id,
      checksum: paquete.checksum,
      expiraEn: expiraEn.toISOString(),
    });

    res.status(201).json({
      token,
      expiraEn: expiraEn.toISOString(),
      paquete,
      message: `Entrega este token y el paquete al nuevo usuario empresa. Vence en ${TOKEN_HORAS} h y sólo se puede usar una vez.`,
    });
  } catch (err) { next(err); }
});

/**
 * Regenera TODOS los IDs y reasigna las FKs al destino. Así los datos
 * migrados no colisionan con los de la empresa origen ni con los de terceros.
 */
function regenerarIdentidades(data) {
  const mapas = {};
  const salida = {};
  const nuevoId = () => crypto.randomUUID();

  for (const clave of [
    'clientes', 'proveedores', 'productos', 'productoProveedores',
    'facturas', 'itemsFactura', 'pagos', 'cierresCaja',
    'cotizaciones', 'itemsCotizacion', 'cuentasPorCobrar', 'gestionesCobranza',
  ]) {
    mapas[clave] = {};
    salida[clave] = (Array.isArray(data[clave]) ? data[clave] : []).map((item) => {
      const copia = { ...item };
      const anterior = copia.id;
      const nuevo = nuevoId();
      mapas[clave][anterior] = nuevo;
      copia.id = nuevo;
      return copia;
    });
  }

  const map = (clave, id) => mapas[clave]?.[id] ?? id;
  for (const item of salida.productoProveedores) {
    item.productoId = map('productos', item.productoId);
    item.proveedorId = map('proveedores', item.proveedorId);
  }
  for (const item of salida.itemsFactura) item.facturaId = map('facturas', item.facturaId);
  for (const item of salida.pagos) item.facturaId = map('facturas', item.facturaId);
  for (const item of salida.facturas) item.clienteId = map('clientes', item.clienteId);
  for (const item of salida.cotizaciones) item.clienteId = map('clientes', item.clienteId);
  for (const item of salida.itemsCotizacion) {
    item.cotizacionId = map('cotizaciones', item.cotizacionId);
    if (item.productoId) item.productoId = map('productos', item.productoId);
  }
  for (const item of salida.cuentasPorCobrar) {
    item.facturaId = map('facturas', item.facturaId);
    item.clienteId = map('clientes', item.clienteId);
  }
  for (const item of salida.gestionesCobranza) {
    item.cuentaPorCobrarId = map('cuentasPorCobrar', item.cuentaPorCobrarId);
  }
  return salida;
}

// POST /api/backup/migracion/aplicar — Consume el token y reasigna los datos.
router.post('/aplicar', async (req, res, next) => {
  try {
    if (!tablasDisponibles()) {
      return res.status(503).json({ error: 'Aplica la migración de respaldos antes de usar la migración asistida.' });
    }
    const { token, paquete, confirmacion } = req.body;
    const destino = await resolverTenant(req);
    if (!destino.empresaRefId) {
      return res.status(403).json({ error: 'No se pudo resolver la empresa destino.' });
    }

    // 1. Doble confirmación contra el nombre REAL de la empresa destino.
    if (!verificarConfirmacion(confirmacion, 'MIGRAR', destino.nombre)) {
      return res.status(400).json({
        error: 'Confirmación requerida',
        code: 'CONFIRMACION_REQUERIDA',
        message: `Confirma con accion "MIGRAR" y el nombre exacto de la empresa destino (${destino.nombre}).`,
      });
    }

    // 2. Token: existe, pendiente, no expirado y no consumido.
    const migracion = await prisma.migracionRespaldo.findUnique({ where: { token: String(token || '') } });
    if (!migracion || migracion.estado !== 'PENDIENTE' || migracion.expiraEn < new Date()) {
      return res.status(403).json({ error: 'Token de migración inválido, caducado o ya utilizado.' });
    }

    // 3. Firma y checksum del paquete: autentican el ORIGEN, no el destino.
    if (!paquete || paquete.version !== VERSION_RESPALDO) {
      return res.status(400).json({ error: 'Paquete de migración no válido.' });
    }
    if (calcularChecksumSobre(paquete) !== paquete.checksum || !verificarFirma(paquete, JWT_SECRET)) {
      return res.status(403).json({ error: 'El paquete fue modificado o no fue generado por este servidor.' });
    }
    if (paquete.tenant?.empresaRefId !== migracion.empresaOrigenId) {
      return res.status(403).json({ error: 'El paquete no corresponde a la empresa de origen del token.' });
    }

    const { reasignar, ORDEN_INSERCION } = internos();
    const datos = regenerarIdentidades(paquete.data);
    const tenantMigracion = { ...destino };
    const reqMigracion = { user: { id: req.user.id } };

    const conteos = await prisma.$transaction(async (tx) => {
      // Consumo ATÓMICO del token: dos peticiones concurrentes no pueden
      // aplicar la misma migración dos veces.
      const consumido = await tx.migracionRespaldo.updateMany({
        where: { id: migracion.id, estado: 'PENDIENTE' },
        data: {
          estado: 'APLICADA',
          aplicadaEn: new Date(),
          empresaDestinoId: destino.empresaRefId,
          usuarioDestinoId: req.user.id,
        },
      });
      if (consumido.count !== 1) throw new Error('El token ya fue utilizado.');

      const resultado = {};
      for (const cfg of ORDEN_INSERCION) {
        const filas = datos[cfg.clave] ?? [];
        resultado[cfg.clave] = filas.length;
        for (const item of filas) {
          await tx[cfg.modelo].create({ data: reasignar(item, cfg, tenantMigracion, reqMigracion) });
        }
      }
      // NO se borra nada: ni la empresa origen, ni la destino, ni terceros.
      return resultado;
    }, { maxWait: 15000, timeout: 120000 });

    invalidarTasaEmpresa(destino.empresaRefId);
    auditar(req, 'MIGRACION_APLICADA', `Aplicó migración en ${destino.nombre}`, {
      migracionId: migracion.id,
      origen: migracion.empresaOrigenId,
      destino: destino.empresaRefId,
      conteos,
    });

    res.json({
      message: `Datos migrados a ${destino.nombre}. La empresa de origen no fue modificada.`,
      conteos,
      resumen: construirResumen(paquete.data),
      tenant: { nombre: destino.nombre, empresaRefId: destino.empresaRefId },
    });
  } catch (err) {
    if (err.message === 'El token ya fue utilizado.') {
      return res.status(403).json({ error: err.message });
    }
    next(err);
  }
});

// POST /api/backup/migracion/revocar — Invalida un token pendiente.
router.post('/revocar', async (req, res, next) => {
  try {
    if (!tablasDisponibles()) return res.status(503).json({ error: 'Migración no disponible.' });
    const tenant = await resolverTenant(req);
    const migracion = await prisma.migracionRespaldo.findUnique({
      where: { token: String(req.body.token || '') },
    });
    if (!migracion) return res.status(404).json({ error: 'Token no encontrado.' });
    if (!tenant.esSuperAdmin && migracion.creadoPorId !== req.user.id) {
      return res.status(403).json({ error: 'No puedes revocar un token de otra empresa.' });
    }
    await prisma.migracionRespaldo.update({
      where: { id: migracion.id },
      data: { estado: 'REVOCADA' },
    });
    auditar(req, 'MIGRACION_REVOCADA', 'Revocó un token de migración', { migracionId: migracion.id });
    res.json({ message: 'Token revocado.' });
  } catch (err) { next(err); }
});

module.exports = router;
