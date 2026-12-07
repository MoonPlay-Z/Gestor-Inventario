/**
 * Identidad canónica de tenant para respaldos.
 *
 * El esquema usa DOS espacios de IDs (documentado en empresaCascade.js):
 *   - `Usuario.empresaId`    → Usuario padre (dueño de Clientes/Productos).
 *   - `Usuario.empresaRefId` → registro `Empresa` (dueño de Facturas, CxC,
 *                              Cierres, Cotizaciones).
 *
 * Un respaldo debe declarar AMBOS y la restauración debe derivarlos de la
 * SESIÓN, nunca del archivo. Si se usara sólo el id del Usuario en campos que
 * referencian `empresas`, el import dejaría FKs corruptas y filas que el
 * borrado por tenant no alcanza (mezcla de datos entre empresas).
 */
const prisma = require('../db/prisma');
const { resolverEmpresaRefId, getUsuarioTenantId } = require('./empresaContext');

async function resolverTenant(req) {
  const empresaRefId = await resolverEmpresaRefId(req);
  const usuarioPadreId = getUsuarioTenantId(req);
  let nombre = null;
  if (empresaRefId) {
    const empresa = await prisma.empresa.findUnique({
      where: { id: empresaRefId },
      select: { id: true, nombre: true },
    });
    nombre = empresa?.nombre ?? null;
  }
  return {
    empresaRefId: empresaRefId || null,
    usuarioPadreId: usuarioPadreId || null,
    nombre,
    esSuperAdmin: req.user?.rol === 'SUPER_ADMIN',
  };
}

/**
 * Filtros de alcance por modelo para un tenant. Se usan TANTO en el export
 * como en el borrado previo al import, para que ambas operaciones vean el
 * mismo conjunto de filas y no queden huérfanos.
 */
function construirAlcances(tenant) {
  const ids = [...new Set([tenant.empresaRefId, tenant.usuarioPadreId].filter(Boolean))];
  const empresaRef = tenant.empresaRefId ? [{ empresaId: tenant.empresaRefId }] : [];

  const factura = {
    OR: [
      { usuarioId: { in: ids } },
      { usuario: { empresaId: { in: ids } } },
      { cliente: { empresaId: { in: ids } } },
      ...empresaRef,
    ],
  };
  const cotizacion = {
    OR: [
      { empresaId: { in: ids } },
      { usuarioId: { in: ids } },
      { cliente: { empresaId: { in: ids } } },
    ],
  };

  return {
    empresa: tenant.empresaRefId ? { id: tenant.empresaRefId } : null,
    cliente: { empresaId: { in: ids } },
    producto: { empresaId: { in: ids } },
    proveedor: { empresaId: { in: ids } },
    productoProveedor: {
      OR: [
        { empresaId: { in: ids } },
        { producto: { empresaId: { in: ids } } },
        { proveedor: { empresaId: { in: ids } } },
      ],
    },
    factura,
    itemFactura: { factura },
    pago: { factura },
    cierreCaja: {
      OR: [{ empresaId: { in: ids } }, { usuarioId: { in: ids } }],
    },
    cotizacion,
    itemCotizacion: { cotizacion },
    cuentaPorCobrar: { empresaId: { in: ids } },
    gestionCobranza: {
      OR: [{ empresaId: { in: ids } }, { usuarioId: { in: ids } }],
    },
  };
}

module.exports = { resolverTenant, construirAlcances };
