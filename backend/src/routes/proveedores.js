const express = require('express');
const router  = express.Router();
const prisma = require('../db/prisma');
const { createValidationError, createBusinessError } = require('../middleware/errorHandler');
const { requireRole } = require('../middleware/auth');
const { paginate, paginatedResponse } = require('../utils/pagination');
const { containsInsensitive, extraerTerminosBusqueda } = require('../utils/textSearch');

// SUPER_ADMIN no gestiona proveedores
router.use(requireRole('EMPRESA', 'CAJA', 'INVENTARIO'));

const getEmpresaId = (req) => req.user?.empresaId || req.user?.id;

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

module.exports = router;
