/**
 * Historial LOCAL de respaldos generados. Guarda el JSON completo en IndexedDB
 * para poder volver a descargarlo sin depender del servidor. Se limita a 5
 * entradas por empresa y usa el store versionado con sello de tenant (db.ts).
 *
 * No es un respaldo del servidor: es una copia de conveniencia en el
 * dispositivo. La fuente de verdad sigue siendo el export del backend.
 */
import { borrarLocal, empresaActivaId, escribirLocal, listarLocal } from "./db";

export type EntradaRespaldo = {
  id: string;
  nombre: string;
  generadoEn: string;
  tamano: number;
  version: string;
  resumen: Record<string, number>;
  checksum: string;
  contenido: string;
  /** Sello de tenant DENTRO del propio registro: detecta manipulación local. */
  tenantId: string;
  tenantNombre: string;
};

const DOMINIO = "respaldo";
const MAX_ENTRADAS = 5;
const clave = (id: string) => `respaldo:${id}`;

export async function guardarRespaldoLocal(
  entrada: EntradaRespaldo,
  empresaId: string = empresaActivaId(),
): Promise<void> {
  await escribirLocal(clave(entrada.id), empresaId, DOMINIO, entrada);
  const todos = await listarRespaldosLocales(empresaId);
  if (todos.length > MAX_ENTRADAS) {
    for (const antiguo of todos.slice(MAX_ENTRADAS)) {
      await borrarLocal(clave(antiguo.id));
    }
  }
}

export async function listarRespaldosLocales(
  empresaId: string = empresaActivaId(),
): Promise<EntradaRespaldo[]> {
  const entradas = await listarLocal<EntradaRespaldo>(DOMINIO, empresaId);
  // Doble verificación: el sello del store (empresaId) Y el tenantId guardado
  // dentro del JSON. Si cambiaste de empresa en este dispositivo, las copias
  // de la anterior no se muestran nunca.
  return entradas
    .map((e) => e.data)
    .filter((r) => !r.tenantId || r.tenantId === empresaId)
    .sort((a, b) => String(b.generadoEn).localeCompare(String(a.generadoEn)));
}

export async function borrarRespaldoLocal(id: string): Promise<void> {
  await borrarLocal(clave(id));
}
