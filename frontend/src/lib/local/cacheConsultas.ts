/**
 * Caché de consultas persistida: stale-while-revalidate sin dependencias.
 *
 * - Al abrir la app se hidrata el QueryClient con la última respuesta buena de
 *   cada query, para que un 401, una red lenta o una recarga NO dejen tablas
 *   vacías. React Query revalida en segundo plano con su `staleTime` normal.
 * - Cada respuesta exitosa se escribe en el store local con sello de empresa y
 *   versión de esquema (ver `db.ts`).
 * - Nunca se persisten respuestas de mutaciones ni datos de autenticación.
 */
import type { QueryClient } from "@tanstack/react-query";
import { empresaActivaId, escribirLocal, listarLocal, purgarLocal } from "./db";

const DOMINIO = "consulta";
const MAX_EDAD_MS = 24 * 60 * 60 * 1000;

/** Sólo lecturas cuyo primer segmento esté aquí; evita llenar la cuota. */
const DOMINIOS_PERMITIDOS = new Set([
  "productos",
  "categorias",
  "tasa",
  "config",
  "clientes",
  "proveedores",
  "dashboard",
  "reportes",
  "movimientos",
  "facturas",
]);

type CacheConsulta = { queryKey: readonly unknown[]; data: unknown };

function claveCache(queryKey: readonly unknown[]): string {
  return `consulta:${JSON.stringify(queryKey)}`;
}

function esPersistible(queryKey: readonly unknown[]): boolean {
  return queryKey.length > 0 && DOMINIOS_PERMITIDOS.has(String(queryKey[0]));
}

/** Carga las respuestas locales en el QueryClient. Devuelve cuántas hidrató. */
export async function hidratarConsultas(
  queryClient: QueryClient,
  empresaId: string = empresaActivaId(),
): Promise<number> {
  await purgarLocal(empresaId, MAX_EDAD_MS);
  const entradas = await listarLocal<CacheConsulta>(DOMINIO, empresaId);
  let hidratadas = 0;
  for (const entrada of entradas) {
    const datos = entrada.data;
    if (!datos || !Array.isArray(datos.queryKey) || !esPersistible(datos.queryKey)) continue;
    queryClient.setQueryData(datos.queryKey, datos.data);
    hidratadas += 1;
  }
  return hidratadas;
}

/** Persiste en segundo plano cada respuesta exitosa. Devuelve cleanup. */
export function suscribirCacheConsultas(
  queryClient: QueryClient,
  empresaId: string = empresaActivaId(),
): () => void {
  return queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== "updated") return;
    const accion = event.action as { type?: string; data?: unknown } | undefined;
    if (accion?.type !== "success") return;
    const queryKey = event.query.queryKey as readonly unknown[];
    if (!esPersistible(queryKey)) return;
    void escribirLocal(claveCache(queryKey), empresaId, DOMINIO, {
      queryKey,
      data: accion.data,
    });
  });
}
