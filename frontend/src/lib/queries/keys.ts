/**
 * Fábricas de query keys canónicas.
 *
 * Antes cada pestaña de Inventario pedía el mismo `/api/productos` con una
 * clave distinta (y el conteo disparaba una petición por cada tecla). Con estas
 * fábricas las vistas comparten una sola entrada de caché y la invalidación es
 * quirúrgica (`["productos"]`) en lugar de `invalidateQueries()` global.
 */
export const qk = {
  productos: (params: Record<string, string> = {}) =>
    ["productos", params] as const,
  metricas: () => ["productos", "metricas"] as const,
  integridad: () => ["productos", "integridad"] as const,
  alertas: () => ["productos", "alertas"] as const,
  categorias: () => ["productos", "categorias"] as const,
  movimientos: (params: Record<string, string>) =>
    ["movimientos", "inventario", params] as const,
  permisos: () => ["roles", "permisos"] as const,
  tasa: () => ["tasa"] as const,
  facturas: () => ["facturas"] as const,
  dashboard: () => ["dashboard"] as const,
};
