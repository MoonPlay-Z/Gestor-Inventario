/**
 * Idempotencia en memoria para mutaciones que NO tienen una columna única en
 * la base de datos (abonos de `pagos` y `cxc`).
 *
 * Facturas NO lo necesita: `Factura.requestId` es @unique y la propia ruta
 * recupera la factura ganadora ante una carrera (P2002).
 *
 * Cobertura: doble clic, reintento inmediato del proxy, dos pestañas del mismo
 * navegador y peticiones concurrentes con la misma clave. La petición que llega
 * mientras otra está en curso ESPERA y devuelve el mismo resultado, en lugar de
 * ejecutar dos veces el abono.
 *
 * LIMITACIÓN (acordada en el plan): el mapa vive en el proceso. No sobrevive a
 * un reinicio del backend ni se comparte entre varias instancias de Render. Es
 * una segunda línea de defensa, no una garantía transaccional. La garantía
 * fuerte contra doble cobro de VENTAS es `Factura.requestId` + el cliente, que
 * consulta antes de reenviar.
 */
const TTL_MS = 10 * 60 * 1000;
const MAX_ENTRADAS = 500;
const store = new Map();

function purgar(ahora) {
  for (const [key, entrada] of store) {
    if (entrada.estado === 'hecho' && entrada.expiresAt <= ahora) store.delete(key);
  }
  if (store.size > MAX_ENTRADAS) {
    let excedente = store.size - MAX_ENTRADAS;
    for (const [key, entrada] of store) {
      if (excedente <= 0) break;
      if (entrada.estado === 'hecho') {
        store.delete(key);
        excedente -= 1;
      }
    }
  }
}

function idempotenciaMemoria(req, res, next) {
  const cuerpo = req.body && typeof req.body === 'object' ? req.body : {};
  const cabecera = req.get('Idempotency-Key');
  const clave = String(cabecera || cuerpo.requestId || '').trim();
  if (!clave || clave.length > 120 || req.method !== 'POST') return next();

  const empresa = req.user?.empresaId || req.user?.id || 'anon';
  const key = `${empresa}:${req.path}:${clave}`;
  const ahora = Date.now();
  purgar(ahora);

  const previo = store.get(key);
  if (previo && previo.estado === 'hecho' && previo.expiresAt > ahora) {
    return res.status(previo.status).json(previo.body);
  }
  if (previo && previo.estado === 'en_curso') {
    return previo.promise.then(({ status, body }) => res.status(status).json(body));
  }

  const entrada = { estado: 'en_curso', expiresAt: ahora + TTL_MS, promise: null, resolve: null };
  entrada.promise = new Promise((resolve) => { entrada.resolve = resolve; });
  store.set(key, entrada);

  const jsonOriginal = res.json.bind(res);
  res.json = (body) => {
    entrada.estado = 'hecho';
    entrada.status = res.statusCode;
    entrada.body = body;
    entrada.expiresAt = Date.now() + TTL_MS;
    entrada.resolve({ status: res.statusCode, body });
    return jsonOriginal(body);
  };

  // Si la petición terminó sin pasar por res.json (p. ej. error no manejado),
  // se libera la clave para no bloquear un reintento legítimo.
  res.on('finish', () => {
    if (entrada.estado === 'en_curso') {
      store.delete(key);
      entrada.resolve({ status: res.statusCode, body: undefined });
    }
  });

  next();
}

module.exports = { idempotenciaMemoria };
