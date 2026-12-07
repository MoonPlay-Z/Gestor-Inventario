const { Decimal } = require('decimal.js');

const MONEDAS_PROVEEDOR = Object.freeze(['USD', 'VES']);

/**
 * Normaliza el costo de compra de un proveedor a costo unitario en USD
 * considerando el factor de conversión (ej. bulto de 12 unidades) y la tasa
 * vigente cuando la oferta está expresada en bolívares (VES).
 */
function normalizarCostoUnitarioUSD({
  costoUnitario,
  moneda = 'USD',
  factorConversion = 1,
  tasa = 1,
}) {
  const costoDec = new Decimal(String(costoUnitario ?? '0'));
  const factorDec = new Decimal(String(factorConversion ?? '1'));
  const tasaDec = new Decimal(String(tasa ?? '1'));

  if (!costoDec.isFinite() || costoDec.lt(0)) {
    throw new Error('El costo unitario debe ser un número mayor o igual a 0');
  }
  if (!factorDec.isFinite() || factorDec.lte(0)) {
    throw new Error('El factor de conversión debe ser mayor a 0');
  }

  const costoPorUnidadOriginal = costoDec.div(factorDec);
  const monedaNormalizada = String(moneda || 'USD').toUpperCase();
  const costoPorUnidadUSD =
    monedaNormalizada === 'VES' && tasaDec.isFinite() && tasaDec.gt(0)
      ? costoPorUnidadOriginal.div(tasaDec)
      : costoPorUnidadOriginal;

  return {
    moneda: MONEDAS_PROVEEDOR.includes(monedaNormalizada) ? monedaNormalizada : 'USD',
    costoUnitario: costoDec.toFixed(2),
    factorConversion: factorDec.toFixed(4),
    costoPorUnidadOriginal: costoPorUnidadOriginal.toFixed(4),
    costoUnitarioUSD: costoPorUnidadUSD.toFixed(4),
    costoUnitarioUSDRedondeado: costoPorUnidadUSD.toFixed(2),
  };
}

function precioVentaRealUSD(producto) {
  if (!producto) return new Decimal(0);
  const esPeso = Boolean(producto.esVentaPorPeso);
  const precioKilo = new Decimal(String(producto.precioPorKilo ?? '0'));
  const precioBase = new Decimal(String(producto.precioVenta ?? '0'));
  if (esPeso && precioKilo.gt(0)) return precioKilo;
  return precioBase;
}

function enriquecerOfertaProveedor({ vinculo, producto, tasa }) {
  const norm = normalizarCostoUnitarioUSD({
    costoUnitario: vinculo.costoUnitario,
    moneda: vinculo.moneda,
    factorConversion: vinculo.factorConversion,
    tasa,
  });

  const costoUsdDec = new Decimal(norm.costoUnitarioUSD);
  const ventaUsdDec = precioVentaRealUSD(producto);
  const margenUSD = ventaUsdDec.sub(costoUsdDec);
  const margenPct = ventaUsdDec.gt(0)
    ? margenUSD.div(ventaUsdDec).mul(100).toFixed(1)
    : '0.0';

  return {
    id: vinculo.id,
    productoId: vinculo.productoId,
    proveedorId: vinculo.proveedorId,
    skuProveedor: vinculo.skuProveedor ?? null,
    costoUnitario: norm.costoUnitario,
    moneda: norm.moneda,
    unidadCompra: vinculo.unidadCompra || 'UNIDAD',
    factorConversion: norm.factorConversion,
    costoPorUnidadOriginal: norm.costoPorUnidadOriginal,
    costoUnitarioUSD: norm.costoUnitarioUSDRedondeado,
    costoUnitarioUSDPreciso: norm.costoUnitarioUSD,
    esPrincipal: Boolean(vinculo.esPrincipal),
    tiempoEntregaDias: vinculo.tiempoEntregaDias ?? null,
    notas: vinculo.notas ?? null,
    ultimaActualizacion: vinculo.ultimaActualizacion ?? vinculo.updatedAt ?? null,
    margenEstimadoUSD: margenUSD.toFixed(2),
    margenEstimadoPct: margenPct,
    esMejorPrecio: false,
    diferenciaVsMejorUSD: '0.00',
    ...(vinculo.proveedor
      ? {
          proveedor: {
            id: vinculo.proveedor.id,
            nombre: vinculo.proveedor.nombre,
            rif: vinculo.proveedor.rif ?? null,
            telefono: vinculo.proveedor.telefono ?? null,
            activo: vinculo.proveedor.activo !== false,
          },
        }
      : {}),
    ...(vinculo.producto
      ? {
          producto: {
            id: vinculo.producto.id,
            sku: vinculo.producto.sku,
            nombre: vinculo.producto.nombre,
            categoria: vinculo.producto.categoria,
            unidadMedida: vinculo.producto.unidadMedida,
            esVentaPorPeso: Boolean(vinculo.producto.esVentaPorPeso),
            precioVenta: new Decimal(String(vinculo.producto.precioVenta ?? '0')).toFixed(2),
            precioPorKilo:
              vinculo.producto.precioPorKilo != null
                ? new Decimal(String(vinculo.producto.precioPorKilo)).toFixed(2)
                : null,
            costoCompra: new Decimal(String(vinculo.producto.costoCompra ?? '0')).toFixed(2),
            stockActual: String(vinculo.producto.stockActual ?? '0'),
          },
        }
      : {}),
  };
}

/**
 * Ordena las ofertas de un producto de menor a mayor costo unitario en USD,
 * marca la mejor oferta y calcula el ahorro respecto a la oferta más costosa.
 */
function construirComparacionProducto({ producto, vinculos, tasa }) {
  const ofertas = vinculos
    .filter((v) => !v.proveedor || v.proveedor.activo !== false)
    .map((v) => enriquecerOfertaProveedor({ vinculo: v, producto, tasa }))
    .sort((a, b) =>
      new Decimal(a.costoUnitarioUSDPreciso).cmp(new Decimal(b.costoUnitarioUSDPreciso)),
    );

  if (ofertas.length === 0) {
    return {
      producto: {
        id: producto.id,
        sku: producto.sku,
        nombre: producto.nombre,
        categoria: producto.categoria,
        unidadMedida: producto.unidadMedida,
        esVentaPorPeso: Boolean(producto.esVentaPorPeso),
        precioVenta: precioVentaRealUSD(producto).toFixed(2),
        costoCompra: new Decimal(String(producto.costoCompra ?? '0')).toFixed(2),
        stockActual: String(producto.stockActual ?? '0'),
      },
      cantidadProveedores: 0,
      mejorPrecioUSD: null,
      peorPrecioUSD: null,
      ahorroUSD: '0.00',
      ahorroPct: '0.0',
      ofertas: [],
    };
  }

  const mejorDec = new Decimal(ofertas[0].costoUnitarioUSDPreciso);
  const peorDec = new Decimal(ofertas[ofertas.length - 1].costoUnitarioUSDPreciso);
  const ahorroDec = peorDec.sub(mejorDec);
  const ahorroPct = peorDec.gt(0) ? ahorroDec.div(peorDec).mul(100).toFixed(1) : '0.0';

  for (const oferta of ofertas) {
    const ofertaDec = new Decimal(oferta.costoUnitarioUSDPreciso);
    oferta.esMejorPrecio = ofertaDec.eq(mejorDec);
    oferta.diferenciaVsMejorUSD = ofertaDec.sub(mejorDec).toFixed(2);
  }

  return {
    producto: {
      id: producto.id,
      sku: producto.sku,
      nombre: producto.nombre,
      categoria: producto.categoria,
      unidadMedida: producto.unidadMedida,
      esVentaPorPeso: Boolean(producto.esVentaPorPeso),
      precioVenta: precioVentaRealUSD(producto).toFixed(2),
      costoCompra: new Decimal(String(producto.costoCompra ?? '0')).toFixed(2),
      stockActual: String(producto.stockActual ?? '0'),
    },
    cantidadProveedores: ofertas.length,
    mejorPrecioUSD: mejorDec.toFixed(2),
    peorPrecioUSD: peorDec.toFixed(2),
    ahorroUSD: ahorroDec.toFixed(2),
    ahorroPct,
    ofertas,
  };
}

module.exports = {
  MONEDAS_PROVEEDOR,
  normalizarCostoUnitarioUSD,
  enriquecerOfertaProveedor,
  construirComparacionProducto,
};
