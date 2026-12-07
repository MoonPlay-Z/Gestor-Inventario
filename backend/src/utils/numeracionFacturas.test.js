const test = require('node:test');
const assert = require('node:assert/strict');
const {
  obtenerSiguienteNumeroFactura,
  nombreCorrelativoFactura,
} = require('./numeracionFacturas');

function createMockTx(initialMaxByEmpresa = {}) {
  const correlativos = new Map();
  return {
    correlativos,
    factura: {
      async aggregate({ where }) {
        const key = where?.empresaId ?? '__null__';
        return { _max: { numeroFactura: initialMaxByEmpresa[key] ?? null } };
      },
    },
    async $queryRaw(strings, ...values) {
      // Extrae (nombre, valorInicial, maxActual) del template literal parametrizado.
      const nombre = values[0];
      const maxActual = values[2];
      const previo = correlativos.get(nombre);
      const siguiente = previo === undefined
        ? Number(values[1])
        : Math.max(previo, Number(maxActual)) + 1;
      correlativos.set(nombre, siguiente);
      return [{ valor: siguiente }];
    },
  };
}

test('cada empresa inicia su numeración desde 0 (primera factura = 1) de forma independiente', async () => {
  const tx = createMockTx();

  assert.equal(nombreCorrelativoFactura('emp-a'), 'FACTURA:emp-a');
  assert.equal(nombreCorrelativoFactura('emp-b'), 'FACTURA:emp-b');

  assert.equal(await obtenerSiguienteNumeroFactura(tx, 'emp-a'), 1);
  assert.equal(await obtenerSiguienteNumeroFactura(tx, 'emp-a'), 2);
  assert.equal(await obtenerSiguienteNumeroFactura(tx, 'emp-b'), 1);
  assert.equal(await obtenerSiguienteNumeroFactura(tx, 'emp-a'), 3);
  assert.equal(await obtenerSiguienteNumeroFactura(tx, 'emp-b'), 2);
});

test('auto-alinea el correlativo con el máximo histórico de esa empresa', async () => {
  const tx = createMockTx({ 'emp-legacy': 42 });

  assert.equal(await obtenerSiguienteNumeroFactura(tx, 'emp-legacy'), 43);
  assert.equal(await obtenerSiguienteNumeroFactura(tx, 'emp-legacy'), 44);
  // Otra empresa nueva sigue arrancando en 1
  assert.equal(await obtenerSiguienteNumeroFactura(tx, 'emp-nueva'), 1);
});
