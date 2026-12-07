-- Agregar campos whatsapp, nombreEmpresa e imagenComprobante a solicitud de activacion
ALTER TABLE "solicitudes_activacion"
  ADD COLUMN "whatsapp" TEXT,
  ADD COLUMN "nombreEmpresa" TEXT,
  ADD COLUMN "imagenComprobante" TEXT;
