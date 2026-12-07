const test = require('node:test');
const assert = require('node:assert/strict');
const {
  VERSION_RESPALDO,
  calcularChecksum,
  calcularChecksumSobre,
  firmar,
  construirResumen,
  validarRespaldo,
  verificarConfirmacion,
} = require('./respaldo');

const SECRET = 'secreto-de-prueba';
const TENANT_A = {
  empresaRefId: 'empresa-a',
  usuarioPadreId: 'usuario-a',
  nombre: 'Empresa A',
  esSuperAdmin: false,
  secret: SECRET,
};

function datosEjemplo() {
  return {
    clientes: [{ id: 'c1', razonSocial: 'Cliente', rifCedula: 'V-1', createdAt: '2026-01-01T00:00:00.000Z' }],
    proveedores: [],
    productos: [{ id: 'p1', sku: 'P-1', nombre: 'Producto', precioVenta: '12.50' }],
    productoProveedores: [],
    facturas: [{ id: 'f1', numeroFactura: 1 }],
    itemsFactura: [{ id: 'i1', facturaId: 'f1' }],
    pagos: [{ id: 'g1', facturaId: 'f1', monto: '12.50' }],
    cierresCaja: [],
    cotizaciones: [],
    itemsCotizacion: [],
    cuentasPorCobrar: [],
    gestionesCobranza: [],
    correlativos: [],
  };
}

function sobreValido() {
  const data = datosEjemplo();
  const sobre = {
    version: VERSION_RESPALDO,
    generadoEn: '2026-12-03T10:00:00.000Z',
    tenant: {
      empresaRefId: 'empresa-a',
      usuarioPadreId: 'usuario-a',
      nombre: 'Empresa A',
      alcance: 'EMPRESA',
    },
    configEmpresa: { tasaDolar: 100, monedaExhibicion: 'USD' },
    resumen: construirResumen(data),
    data,
  };
  sobre.checksum = calcularChecksumSobre(sobre);
  sobre.firma = firmar(sobre.checksum, sobre.tenant.empresaRefId, SECRET);
  return sobre;
}

test('el checksum legacy es determinista y sobrevive al round-trip JSON', () => {
  const conPrisma = {
    ...datosEjemplo(),
    productos: [{ id: 'p1', precioVenta: { toJSON: () => '12.50' }, createdAt: new Date('2026-01-01T00:00:00.000Z') }],
  };
  assert.equal(calcularChecksum(conPrisma), calcularChecksum(JSON.parse(JSON.stringify(conPrisma))));
});

test('el resumen cuenta las 13 colecciones del respaldo completo', () => {
  const r = construirResumen(datosEjemplo());
  assert.equal(r.productos, 1);
  assert.equal(r.cuentasPorCobrar, 0);
  assert.equal(r.total, 5);
});

test('un sobre v3 íntegro de la MISMA empresa es válido', () => {
  const r = validarRespaldo(sobreValido(), TENANT_A);
  assert.equal(r.valido, true, r.errores.join(' '));
  assert.equal(r.checksumValido, true);
  assert.equal(r.firmaValida, true);
  assert.equal(r.tenantCoincide, true);
});

test('EDITAR el tenant invalida el checksum (aunque se recalcule la firma)', () => {
  const sobre = sobreValido();
  sobre.tenant.empresaRefId = 'empresa-b';
  sobre.firma = firmar(sobre.checksum, 'empresa-b', SECRET); // atacante recalcula la firma
  const r = validarRespaldo(sobre, TENANT_A);
  assert.equal(r.valido, false);
  assert.equal(r.checksumValido, false);
  assert.ok(r.errores.some((e) => e.includes('checksum')));
});

test('falsificar la firma sin el secret correcto se rechaza', () => {
  const sobre = sobreValido();
  sobre.firma = firmar(sobre.checksum, sobre.tenant.empresaRefId, 'otro-secret');
  const r = validarRespaldo(sobre, TENANT_A);
  assert.equal(r.valido, false);
  assert.equal(r.firmaValida, false);
});

test('un respaldo de OTRA empresa no se puede restaurar aquí', () => {
  const sobre = sobreValido();
  sobre.tenant.empresaRefId = 'empresa-b';
  sobre.tenant.usuarioPadreId = 'usuario-b';
  sobre.checksum = calcularChecksumSobre(sobre);
  sobre.firma = firmar(sobre.checksum, 'empresa-b', SECRET);
  const r = validarRespaldo(sobre, TENANT_A);
  assert.equal(r.valido, false);
  assert.equal(r.tenantCoincide, false);
});

test('GLOBAL sólo lo acepta un SUPER_ADMIN', () => {
  const sobre = sobreValido();
  sobre.tenant.alcance = 'GLOBAL';
  sobre.checksum = calcularChecksumSobre(sobre);
  sobre.firma = firmar(sobre.checksum, sobre.tenant.empresaRefId, SECRET);
  assert.equal(validarRespaldo(sobre, TENANT_A).valido, false);
  assert.equal(validarRespaldo(sobre, { ...TENANT_A, esSuperAdmin: true }).valido, true);
});

test('respaldos v1/v2 se pueden INSPECCIONAR pero NUNCA restaurar', () => {
  const viejo = { version: '2.0.0', timestamp: '2025-01-01T00:00:00.000Z', data: datosEjemplo() };
  assert.equal(validarRespaldo(viejo, TENANT_A).valido, true);
  const paraImportar = validarRespaldo(viejo, TENANT_A, { paraImportar: true });
  assert.equal(paraImportar.valido, false);
  assert.ok(paraImportar.errores.some((e) => e.includes('sin firma')));
});

test('la doble confirmación exige acción y nombre exacto de la empresa', () => {
  assert.equal(verificarConfirmacion({ accion: 'RESTAURAR', nombre: 'Empresa A' }, 'RESTAURAR', 'Empresa A'), true);
  assert.equal(verificarConfirmacion({ accion: 'RESTAURAR', nombre: 'Otra' }, 'RESTAURAR', 'Empresa A'), false);
  assert.equal(verificarConfirmacion({ accion: 'MIGRAR', nombre: 'Empresa A' }, 'RESTAURAR', 'Empresa A'), false);
  assert.equal(verificarConfirmacion(null, 'RESTAURAR', 'Empresa A'), false);
});

test('un archivo sin colecciones es rechazado', () => {
  const r = validarRespaldo({ version: VERSION_RESPALDO, data: { clientes: 'no-es-lista' } }, TENANT_A);
  assert.equal(r.valido, false);
});
