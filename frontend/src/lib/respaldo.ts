/** Helpers del módulo de respaldos (lectura, parseo y descarga). */
export type RespaldoJSON = {
  version?: string;
  generadoEn?: string;
  timestamp?: string;
  empresaId?: string;
  empresaNombre?: string | null;
  checksum?: string;
  resumen?: Record<string, number>;
  data?: Record<string, unknown>;
  config?: unknown;
};

/** FileReader funciona en navegador, WebView y jsdom (Blob.text() no siempre). */
export function leerTexto(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("No se pudo leer el archivo."));
    reader.readAsText(blob);
  });
}

export function parsearRespaldo(texto: string): RespaldoJSON {
  let json: unknown;
  try {
    json = JSON.parse(texto);
  } catch {
    throw new Error("El archivo no es un JSON válido.");
  }
  if (!json || typeof json !== "object") {
    throw new Error("El archivo no tiene la estructura de un respaldo.");
  }
  const obj = json as RespaldoJSON;
  if (!obj.data || typeof obj.data !== "object") {
    throw new Error("El archivo no contiene la sección de datos del respaldo.");
  }
  return obj;
}

export function descargarTexto(texto: string, nombre: string, mime = "application/json"): void {
  const blob = new Blob([texto], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = nombre;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  // Se revoca en el siguiente tick para no cortar la descarga en WebViews.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function formatearTamano(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Nombre corto y legible: Empresa-AAAA-MM-DD-HHmm.
 * 「Hora corta」 = horas y minutos, sin segundos. Se sanea el nombre de la
 * empresa para que sirva como filename en cualquier sistema operativo.
 */
export function nombreRespaldo(fecha: Date = new Date(), nombreEmpresa = ""): string {
  const slug = String(nombreEmpresa || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "empresa";
  // Hora de Venezuela (UTC-4), igual que fechaEnVenezuela() en el backend,
  // para que el nombre del archivo coincida en servidor y dispositivo.
  const partes = new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/Caracas",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(fecha);
  const valor = (tipo: string) => partes.find((p) => p.type === tipo)?.value ?? "00";
  const dia = `${valor("year")}-${valor("month")}-${valor("day")}`;
  const hora = `${valor("hour")}${valor("minute")}`;
  return `${slug}-${dia}-${hora}.json`;
}

export function fechaLegible(iso?: string | null): string {
  if (!iso) return "Fecha desconocida";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Fecha desconocida";
  return d.toLocaleString("es-VE");
}
