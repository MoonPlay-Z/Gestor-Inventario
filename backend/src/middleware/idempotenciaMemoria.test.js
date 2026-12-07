const test = require('node:test');
const assert = require('node:assert/strict');
const { idempotenciaMemoria } = require('./idempotenciaMemoria');

function crearReq(clave, empresa = 'e1', path = '/api/pagos') {
  return {
    method: 'POST',
    path,
    body: {},
    user: { id: empresa, empresaId: null },
    get(name) { return name === 'Idempotency-Key' ? clave : undefined; },
  };
}

function crearRes() {
  const listeners = {};
  return {
    statusCode: 200,
    body: undefined,
    status(n) { this.statusCode = n; return this; },
    json(body) { this.body = body; this.emit('finish'); return this; },
    on(ev, fn) { (listeners[ev] ||= []).push(fn); return this; },
    emit(ev) { (listeners[ev] || []).forEach((f) => f()); },
  };
}

test('un reenvío con la misma clave devuelve la respuesta cacheada SIN reejecutar', async () => {
  let ejecuciones = 0;
  const r1 = crearRes();
  await new Promise((resolve) => {
    idempotenciaMemoria(crearReq('K1'), r1, () => {
      ejecuciones += 1;
      r1.status(201).json({ id: 'pago-1' });
      resolve();
    });
  });

  const r2 = crearRes();
  let nextLlamado = false;
  idempotenciaMemoria(crearReq('K1'), r2, () => { nextLlamado = true; });

  assert.equal(ejecuciones, 1);
  assert.equal(nextLlamado, false);
  assert.equal(r2.statusCode, 201);
  assert.deepEqual(r2.body, { id: 'pago-1' });
});

test('dos peticiones concurrentes con la misma clave: la segunda ESPERA y no ejecuta dos abonos', async () => {
  let ejecuciones = 0;
  const r1 = crearRes();
  let completarPrimera;

  // La primera petición queda "en curso": el handler aún no respondió.
  idempotenciaMemoria(crearReq('K2'), r1, () => {
    completarPrimera = () => {
      ejecuciones += 1;
      r1.status(201).json({ id: 'pago-2' });
    };
  });

  const r2 = crearRes();
  let nextLlamado = false;
  const esperaSegunda = idempotenciaMemoria(crearReq('K2'), r2, () => { nextLlamado = true; });

  completarPrimera();
  await esperaSegunda;

  assert.equal(nextLlamado, false);
  assert.equal(ejecuciones, 1);
  assert.equal(r2.statusCode, 201);
  assert.deepEqual(r2.body, { id: 'pago-2' });
});

test('sin clave de idempotencia no se intercepta nada', () => {
  let ejecuciones = 0;
  const r = crearRes();
  idempotenciaMemoria(crearReq(''), r, () => { ejecuciones += 1; });
  idempotenciaMemoria(crearReq(''), crearRes(), () => { ejecuciones += 1; });
  assert.equal(ejecuciones, 2);
});

test('la misma clave en DOS empresas no colisiona', () => {
  let ejecuciones = 0;
  const r1 = crearRes();
  idempotenciaMemoria(crearReq('K3', 'e1'), r1, () => {
    ejecuciones += 1;
    r1.status(201).json({ empresa: 'e1' });
  });
  const r2 = crearRes();
  idempotenciaMemoria(crearReq('K3', 'e2'), r2, () => {
    ejecuciones += 1;
    r2.status(201).json({ empresa: 'e2' });
  });
  assert.equal(ejecuciones, 2);
  assert.deepEqual(r2.body, { empresa: 'e2' });
});
