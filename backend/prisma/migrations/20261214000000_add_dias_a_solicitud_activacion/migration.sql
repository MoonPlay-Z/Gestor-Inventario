-- Agregar campo dias a solicitud de activacion
ALTER TABLE "solicitudes_activacion"
  ADD COLUMN "dias" INTEGER;
