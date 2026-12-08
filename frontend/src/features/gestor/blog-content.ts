export type BlogArticle = {
  slug: string;
  title: string;
  subtitle: string;
  category: string;
  /** ISO date (YYYY-MM-DD) */
  date: string;
  featured?: boolean;
  /** Párrafos del cuerpo del artículo. */
  content: string[];
};

export const BLOG_ARTICLES: BlogArticle[] = [
  {
    slug: "que-es-gestor-pos",
    title: "Qué es GestorPOS y para qué sirve",
    subtitle: "Punto de venta, inventario y facturación en una sola plataforma para tu negocio.",
    category: "Producto",
    date: "2026-11-18",
    featured: true,
    content: [
      "GestorPOS es el sistema de punto de venta y gestión de inventario que reúne en un solo lugar el carrito de ventas, el control de existencias, la facturación y el control de caja de una empresa.",
      "A diferencia de las herramientas aisladas, en GestorPOS la venta, el descuento de stock y el registro del pago se procesan dentro de la misma transacción: no hay un carrito que diverja del inventario, y tampoco hay ventas sin su factura.",
      "El resto del equipo —cajeros, vendedores, inventarios y gerencia— opera sobre la misma información, con los mismos precios y la misma moneda, evitando los desfases que suelen aparecer cuando cada área trabaja con reportes distintos.",
      "Es una opción para PyMEs y emprendimientos en Venezuela que inician operaciones de venta directa, por catálogo o por peso, y que necesitan pasar de un control manual en hojas o en Excel a un flujo estructurado y auditable.",
    ],
  },
  {
    slug: "ventas-inventario-facturacion-pymes",
    title: "Ventas, inventario y facturación en una sola app",
    subtitle: "Cómo un carrito unificado reduce errores operativos en el día a día.",
    category: "Operaciones",
    date: "2026-10-28",
    featured: true,
    content: [
      "Cuando el punto de venta, el inventario y la facturación viven en herramientas distintas, los errores de negocio se acumulan: precios desactualizados, stock que no baja al vender o facturas que no cuadran con el cobro.",
      "En GestorPOS emitir una venta descuenta el stock atómicamente en la misma transacción que genera la factura y el pago, y deja registro del método de pago: efectivo, transferencia, pago móvil, tarjeta o financiamiento en cuotas.",
      "Las ventas con financiamiento o en cuotas generan automáticamente una cuenta por cobrar con su plan de abonos, para que el control de cobros no dependa de un archivo aparte.",
      "La facturación dual en dólares y bolívares, con la tasa de cambio resuelta por empresa, permite operar con precios en la moneda que convenga al cliente sin perder precisión contable.",
    ],
  },
  {
    slug: "ventas-peso",
    title: "Gestiona el comercio por peso sin perder precisión",
    subtitle: "Productos a granel: kilos, gramos y facturación exacta.",
    category: "Operaciones",
    date: "2026-10-05",
    content: [
      "Los productos que se venden por peso (granos, carnes, queso, repostería o insumos) requieren que el precio se calcule por unidad de medida: kilo, gramo o litro.",
      "GestorPOS soporta ventas por peso con conversión automática entre kilos y gramos, de modo que facturar 1500 gramos equivale a una unidad de kilo y a la mitad de una venta exacta.",
      "El precio real se toma del precio por kilo para los productos con venta por peso, y el cálculo del subtotal, el impuesto y el total respeta la unidad enviada.",
      "Combinado con el control de stock en gramos, permite saber cuánto queda de cada producto a nivel de precisión, no solo a nivel de unidades.",
    ],
  },
  {
    slug: "cierre-caja-conciliacion",
    title: "Cierre de caja y conciliación de pagos",
    subtitle: "Arqueos, métodos de pago y conciliación diaria con la tasa correcta.",
    category: "Caja",
    date: "2026-09-22",
    content: [
      "El cierre de caja agrupa los ingresos del turno por método de pago y moneda, y separa el desglose en bolívares y dólares normalizados con la tasa de cambio de la empresa.",
      "La conciliación compara lo facturado en el turno contra los pagos registrados y los ingresos de caja, para detectar faltantes o sobrantes antes de que el descontrol crezca.",
      "Los pagos se normalizan a dólares usando la tasa efectiva: la tasa de la factura solo se aplica cuando la venta fue emitida en bolívares; las facturas en dólares usan la tasa vigente del sistema.",
      "El arqueo por moneda y el registro de variaciones quedan auditables para la gerencia.",
    ],
  },
  {
    slug: "facturacion-pymes-venezuela",
    title: "Facturación para PyMEs venezolanas",
    subtitle: "Ventas en USD y Bs., financiamiento en cuotas y cumplimiento fiscal.",
    category: "Facturación",
    date: "2026-09-08",
    content: [
      "Cada venta emitida en GestorPOS genera una factura con desglose por ítem: subtotal, impuesto y total, soporta operaciones en dólares o en bolívares y adjunta el tipo de cambio aplicado.",
      "Las ventas a crédito o financiadas en cuotas abren automáticamente una cuenta por cobrar con su plan de abonos, y los abonos normalizan la moneda del pago contra el saldo pendiente.",
      "El motor de conversión evita los errores clásicos de doble moneda: el abono en bolívares se divide por la tasa efectiva de la empresa antes de aplicarse al saldo en dólares.",
      "Con el historial de cobranzas —llamadas, correos, WhatsApp, visitas— la gestión de cartera queda trazable por cuenta.",
    ],
  },
  {
    slug: "app-movil-cajeros",
    title: "GestorPOS en el móvil: el cajero en el campo",
    subtitle: "Catálogo, escaneo y cobros desde el celular del vendedor.",
    category: "Tecnología",
    date: "2026-08-15",
    content: [
      "La aplicación móvil de GestorPOS lleva el catálogo, la búsqueda por código de barras y la captura de ventas al vendedor en el campo, con cámara para el escaneo y soporte para monedas duales.",
      "El modo offline del POS permite registrar ventas sin conexión y sincronizarlas cuando la red regresa, manteniendo el control de caja e inventario consistente.",
      "Las descargas de reportes en CSV/PDF y los respaldos en el dispositivo permiten operar sin depender de la oficina.",
      "Es la opción para inventarios con varios puntos de venta o para el vendedor itinerante que atiende clientes fuera del local.",
    ],
  },
];

/**
 * SEO on-page por artículo. Generado siguiendo title-generator (45–55 c) y
 * description-generator (150–160 c) del sistema de auditoría seoskills.
 * Sin separadores, sin duplicados y con la consulta principal al inicio.
 */
export const BLOG_SEO: Readonly<Record<string, { title: string; description: string }>> = {
  "que-es-gestor-pos": {
    title: "Qué es GestorPOS y para qué sirve",
    description:
      "GestorPOS reúne ventas, inventario, facturación y caja en un solo flujo para tu negocio en Venezuela. Conoce cómo funciona y qué tipo de operación cubre.",
  },
  "ventas-inventario-facturacion-pymes": {
    title: "Ventas, inventario y facturación",
    description:
      "Ventas, inventario y facturación en una sola app: cada venta descuenta el stock y genera la factura y el pago en la misma transacción. Lee cómo evitar errores.",
  },
  "ventas-peso": {
    title: "Ventas por peso sin perder precisión",
    description:
      "Ventas por peso sin perder precisión: GestorPOS convierte la cantidad y factura el precio real por kilo. Conoce el flujo para productos a granel.",
  },
  "cierre-caja-conciliacion": {
    title: "Cierre de caja y conciliación diaria",
    description:
      "Cierre de caja y conciliación diaria: revisa ingresos por método de pago y moneda, arqueos por turno y movimientos auditados. Cómo cuadrar cada día.",
  },
  "facturacion-pymes-venezuela": {
    title: "Facturación para PyMEs en Venezuela",
    description:
      "Facturación para PyMEs en Venezuela: emite facturas con la tasa por empresa, pagos mixtos y cuentas por cobrar. Qué necesita tu negocio para facturar.",
  },
  "app-movil-cajeros": {
    title: "App móvil para cajeros itinerantes",
    description:
      "App móvil para cajeros itinerantes: consulta el catálogo, escanea códigos y cobra desde el teléfono, con sincronización al volver. Cómo funciona.",
  },
};

export const BLOG_SEO_DEFAULT = {
  title: "Artículos de WindyTech POS sobre ventas e inventario",
  description:
    "Noticias y guías de WindyTech POS sobre ventas, inventario, facturación y caja para PyMEs en Venezuela. Lee nuestros artículos y aplica cada flujo a tu negocio.",
};

export function getBlogArticle(slug: string): BlogArticle | undefined {
  return BLOG_ARTICLES.find((a) => a.slug === slug);
}
