-- Respaldos por empresa y migración asistida.
-- El tenant se sella dentro del sobre firmado (checksum + HMAC); estas tablas
-- sólo registran el historial y los tokens de un solo uso en la BD.

CREATE TABLE "respaldos_empresa" (
    "id" TEXT NOT NULL,
    "empresaRefId" TEXT NOT NULL,
    "creadoPorId" TEXT,
    "version" TEXT NOT NULL,
    "checksum" TEXT NOT NULL,
    "firma" TEXT NOT NULL,
    "alcance" TEXT NOT NULL DEFAULT 'EMPRESA',
    "resumen" TEXT,
    "estado" TEXT NOT NULL DEFAULT 'GENERADO',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "respaldos_empresa_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "respaldos_empresa_empresaRefId_idx" ON "respaldos_empresa"("empresaRefId");
CREATE INDEX "respaldos_empresa_estado_idx" ON "respaldos_empresa"("estado");

CREATE TABLE "migraciones_respaldo" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "respaldoId" TEXT NOT NULL,
    "empresaOrigenId" TEXT NOT NULL,
    "empresaDestinoId" TEXT,
    "usuarioDestinoId" TEXT,
    "estado" TEXT NOT NULL DEFAULT 'PENDIENTE',
    "expiraEn" TIMESTAMP(3) NOT NULL,
    "aplicadaEn" TIMESTAMP(3),
    "creadoPorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "migraciones_respaldo_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "migraciones_respaldo_token_key" ON "migraciones_respaldo"("token");
CREATE INDEX "migraciones_respaldo_estado_idx" ON "migraciones_respaldo"("estado");
CREATE INDEX "migraciones_respaldo_expiraEn_idx" ON "migraciones_respaldo"("expiraEn");
CREATE INDEX "migraciones_respaldo_respaldoId_idx" ON "migraciones_respaldo"("respaldoId");

ALTER TABLE "respaldos_empresa" ADD CONSTRAINT "respaldos_empresa_empresaRefId_fkey"
    FOREIGN KEY ("empresaRefId") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "migraciones_respaldo" ADD CONSTRAINT "migraciones_respaldo_respaldoId_fkey"
    FOREIGN KEY ("respaldoId") REFERENCES "respaldos_empresa"("id") ON DELETE CASCADE ON UPDATE CASCADE;
