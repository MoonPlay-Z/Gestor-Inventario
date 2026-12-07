const express = require('express');
const router = express.Router();
const { Decimal } = require('decimal.js');
const prisma = require('../db/prisma');
const { createValidationError, createBusinessError } = require('../middleware/errorHandler');
const { requireRole } = require('../middleware/auth');
const { paginate, paginatedResponse } = require('../utils/pagination');
const { containsInsensitive, extraerTerminosBusqueda } = require('../utils/textSearch');
const { resolverEmpresaRefId } = require('../utils/empresaContext');
const { tasaParaEmpresa } = require('../utils/tasaAPI');
const { toDecimalSeguro } = require('../utils/decimal');
const {
  MONEDAS_PROVEEDOR,
  normalizarCostoUnitarioUSD,
  enriquecerOfertaProveedor,
  construirComparacionProducto,
} = require('../utils/comparacionProveedores');

// SUPER_ADMIN no gestiona proveedores
router.use(requireRole('EMPRESA', 'CAJA', 'INVENTARIO'));

const getEmpresaId = (req) => req.user?.empresaId || req.user?.id;

const UNIDADES_VALIDAS = [
  'UNIDAD', 'KILOGRAMO', 'GRAMO', 'LITRO', 'MILILITRO',
  'METRO', 'CENTIMETRO', 'BULTO', 'PAQUETE', 'CAJA',
  'SACO', 'BOTELLA', 'LATA', 'DOCENA', 'MEDIA_DOCENA',
];

async function tasaDeLaEmpresa(req) {
  const empresaRefId = await resolverEmpresaRefId(req);
  const tasa = await tasaParaEmpresa(empresaRefId);
  return Number(tasa) > 0 ? Number(tasa) : 1;
}

// GET /api/proveedores — Directorio de proveedores de la empresa.
router.get('/', async (req, res, next) => {
  try {
    const { q, activo } = req.query;
    const { skip, take, page, limit } = paginate(req.query, { limit: 50 });
    const empresaId = getEmpresaId(req);

    const where = { empresaId };
    if (activo !== undefined) where.activo = String(activo) === 'true';
    const terms = extraerTerminosBusqueda(q);
    if (terms.length > 0) {
      where.AND = terms.map((term) => ({
        OR: [
          { nombre: containsInsensitive(term) },
          { rif: containsInsensitive(term) },
          { contacto: containsInsensitive(term) },
          { email: containsInsensitive(term) },
        ],
      }));
    }

    const [data, total] = await Promise.all([
      prisma.proveedor.findMany({
        where,
        skip,
        take,
        orderBy: { nombre: 'asc' },
        include: { _count: { select: { productos: true } } },
      }),
      prisma.proveedor.count({ where }),
    ]);

    res.json(paginatedResponse(data, total, page, limit));
  } catch (err) { next(err); }
});

// GET /api/proveedores/buscar — Búsqueda ligera para selectores (POS, compras).
router.get('/buscar', async (req, res, next) => {
  try {
    const { q = '', limit = 20 } = req.query;
    const empresaId = getEmpresaId(req);
    const take = Math.min(parseInt(limit, 10) || 20, 50);

    const terms = extraerTerminosBusqueda(q);
    const where = { empresaId, activo: true };
    if (terms.length > 0) {
      where.AND = terms.map((term) => ({
        OR: [
          { nombre: containsInsensitive(term) },
          { rif: containsInsensitive(term) },
        ],
      }));
    }

    const data = await prisma.proveedor.findMany({
      where,
      take,
      orderBy: { nombre: 'asc' },
      select: { id: true, nombre: true, rif: true, telefono: true, contacto: true },
    });

    res.json({ data });
  } catch (err) { next(err); }
});

// GET /api/proveedores/comparar — Comparador de precios entre proveedores por producto.
router.get('/comparar', async (req, res, next) => {
  try {
    const { q, categoria, productoId, soloConMultiples } = req.query;
    const empresaId = getEmpresaId(req);
    const tasa = await tasaDeLaEmpresa(req);

    const where = {
      empresaId,
      activo: true,
      proveedores: { some: {} },
    };
    if (productoId) where.id = String(productoId);
    if (categoria && categoria !== 'Todas') where.categoria = String(categoria);
    const terms = extraerTerminosBusqueda(q);
    if (terms.length > 0) {
      where.AND = terms.map((term) => ({
        OR: [
          { nombre: containsInsensitive(term) },
          { sku: containsInsensitive(term) },
        ],
      }));
    }

    const productos = await prisma.producto.findMany({
      where,
      orderBy: { nombre: 'asc' },
      include: {
        proveedores: {
          include: {
            proveedor: {
              select: { id: true, nombre: true, rif: true, telefono: true, activo: true },
            },
          },
        },
      },
    });

    let comparaciones = productos
      .map((producto) =>
        construirComparacionProducto({
          producto,
          vinculos: producto.proveedores,
          tasa,
        }),
      )
      .filter((c) => c.cantidadProveedores > 0);

    if (String(soloConMultiples) === 'true') {
      comparaciones = comparaciones.filter((c) => c.cantidadProveedores >= 2);
    }

    const ahorroPotencialTotalUSD = comparaciones
      .reduce((acc, item) => acc.plus(new Decimal(item.ahorroUSD || '0')), new Decimal(0))
      .toFixed(2);

    res.json({
      tasaCambio: tasa,
      resumen: {
        totalProductosComparados: comparaciones.length,
        productosConMultiples: comparaciones.filter((c) => c.cantidadProveedores >= 2).length,
        ahorroPotencialTotalUSD,
      },
      data: comparaciones,
    });
  } catch (err) { next(err); }
});

// POST /api/proveedores
router.post('/', async (req, res, next) => {
  try {
    const { nombre, rif, contacto, telefono, email, categoria, notas } = req.body;
    const empresaId = getEmpresaId(req);

    if (!nombre?.trim()) throw createValidationError('El nombre del proveedor es obligatorio', { nombre: 'Campo requerido' });

    const existe = await prisma.proveedor.findFirst({
      where: { empresaId, nombre: { equals: nombre.trim(), mode: 'insensitive' } },
    });
    if (existe) throw createBusinessError(`Ya existe un proveedor registrado con el nombre "${nombre.trim()}"`);

    const proveedor = await prisma.proveedor.create({
      data: {
        nombre: nombre.trim(),
        rif: rif?.trim() || null,
        contacto: contacto?.trim() || null,
        telefono: telefono?.trim() || null,
        email: email?.trim().toLowerCase() || null,
        categoria: categoria?.trim() || 'General',
        notas: notas?.trim() || null,
        empresaId,
      },
    });
    res.status(201).json(proveedor);
  } catch (err) { next(err); }
});

// PUT /api/proveedores/:id
router.put('/:id', async (req, res, next) => {
  try {
    const { nombre, rif, contacto, telefono, email, categoria, notas, activo } = req.body;
    const empresaId = getEmpresaId(req);

    if (!nombre?.trim()) throw createValidationError('El nombre del proveedor es obligatorio');

    const proveedor = await prisma.proveedor.findFirst({
      where: { id: req.params.id, empresaId },
    });
    if (!proveedor) throw createBusinessError('Proveedor no encontrado o no pertenece a tu empresa');

    const actualizado = await prisma.proveedor.update({
      where: { id: req.params.id },
      data: {
        nombre: nombre.trim(),
        rif: rif?.trim() || null,
        contacto: contacto?.trim() || null,
        telefono: telefono?.trim() || null,
        email: email?.trim().toLowerCase() || null,
        categoria: categoria?.trim() || 'General',
        notas: notas?.trim() || null,
        ...(activo !== undefined ? { activo: Boolean(activo) } : {}),
      },
    });
    res.json(actualizado);
  } catch (err) { next(err); }
});

// DELETE /api/proveedores/:id — Soft delete (desactivar).
router.delete('/:id', async (req, res, next) => {
  try {
    const empresaId = getEmpresaId(req);
    const proveedor = await prisma.proveedor.findFirst({
      where: { id: req.params.id, empresaId },
    });
    if (!proveedor) throw createBusinessError('Proveedor no encontrado o no pertenece a tu empresa');

    const actualizado = await prisma.proveedor.update({
      where: { id: req.params.id },
      data: { activo: false },
    });
    res.json(actualizado);
  } catch (err) { next(err); }
});

// GET /api/proveedores/:id/productos — Productos vinculados a un proveedor.
router.get('/:id/productos', async (req, res, next) => {
  try {
    const empresaId = getEmpresaId(req);
    const proveedor = await prisma.proveedor.findFirst({
      where: { id: req.params.id, empresaId },
    });
    if (!proveedor) throw createBusinessError('Proveedor no encontrado o no pertenece a tu empresa');

    const tasa = await tasaDeLaEmpresa(req);
    const vinculos = await prisma.productoProveedor.findMany({
      where: { proveedorId: proveedor.id, empresaId },
      include: { producto: true },
      orderBy: [{ esPrincipal: 'desc' }, { updatedAt: 'desc' }],
    });

    const data = vinculos.map((v) =>
      enriquecerOfertaProveedor({ vinculo: v, producto: v.producto, tasa }),
    );

    res.json({ proveedor, tasaCambio: tasa, data });
  } catch (err) { next(err); }
});

function validarVinculoProveedorBody(body = {}) {
  const {
    costoUnitario,
    moneda = 'USD',
    unidadCompra = 'UNIDAD',
    factorConversion = 1,
    skuProveedor,
    esPrincipal = false,
    tiempoEntregaDias,
    notas,
    actualizarCostoInventario,
  } = body;

  const monedaNorm = String(moneda || 'USD').toUpperCase();
  if (!MONEDAS_PROVEEDOR.includes(monedaNorm)) {
    throw createValidationError('La moneda del proveedor debe ser USD o VES');
  }
  const costo = toDecimalSeguro(costoUnitario, -1);
  if (!costo.isFinite() || costo.lt(0)) {
    throw createValidationError('El costo de compra debe ser mayor o igual a 0');
  }
  const factor = toDecimalSeguro(factorConversion, 1);
  if (!factor.isFinite() || factor.lte(0)) {
    throw createValidationError('El factor de conversión debe ser mayor a 0');
  }
  const unidadNorm = String(unidadCompra || 'UNIDAD').toUpperCase();
  if (!UNIDADES_VALIDAS.includes(unidadNorm)) {
    throw createValidationError('La unidad de compra no es válida');
  }
  const diasEntrega =
    tiempoEntregaDias !== undefined && tiempoEntregaDias !== null && tiempoEntregaDias !== ''
      ? Number(tiempoEntregaDias)
      : null;
  if (diasEntrega !== null && (!Number.isInteger(diasEntrega) || diasEntrega < 0)) {
    throw createValidationError('El tiempo de entrega debe ser un entero positivo');
  }

  return {
    costoUnitario: costo.toFixed(2),
    moneda: monedaNorm,
    unidadCompra: unidadNorm,
    factorConversion: factor.toFixed(4),
    skuProveedor: skuProveedor?.trim() || null,
    esPrincipal: Boolean(esPrincipal),
    tiempoEntregaDias: diasEntrega,
    notas: notas?.trim() || null,
    actualizarCostoInventario:
      actualizarCostoInventario !== undefined
        ? Boolean(actualizarCostoInventario)
        : Boolean(esPrincipal),
  };
}

// POST /api/proveedores/:id/productos — Enlaza un producto existente del inventario
// o crea un producto nuevo en inventario y lo vincula al proveedor en una transacción.
router.post('/:id/productos', async (req, res, next) => {
  try {
    const empresaId = getEmpresaId(req);
    const proveedor = await prisma.proveedor.findFirst({
      where: { id: req.params.id, empresaId },
    });
    if (!proveedor) throw createBusinessError('Proveedor no encontrado o no pertenece a tu empresa');

    const { productoId, nuevoProducto } = req.body || {};
    if (!productoId && !nuevoProducto) {
      throw createValidationError('Indica un producto del inventario o los datos de un producto nuevo');
    }

    const vinculoDatos = validarVinculoProveedorBody(req.body);
    const tasa = await tasaDeLaEmpresa(req);
    const norm = normalizarCostoUnitarioUSD({
      costoUnitario: vinculoDatos.costoUnitario,
      moneda: vinculoDatos.moneda,
      factorConversion: vinculoDatos.factorConversion,
      tasa,
    });

    const resultado = await prisma.$transaction(async (tx) => {
      let productoObjetivo;

      if (nuevoProducto) {
        const {
          sku,
          nombre,
          descripcion,
          precioVenta,
          stockActual = 0,
          stockMinimo = 5,
          categoria = 'General',
          unidadMedida = 'UNIDAD',
          esVentaPorPeso = false,
          precioPorKilo,
          toleranciaPeso,
        } = nuevoProducto;

        if (!nombre?.trim()) {
          throw createValidationError('El nombre del nuevo producto es obligatorio');
        }
        const precio = toDecimalSeguro(precioVenta, 0);
        if (!precio.isFinite() || precio.lte(0)) {
          throw createValidationError('El precio de venta del producto debe ser mayor a 0');
        }
        const stock = toDecimalSeguro(stockActual, 0);
        const smin = toDecimalSeguro(stockMinimo, 5);
        if (!stock.isFinite() || stock.lt(0) || !smin.isFinite() || smin.lt(0)) {
          throw createValidationError('El stock no puede ser negativo');
        }
        const unidadBase = String(unidadMedida || 'UNIDAD').toUpperCase();
        if (!UNIDADES_VALIDAS.includes(unidadBase)) {
          throw createValidationError('Unidad de medida inválida');
        }
        if (esVentaPorPeso && !['KILOGRAMO', 'GRAMO'].includes(unidadBase)) {
          throw createValidationError('La venta por peso requiere unidad KILOGRAMO o GRAMO');
        }
        if (esVentaPorPeso) {
          const pk = toDecimalSeguro(precioPorKilo, 0);
          if (!pk.isFinite() || pk.lte(0)) {
            throw createValidationError('El precio por kilo debe ser mayor a 0');
          }
        }

        let finalSku = sku?.trim();
        if (!finalSku) {
          const correlativo = await tx.correlativo.upsert({
            where: { nombre: 'SKU' },
            update: { valor: { increment: 1 } },
            create: { nombre: 'SKU', valor: 1 },
          });
          finalSku = `PROD-${String(correlativo.valor).padStart(5, '0')}`;
        }

        productoObjetivo = await tx.producto.create({
          data: {
            sku: finalSku.toUpperCase(),
            nombre: nombre.trim(),
            descripcion: descripcion?.trim() || null,
            unidadMedida: unidadBase,
            esVentaPorPeso: Boolean(esVentaPorPeso),
            precioPorKilo: esVentaPorPeso ? toDecimalSeguro(precioPorKilo, 0).toFixed(2) : null,
            toleranciaPeso:
              toleranciaPeso !== undefined && toleranciaPeso !== null && toleranciaPeso !== ''
                ? toDecimalSeguro(toleranciaPeso, 0).toFixed(2)
                : null,
            stockActual: stock.toFixed(4),
            stockMinimo: smin.toFixed(4),
            precioVenta: precio.toFixed(2),
            costoCompra: norm.costoUnitarioUSDRedondeado,
            categoria: categoria?.trim() || 'General',
            empresaId,
          },
        });
      } else {
        productoObjetivo = await tx.producto.findFirst({
          where: { id: String(productoId), empresaId },
        });
        if (!productoObjetivo) {
          throw createBusinessError('El producto no existe o no pertenece a tu empresa');
        }
      }

      if (vinculoDatos.esPrincipal) {
        await tx.productoProveedor.updateMany({
          where: {
            productoId: productoObjetivo.id,
            empresaId,
            NOT: { proveedorId: proveedor.id },
          },
          data: { esPrincipal: false },
        });
      }

      const vinculo = await tx.productoProveedor.upsert({
        where: {
          productoId_proveedorId: {
            productoId: productoObjetivo.id,
            proveedorId: proveedor.id,
          },
        },
        create: {
          empresaId,
          productoId: productoObjetivo.id,
          proveedorId: proveedor.id,
          skuProveedor: vinculoDatos.skuProveedor,
          costoUnitario: vinculoDatos.costoUnitario,
          moneda: vinculoDatos.moneda,
          unidadCompra: vinculoDatos.unidadCompra,
          factorConversion: vinculoDatos.factorConversion,
          esPrincipal: vinculoDatos.esPrincipal,
          tiempoEntregaDias: vinculoDatos.tiempoEntregaDias,
          notas: vinculoDatos.notas,
          ultimaActualizacion: new Date(),
        },
        update: {
          skuProveedor: vinculoDatos.skuProveedor,
          costoUnitario: vinculoDatos.costoUnitario,
          moneda: vinculoDatos.moneda,
          unidadCompra: vinculoDatos.unidadCompra,
          factorConversion: vinculoDatos.factorConversion,
          esPrincipal: vinculoDatos.esPrincipal,
          tiempoEntregaDias: vinculoDatos.tiempoEntregaDias,
          notas: vinculoDatos.notas,
          ultimaActualizacion: new Date(),
        },
        include: { producto: true, proveedor: true },
      });

      if (!nuevoProducto && vinculoDatos.actualizarCostoInventario) {
        productoObjetivo = await tx.producto.update({
          where: { id: productoObjetivo.id },
          data: { costoCompra: norm.costoUnitarioUSDRedondeado },
        });
      }

      return enriquecerOfertaProveedor({
        vinculo: { ...vinculo, producto: productoObjetivo },
        producto: productoObjetivo,
        tasa,
      });
    });

    res.status(201).json(resultado);
  } catch (err) { next(err); }
});

// PUT /api/proveedores/:id/productos/:productoId — Actualiza precio/condiciones de un producto vinculado.
router.put('/:id/productos/:productoId', async (req, res, next) => {
  try {
    const empresaId = getEmpresaId(req);
    const { id: proveedorId, productoId } = req.params;

    const existente = await prisma.productoProveedor.findFirst({
      where: { proveedorId, productoId, empresaId },
      include: { producto: true, proveedor: true },
    });
    if (!existente) {
      throw createBusinessError('El producto no está vinculado a este proveedor');
    }

    const vinculoDatos = validarVinculoProveedorBody(req.body);
    const tasa = await tasaDeLaEmpresa(req);
    const norm = normalizarCostoUnitarioUSD({
      costoUnitario: vinculoDatos.costoUnitario,
      moneda: vinculoDatos.moneda,
      factorConversion: vinculoDatos.factorConversion,
      tasa,
    });

    const actualizado = await prisma.$transaction(async (tx) => {
      if (vinculoDatos.esPrincipal) {
        await tx.productoProveedor.updateMany({
          where: { productoId, empresaId, NOT: { proveedorId } },
          data: { esPrincipal: false },
        });
      }

      let productoActual = existente.producto;
      if (vinculoDatos.actualizarCostoInventario) {
        productoActual = await tx.producto.update({
          where: { id: productoId },
          data: { costoCompra: norm.costoUnitarioUSDRedondeado },
        });
      }

      const vinculo = await tx.productoProveedor.update({
        where: { id: existente.id },
        data: {
          skuProveedor: vinculoDatos.skuProveedor,
          costoUnitario: vinculoDatos.costoUnitario,
          moneda: vinculoDatos.moneda,
          unidadCompra: vinculoDatos.unidadCompra,
          factorConversion: vinculoDatos.factorConversion,
          esPrincipal: vinculoDatos.esPrincipal,
          tiempoEntregaDias: vinculoDatos.tiempoEntregaDias,
          notas: vinculoDatos.notas,
          ultimaActualizacion: new Date(),
        },
        include: { producto: true, proveedor: true },
      });

      return enriquecerOfertaProveedor({
        vinculo: { ...vinculo, producto: productoActual },
        producto: productoActual,
        tasa,
      });
    });

    res.json(actualizado);
  } catch (err) { next(err); }
});

// POST /api/proveedores/:id/productos/:productoId/aplicar-costo — Marca proveedor principal y actualiza costoCompra en inventario.
router.post('/:id/productos/:productoId/aplicar-costo', async (req, res, next) => {
  try {
    const empresaId = getEmpresaId(req);
    const { id: proveedorId, productoId } = req.params;

    const existente = await prisma.productoProveedor.findFirst({
      where: { proveedorId, productoId, empresaId },
      include: { producto: true, proveedor: true },
    });
    if (!existente) {
      throw createBusinessError('El producto no está vinculado a este proveedor');
    }

    const tasa = await tasaDeLaEmpresa(req);
    const norm = normalizarCostoUnitarioUSD({
      costoUnitario: existente.costoUnitario,
      moneda: existente.moneda,
      factorConversion: existente.factorConversion,
      tasa,
    });

    const resultado = await prisma.$transaction(async (tx) => {
      await tx.productoProveedor.updateMany({
        where: { productoId, empresaId, NOT: { proveedorId } },
        data: { esPrincipal: false },
      });

      const [vinculo, producto] = await Promise.all([
        tx.productoProveedor.update({
          where: { id: existente.id },
          data: { esPrincipal: true },
          include: { proveedor: true },
        }),
        tx.producto.update({
          where: { id: productoId },
          data: { costoCompra: norm.costoUnitarioUSDRedondeado },
        }),
      ]);

      return enriquecerOfertaProveedor({
        vinculo: { ...vinculo, producto },
        producto,
        tasa,
      });
    });

    res.json(resultado);
  } catch (err) { next(err); }
});

// DELETE /api/proveedores/:id/productos/:productoId — Desvincula producto del proveedor.
router.delete('/:id/productos/:productoId', async (req, res, next) => {
  try {
    const empresaId = getEmpresaId(req);
    const { id: proveedorId, productoId } = req.params;

    const eliminado = await prisma.productoProveedor.deleteMany({
      where: { proveedorId, productoId, empresaId },
    });
    if (eliminado.count === 0) {
      throw createBusinessError('El producto no está vinculado a este proveedor');
    }

    res.json({ ok: true });
  } catch (err) { next(err); }
});

module.exports = router;
