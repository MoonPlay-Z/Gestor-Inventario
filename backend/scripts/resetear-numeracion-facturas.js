require('dotenv').config();
const prisma = require('../src/db/prisma');
const { nombreCorrelativoFactura } = require('../src/utils/numeracionFacturas');

async function resetearNumeracionFacturas() {
  const resultado = await prisma.$transaction(
    async (tx) => {
      // 1. Completar empresaId en facturas históricas que solo tenían usuarioId
      const backfilled = await tx.$executeRaw`
        UPDATE facturas f
        SET "empresaId" = COALESCE(u."empresaRefId", p."empresaRefId")
        FROM usuarios u
        LEFT JOIN usuarios p ON p.id = u."empresaId"
        WHERE f."usuarioId" = u.id
          AND f."empresaId" IS NULL
          AND COALESCE(u."empresaRefId", p."empresaRefId") IS NOT NULL;
      `;

      // 2. Numerar cronológicamente desde 1 por cada empresa (o grupo sin empresaId).
      // Se usa paso negativo intermedio para evitar colisiones transitorias en el índice único.
      await tx.$executeRaw`
        WITH numeradas AS (
          SELECT
            id,
            ROW_NUMBER() OVER (
              PARTITION BY COALESCE("empresaId", '__usuario__' || COALESCE("usuarioId", ''))
              ORDER BY "fechaEmision" ASC, "createdAt" ASC, id ASC
            )::int AS nuevo_num
          FROM facturas
        )
        UPDATE facturas f
        SET "numeroFactura" = -n.nuevo_num
        FROM numeradas n
        WHERE f.id = n.id;
      `;

      const actualizadas = await tx.$executeRaw`
        UPDATE facturas
        SET "numeroFactura" = -"numeroFactura"
        WHERE "numeroFactura" < 0;
      `;

      // 3. Resetear y sincronizar tabla correlativos por empresa
      await tx.correlativo.deleteMany({
        where: {
          OR: [
            { nombre: 'FACTURA' },
            { nombre: { startsWith: 'FACTURA:' } },
          ],
        },
      });

      const maxPorEmpresa = await tx.$queryRaw`
        SELECT "empresaId", MAX("numeroFactura")::int AS max_num, COUNT(*)::int AS total
        FROM facturas
        WHERE "empresaId" IS NOT NULL
        GROUP BY "empresaId";
      `;

      for (const row of maxPorEmpresa) {
        await tx.correlativo.create({
          data: {
            nombre: nombreCorrelativoFactura(row.empresaId),
            valor: Number(row.max_num),
          },
        });
      }

      const resumen = await tx.$queryRaw`
        SELECT
          f."empresaId",
          COALESCE(e.nombre, 'Sin empresa asignada') AS empresa_nombre,
          COUNT(*)::int AS total_facturas,
          MIN(f."numeroFactura")::int AS min_num,
          MAX(f."numeroFactura")::int AS max_num
        FROM facturas f
        LEFT JOIN empresas e ON e.id = f."empresaId"
        GROUP BY f."empresaId", e.nombre
        ORDER BY total_facturas DESC;
      `;

      return { backfilled, actualizadas, resumen };
    },
    { timeout: 60000 },
  );

  return resultado;
}

if (require.main === module) {
  resetearNumeracionFacturas()
    .then((res) => {
      console.log('Numeración reseteada por empresa:', JSON.stringify(res, null, 2));
    })
    .catch((err) => {
      console.error('Error al resetear numeración de facturas:', err);
      process.exitCode = 1;
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}

module.exports = { resetearNumeracionFacturas };
