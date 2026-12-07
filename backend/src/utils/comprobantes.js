const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');

// Comprobantes de pago reportados desde el panel de suscripción. Se guardan
// fuera de public/ para que no se sirvan por el frontend; el único acceso es
// GET /api/activaciones/comprobantes/:archivo (solo SUPER_ADMIN).
const DIRECTORIO = path.resolve(__dirname, '../../uploads/comprobantes');
const MAX_BYTES = 5 * 1024 * 1024;
const EXTENSIONES = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

/** Guarda una imagen data:image/...;base64 y devuelve su URL interna. */
async function guardarComprobante(dataUrl) {
  if (typeof dataUrl !== 'string') {
    throw new Error('La imagen del comprobante es obligatoria.');
  }
  const coincidencia = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=\s]+)$/.exec(dataUrl);
  if (!coincidencia) {
    throw new Error('Formato de imagen inválido. Usa PNG, JPG o WEBP.');
  }
  const buffer = Buffer.from(coincidencia[2], 'base64');
  if (!buffer.length || buffer.length > MAX_BYTES) {
    throw new Error('La imagen del comprobante debe pesar menos de 5 MB.');
  }
  await fs.mkdir(DIRECTORIO, { recursive: true });
  const archivo = `${crypto.randomUUID()}.${EXTENSIONES[coincidencia[1]]}`;
  await fs.writeFile(path.join(DIRECTORIO, archivo), buffer, { mode: 0o600 });
  return { archivo, url: `/api/activaciones/comprobantes/${archivo}` };
}

/** Ruta absoluta de un comprobante, validando el nombre contra path traversal. */
function rutaComprobante(archivo) {
  if (typeof archivo !== 'string' || !/^[0-9a-f-]{36}\.(png|jpg|webp)$/i.test(archivo)) {
    return null;
  }
  return path.join(DIRECTORIO, path.basename(archivo));
}

module.exports = { guardarComprobante, rutaComprobante };
