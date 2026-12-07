/**
 * Almacenamiento local estructurado y versionado.
 *
 * Objetivo: que una recarga, un 401 o una caída de red NO dejen la UI vacía.
 * - IndexedDB en el navegador (catálogos de cientos de productos y borradores).
 * - Fallback a localStorage cuando IndexedDB no existe (SSR, jsdom, WebView
 *   restringido), con el mismo contrato.
 * - Cada entrada lleva `empresaId` y `schemaVersion`: al cambiar de empresa o
 *   de versión se descarta, para no mezclar datos de otro inquilino ni leer
 *   registros corruptos.
 * - Los `Decimal` se guardan tal cual llegan (string); aquí nunca se hace
 *   aritmética ni se comparan con < / >.
 */

export const SCHEMA_VERSION = 1;

const DB_NAME = "gestorpos-local";
const DB_VERSION = 1;
const STORE = "entradas";
const LS_PREFIX = "gestorpos:local:";

export type EntradaLocal<T> = {
  key: string;
  empresaId: string;
  dominio: string;
  data: T;
  fetchedAt: number;
  schemaVersion: number;
};

type IDBCache = IDBDatabase | null;
let dbPromise: Promise<IDBCache> | null = null;

function tieneIDB(): boolean {
  return typeof indexedDB !== "undefined" && indexedDB !== null;
}

function abrirDB(): Promise<IDBCache> {
  if (!tieneIDB()) return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = new Promise<IDBCache>((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) {
          db.createObjectStore(STORE, { keyPath: "key" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

function claveLS(key: string): string {
  return `${LS_PREFIX}${key}`;
}

function validar<T>(entrada: EntradaLocal<T> | null | undefined, empresaId: string): EntradaLocal<T> | null {
  if (!entrada || typeof entrada !== "object") return null;
  if (entrada.schemaVersion !== SCHEMA_VERSION) return null;
  if (entrada.empresaId !== empresaId) return null;
  if (typeof entrada.fetchedAt !== "number" || !("data" in entrada)) return null;
  return entrada;
}

/** Lee una entrada; descarta (y borra) registros de otra empresa o versión. */
export async function leerLocal<T>(key: string, empresaId: string): Promise<EntradaLocal<T> | null> {
  const db = await abrirDB();
  if (db) {
    const entrada = await new Promise<EntradaLocal<T> | null>((resolve) => {
      try {
        const tx = db.transaction(STORE, "readonly");
        const req = tx.objectStore(STORE).get(key);
        req.onsuccess = () => resolve((req.result as EntradaLocal<T>) ?? null);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
    const valida = validar(entrada, empresaId);
    if (!valida && entrada) await borrarLocal(key);
    return valida;
  }
  try {
    const raw = localStorage.getItem(claveLS(key));
    if (!raw) return null;
    const entrada = JSON.parse(raw) as EntradaLocal<T>;
    const valida = validar(entrada, empresaId);
    if (!valida) await borrarLocal(key);
    return valida;
  } catch {
    return null;
  }
}

export async function escribirLocal<T>(
  key: string,
  empresaId: string,
  dominio: string,
  data: T,
): Promise<void> {
  const entrada: EntradaLocal<T> = {
    key,
    empresaId,
    dominio,
    data,
    fetchedAt: Date.now(),
    schemaVersion: SCHEMA_VERSION,
  };
  const db = await abrirDB();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE, "readwrite");
        tx.objectStore(STORE).put(entrada);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      } catch {
        resolve();
      }
    });
    return;
  }
  try {
    localStorage.setItem(claveLS(key), JSON.stringify(entrada));
  } catch {
    // Cuota llena o storage bloqueado: la app sigue funcionando con la red.
  }
}

export async function borrarLocal(key: string): Promise<void> {
  const db = await abrirDB();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE, "readwrite");
        tx.objectStore(STORE).delete(key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
    return;
  }
  try {
    localStorage.removeItem(claveLS(key));
  } catch {
    // noop
  }
}

/** Lista las entradas de un dominio de la empresa activa. */
export async function listarLocal<T>(dominio: string, empresaId: string): Promise<EntradaLocal<T>[]> {
  const db = await abrirDB();
  let entradas: EntradaLocal<T>[] = [];
  if (db) {
    entradas = await new Promise<EntradaLocal<T>[]>((resolve) => {
      try {
        const tx = db.transaction(STORE, "readonly");
        const req = tx.objectStore(STORE).getAll();
        req.onsuccess = () => resolve((req.result as EntradaLocal<T>[]) ?? []);
        req.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
    });
  } else {
    try {
      for (let i = 0; i < localStorage.length; i += 1) {
        const k = localStorage.key(i);
        if (!k || !k.startsWith(LS_PREFIX)) continue;
        const raw = localStorage.getItem(k);
        if (!raw) continue;
        entradas.push(JSON.parse(raw) as EntradaLocal<T>);
      }
    } catch {
      entradas = [];
    }
  }
  const resultado: EntradaLocal<T>[] = [];
  for (const entrada of entradas) {
    const valida = validar(entrada, empresaId);
    if (valida && valida.dominio === dominio) resultado.push(valida);
    else if (!valida) await borrarLocal(entrada.key);
  }
  return resultado;
}

/** Purga entradas de otras empresas (fuga entre inquilinos) y las caducadas. */
export async function purgarLocal(empresaId: string, maxAgeMs?: number): Promise<number> {
  const db = await abrirDB();
  let entradas: EntradaLocal<unknown>[] = [];
  if (db) {
    entradas = await new Promise<EntradaLocal<unknown>[]>((resolve) => {
      try {
        const tx = db.transaction(STORE, "readonly");
        const req = tx.objectStore(STORE).getAll();
        req.onsuccess = () => resolve((req.result as EntradaLocal<unknown>[]) ?? []);
        req.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
    });
  } else {
    try {
      for (let i = 0; i < localStorage.length; i += 1) {
        const k = localStorage.key(i);
        if (!k || !k.startsWith(LS_PREFIX)) continue;
        const raw = localStorage.getItem(k);
        if (raw) entradas.push(JSON.parse(raw) as EntradaLocal<unknown>);
      }
    } catch {
      entradas = [];
    }
  }
  const ahora = Date.now();
  let borradas = 0;
  for (const entrada of entradas) {
    const caducada = maxAgeMs != null && ahora - entrada.fetchedAt > maxAgeMs;
    if (entrada.empresaId !== empresaId || entrada.schemaVersion !== SCHEMA_VERSION || caducada) {
      await borrarLocal(entrada.key);
      borradas += 1;
    }
  }
  return borradas;
}

/** Empresa activa de la sesión (null si no hay sesión o estamos en SSR). */
export function empresaActivaId(): string {
  if (typeof window === "undefined") return "sin-empresa";
  try {
    const raw = localStorage.getItem("empresa");
    if (!raw) return "sin-empresa";
    const empresa = JSON.parse(raw) as { id?: string };
    return empresa.id || "sin-empresa";
  } catch {
    return "sin-empresa";
  }
}
