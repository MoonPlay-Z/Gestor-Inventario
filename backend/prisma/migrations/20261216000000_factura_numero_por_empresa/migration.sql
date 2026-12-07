-- Numeración de facturas independiente por empresa (iniciando desde 0 -> #1).
ALTER TABLE "facturas" ALTER COLUMN "numeroFactura" DROP DEFAULT;

DROP INDEX IF EXISTS "facturas_numeroFactura_key";

CREATE INDEX IF NOT EXISTS "facturas_numeroFactura_idx" ON "facturas"("numeroFactura");
CREATE UNIQUE INDEX IF NOT EXISTS "facturas_empresaId_numeroFactura_key" ON "facturas"("empresaId", "numeroFactura");
