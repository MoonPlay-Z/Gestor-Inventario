-- Relación productos por proveedor para comparación de precios y enlace con inventario
CREATE TABLE "productos_proveedores" (
    "id" TEXT NOT NULL,
    "empresaId" TEXT NOT NULL,
    "productoId" TEXT NOT NULL,
    "proveedorId" TEXT NOT NULL,
    "skuProveedor" TEXT,
    "costoUnitario" DECIMAL(12,2) NOT NULL,
    "moneda" TEXT NOT NULL DEFAULT 'USD',
    "unidadCompra" TEXT NOT NULL DEFAULT 'UNIDAD',
    "factorConversion" DECIMAL(10,4) NOT NULL DEFAULT 1,
    "esPrincipal" BOOLEAN NOT NULL DEFAULT false,
    "tiempoEntregaDias" INTEGER,
    "notas" TEXT,
    "ultimaActualizacion" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "productos_proveedores_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "productos_proveedores_productoId_proveedorId_key" ON "productos_proveedores"("productoId", "proveedorId");
CREATE INDEX "productos_proveedores_empresaId_idx" ON "productos_proveedores"("empresaId");
CREATE INDEX "productos_proveedores_productoId_idx" ON "productos_proveedores"("productoId");
CREATE INDEX "productos_proveedores_proveedorId_idx" ON "productos_proveedores"("proveedorId");

ALTER TABLE "productos_proveedores" ADD CONSTRAINT "productos_proveedores_productoId_fkey" FOREIGN KEY ("productoId") REFERENCES "productos"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "productos_proveedores" ADD CONSTRAINT "productos_proveedores_proveedorId_fkey" FOREIGN KEY ("proveedorId") REFERENCES "proveedores"("id") ON DELETE CASCADE ON UPDATE CASCADE;
