const { IS_SQLITE } = require('../db/prisma');

function nombreCorrelativoFactura(empresaId) {
  return empresaId ? `FACTURA:${empresaId}` : 'FACTURA';
}

/**
 * Devuelve el siguiente número de factura independiente por empresa.
 * Cada empresa inicia su propio contador desde 0 (primera factura = 1).
 *
 * Usa upsert atómico sobre `correlativos` y se alinea con el MAX("numeroFactura")
 * de esa empresa por si existen facturas históricas o restauradas de respaldo.
 */
async function obtenerSiguienteNumeroFactura(tx, empresaId = null) {
  const nombre = nombreCorrelativoFactura(empresaId);
  const maxRow = await tx.factura.aggregate({
    where: empresaId ? { empresaId } : { empresaId: null },
    _max: { numeroFactura: true },
  });
  const maxActual = Number(maxRow?._max?.numeroFactura ?? 0);

  if (IS_SQLITE) {
    const result = await tx.$queryRaw`
      INSERT INTO correlativos (nombre, valor)
      VALUES (${nombre}, ${maxActual + 1})
      ON CONFLICT (nombre) DO UPDATE
        SET valor = MAX(correlativos.valor, ${maxActual}) + 1
      RETURNING valor;
    `;
    return Number(result[0].valor);
  }

  const result = await tx.$queryRaw`
    INSERT INTO correlativos (nombre, valor)
    VALUES (${nombre}, ${maxActual + 1})
    ON CONFLICT (nombre) DO UPDATE
      SET valor = GREATEST(correlativos.valor, ${maxActual}) + 1
    RETURNING valor;
  `;
  return Number(result[0].valor);
}

module.exports = { obtenerSiguienteNumeroFactura, nombreCorrelativoFactura };
