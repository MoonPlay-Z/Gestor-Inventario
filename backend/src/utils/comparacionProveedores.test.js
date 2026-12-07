const test = require('node:test');
const assert = require('node:assert/strict');
const {
  normalizarCostoUnitarioUSD,
  construirComparacionProducto,
} = require('./comparacionProveedores');

test('normaliza costos en USD y VES considerando el factor de conversión por presentación', () => {
  // Bulto de 12 unidades en USD: $18 / 12 = $1.50 por unidad
  const bultoUsd = normalizarCostoUnitarioUSD({
    costoUnitario: 18,
    moneda: 'USD',
    factorConversion: 12,
    tasa: 50,
  });
  assert.equal(bultoUsd.costoUnitarioUSDRedondeado, '1.50');

  // Caja de 10 unidades en VES: 650 Bs / 10 = 65 Bs/u ÷ 50 = $1.30 por unidad
  const cajaVes = normalizarCostoUnitarioUSD({
    costoUnitario: 650,
    moneda: 'VES',
    factorConversion: 10,
    tasa: 50,
  });
  assert.equal(cajaVes.costoUnitarioUSDRedondeado, '1.30');
});

test('ordena proveedores del más económico al más costoso y calcula ahorro', () => {
  const producto = {
    id: 'p1',
    sku: 'PROD-00001',
    nombre: 'Harina P.A.N.',
    categoria: 'Víveres',
    unidadMedida: 'UNIDAD',
    esVentaPorPeso: false,
    precioVenta: '2.00',
    costoCompra: '1.50',
    stockActual: '40',
  };

  const vinculos = [
    {
      id: 'v1',
      productoId: 'p1',
      proveedorId: 'prov-1',
      costoUnitario: '18.00',
      moneda: 'USD',
      unidadCompra: 'BULTO',
      factorConversion: '12',
      esPrincipal: true,
      proveedor: { id: 'prov-1', nombre: 'Distribuidora A', activo: true },
    },
    {
      id: 'v2',
      productoId: 'p1',
      proveedorId: 'prov-2',
      costoUnitario: '600.00',
      moneda: 'VES',
      unidadCompra: 'CAJA',
      factorConversion: '10',
      esPrincipal: false,
      proveedor: { id: 'prov-2', nombre: 'Mayorista B', activo: true },
    },
    {
      id: 'v3',
      productoId: 'p1',
      proveedorId: 'prov-inactivo',
      costoUnitario: '1.00',
      moneda: 'USD',
      unidadCompra: 'UNIDAD',
      factorConversion: '1',
      esPrincipal: false,
      proveedor: { id: 'prov-inactivo', nombre: 'Inactivo', activo: false },
    },
  ];

  const comp = construirComparacionProducto({ producto, vinculos, tasa: 50 });

  assert.equal(comp.cantidadProveedores, 2);
  assert.equal(comp.mejorPrecioUSD, '1.20');
  assert.equal(comp.peorPrecioUSD, '1.50');
  assert.equal(comp.ahorroUSD, '0.30');
  assert.equal(comp.ofertas[0].proveedor.nombre, 'Mayorista B');
  assert.equal(comp.ofertas[0].esMejorPrecio, true);
  assert.equal(comp.ofertas[1].proveedor.nombre, 'Distribuidora A');
  assert.equal(comp.ofertas[1].esMejorPrecio, false);
  assert.equal(comp.ofertas[1].diferenciaVsMejorUSD, '0.30');
});
