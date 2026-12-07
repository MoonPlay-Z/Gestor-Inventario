require('dotenv').config();
const express = require('express');
const cors    = require('cors');
const path    = require('path');
const prisma  = require('./db/prisma');
const { tsFrag, periodTrunc } = require('./utils/sql');
const { resolverEmpresaRefId } = require('./utils/empresaContext');
const { tasaParaEmpresa, convertirMoneda, monedaBasePorEmpresa, monedaExhibicionPorEmpresa } = require('./utils/tasaAPI');
const { ESTADOS_PAGO } = require('./config/pagos');

const clientesRouter   = require('./routes/clientes');
const proveedoresRouter = require('./routes/proveedores');
const productosRouter  = require('./routes/productos');
const facturasRouter   = require('./routes/facturas');
const facturasPruebasRouter = require('./routes/facturasPruebas');
const pagosRouter      = require('./routes/pagos');
const configRouter     = require('./routes/config');
const backupRouter     = require('./routes/backup');
const cajaRouter       = require('./routes/caja');
const cotizacionesRouter = require('./routes/cotizaciones');
const usuariosRouter   = require('./routes/usuarios');
const authRouter       = require('./routes/auth');
const activacionesRouter = require('./routes/activaciones');
const b2bRouter        = require('./routes/b2b');
const fiscalRouter     = require('./routes/fiscal');
const reportesRouter   = require('./routes/reportes');
const cxcRouter        = require('./routes/cxc');
const bitacoraRouter   = require('./routes/bitacora');
const tasaRouter        = require('./routes/tasa');
const { authMiddleware, requireRole } = require('./middleware/auth');
const { subscriptionGuard } = require('./middleware/subscriptionGuard');
const { auditoriaHttp } = require('./middleware/bitacoraHttp');
const { errorHandler } = require('./middleware/errorHandler');
const { iniciarActualizacionDiaria } = require('./services/tasaDolar');
const { iniciarPurgaArchivados } = require('./services/archivado');

const app    = express();
const PORT   = process.env.PORT || 3001;

// ─── Security headers ─────────────────────────────────────────────────────────
// Set basic security headers without requiring helmet dependency
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=(self)');
  next();
});

// ─── Middleware ───────────────────────────────────────────────────────────────
// trust proxy must be explicitly set behind the reverse proxy (e.g., 1 for single proxy)
// Previously was set to 1 unconditionally which allowed IP spoofing if behind multiple proxies
if (process.env.NODE_ENV === 'production') {
  const trustProxy = process.env.TRUST_PROXY;
  if (trustProxy === 'true') {
    app.set('trust proxy', 1);
  } else if (trustProxy) {
    app.set('trust proxy', parseInt(trustProxy, 10));
  }
}

const configuredOrigins = process.env.ALLOWED_ORIGINS
  ?.split(',')
  .map((origin) => origin.trim())
  .filter(Boolean) || [];

const allowedOrigins = new Set([
  'https://gestor-inventario-pos.netlify.app',
  'https://windytech.store',
  'https://www.windytech.store',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  `http://localhost:${PORT}`,
  `http://127.0.0.1:${PORT}`,
  // Orígenes de apps nativas Capacitor (Android/iOS)
  'https://localhost',
  'capacitor://localhost',
  ...configuredOrigins,
]);

function isAllowedOrigin(origin) {
  if (!origin || allowedOrigins.has(origin) || allowedOrigins.has('*')) return true;
  
  // En entorno de desarrollo (o red local), permitir cualquier origen de la red o IP privada
  if (process.env.NODE_ENV !== 'production') return true;

  try {
    const parsed = new URL(origin);
    const host = parsed.hostname;
    // Permitir dominios de Netlify o IPs de red local (192.168.x.x, 10.x.x.x, 172.16-31.x.x)
    if (
      host.endsWith('.netlify.app') ||
      host === 'localhost' ||
      host === '127.0.0.1' ||
      /^192\.168\.\d+\.\d+$/.test(host) ||
      /^10\.\d+\.\d+\.\d+$/.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\.\d+\.\d+$/.test(host)
    ) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

app.use(cors({
  origin: (origin, callback) => {
    if (isAllowedOrigin(origin)) {
      callback(null, true);
    } else {
      console.warn(`[CORS Blocked] Origén no permitido: ${origin}`);
      callback(new Error('CORS: origen no permitido'));
    }
  },
  credentials: true
}));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// ─── Request logger (dev) ────────────────────────────────────────────────────
app.use((req, _res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
});

// ─── Rutas Públicas ────────────────────────────────────────────────────────────
const rolesRouter      = require('./routes/roles');

// ─── Rutas Públicas ────────────────────────────────────────────────────────────
app.get('/api/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  } catch (err) {
    res.status(503).json({ status: 'error', error: 'Base de datos no disponible' });
  }
});

// GET /api/public/noticias — Noticias y anuncios de la Landing Page (Público)
app.get('/api/public/noticias', async (_req, res) => {
  try {
    const noticias = await prisma.noticia.findMany({
      where: { publicado: true },
      orderBy: { createdAt: 'desc' }
    });
    res.json(noticias || []);
  } catch (err) {
    console.warn('[WARN] No se pudieron cargar las noticias:', err.message);
    res.json([]);
  }
});

// POST /api/public/promociones/validar — Validar un código promocional (Público/Registro)
app.post('/api/public/promociones/validar', async (req, res, next) => {
  try {
    const { codigo } = req.body;
    if (!codigo) return res.status(400).json({ error: 'Código requerido' });

    const promo = await prisma.promocion.findUnique({
      where: { codigo: codigo.trim().toUpperCase() }
    });

    if (!promo || !promo.activo) {
      return res.status(404).json({ error: 'Código promocional inválido o inactivo' });
    }
    if (promo.fechaFin && new Date() > new Date(promo.fechaFin)) {
      return res.status(400).json({ error: 'Código promocional expirado' });
    }
    if (promo.usosActuales >= promo.usosMaximos) {
      return res.status(400).json({ error: 'Límite de usos del código alcanzado' });
    }

    // Incremento atómico de usosActuales para evitar race condition:
    // impide que el mismo código sea aplicado más veces del permitido.
    await prisma.promocion.update({
      where: { id: promo.id },
      data: { usosActuales: { increment: 1 } },
    });

    res.json({
      valido: true,
      codigo: promo.codigo,
      titulo: promo.titulo,
      descuentoPorc: promo.descuentoPorc,
      diasExtraTrial: promo.diasExtraTrial,
      planDestino: promo.planDestino
    });
  } catch (err) {
    next(err);
  }
});

app.use('/api/auth', authRouter);
app.use('/api/v1/b2b', b2bRouter);  // Protegida por API Key (no JWT)

// ─── Rutas Protegidas (JWT + Suscripción) ─────────────────────────────────────
app.use('/api', authMiddleware);      // Verifica JWT
app.use('/api', subscriptionGuard);  // Verifica suscripción activa/trial
app.use('/api', auditoriaHttp);      // Registra mutaciones y descargas no auditadas explícitamente

app.use('/api/clientes',     clientesRouter);
app.use('/api/proveedores',  proveedoresRouter);
app.use('/api/productos',    productosRouter);
app.use('/api/facturas',     facturasRouter);
app.use('/api/facturas-pruebas', facturasPruebasRouter);
app.use('/api/pagos',        pagosRouter);
app.use('/api/config',       configRouter);
app.use('/api/tasa',         tasaRouter);
app.use('/api/backup',       backupRouter);
app.use('/api/caja',         cajaRouter);
app.use('/api/cotizaciones', cotizacionesRouter);
app.use('/api/usuarios',     usuariosRouter);
app.use('/api/activaciones', activacionesRouter);
app.use('/api/roles',        rolesRouter);
app.use('/api/fiscal',       fiscalRouter);
app.use('/api/reportes',     reportesRouter);
app.use('/api/cxc',          cxcRouter);
app.use('/api/bitacora',     bitacoraRouter);

// ─── Dashboard stats ──────────────────────────────────────────────────────────

/**
 * Períodos del histórico de ingresos.
 * `unidad` es el vocabulario de DATE_TRUNC; `puntos`, cuántos tramos muestra
 * el gráfico; `formato`, cómo se etiqueta cada tramo en el eje X.
 *
 * El parámetro `?periodo=` es opcional: si falta o no es válido se usa 'mes',
 * que reproduce exactamente la serie histórica de siempre (últimos 6 meses).
 */
const PERIODOS_DASHBOARD = {
  dia:    { unidad: 'day',   puntos: 14, formato: { day: '2-digit', month: 'short' } },
  semana: { unidad: 'week',  puntos: 8,  formato: { day: '2-digit', month: 'short' } },
  mes:    { unidad: 'month', puntos: 6,  formato: { month: 'short', year: 'numeric' } },
  anio:   { unidad: 'year',  puntos: 5,  formato: { year: 'numeric' } },
};

/** Fecha de inicio de la serie para el período pedido. */
const inicioSerieDashboard = (periodo, hoy) => {
  const { puntos } = PERIODOS_DASHBOARD[periodo];
  const dia = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());

  if (periodo === 'dia') {
    dia.setDate(dia.getDate() - (puntos - 1));
    return dia;
  }

  if (periodo === 'semana') {
    // Lunes de esta semana (getDay(): 0 = domingo).
    dia.setDate(dia.getDate() - ((dia.getDay() + 6) % 7));
    dia.setDate(dia.getDate() - 7 * (puntos - 1));
    return dia;
  }

  if (periodo === 'anio') {
    return new Date(hoy.getFullYear() - (puntos - 1), 0, 1);
  }

  return new Date(hoy.getFullYear(), hoy.getMonth() - (puntos - 1), 1);
};

/** Etiqueta del eje X a partir de la fecha que devuelve la agrupación SQL. */
const etiquetaPeriodoDashboard = (valor, formato) => {
  const texto = String(valor);
  const fecha = valor instanceof Date
    ? valor
    // SQLite devuelve texto 'YYYY-MM-DD' (o 'YYYY-MM' en versiones antiguas).
    : new Date(/^\d{4}-\d{2}$/.test(texto) ? `${texto}-01T00:00:00` : `${texto}T00:00:00`);
  return fecha.toLocaleString('es-VE', formato);
};

app.get('/api/dashboard', requireRole('EMPRESA', 'CAJA', 'INVENTARIO', 'VISOR'), async (req, res, next) => {
  try {
    const hoy   = new Date();
    const inicioMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
    const periodo = Object.prototype.hasOwnProperty.call(PERIODOS_DASHBOARD, req.query.periodo)
      ? req.query.periodo
      : 'mes';
    const configPeriodo = PERIODOS_DASHBOARD[periodo];
    const inicioSerie = inicioSerieDashboard(periodo, hoy);
    const empresaId = req.user?.empresaId || req.user?.id;
    const facturaTenantFilter = {
      OR: [
        { usuarioId: empresaId },
        { usuario: { empresaId } }
      ]
    };

    // Tasa vigente de la empresa: se usa para normalizar a USD los pagos hechos
    // en Bs cuando la factura fue emitida en USD (tasaCambio=1, no es una tasa
    // real). Sin esto, 1000 Bs se contarían como 1000 USD.
    const tasaSistema = await tasaParaEmpresa(await resolverEmpresaRefId(req));

    // Multimoneda: el dashboard entrega los montos en la moneda de exhibición
    // de la empresa (el backend es la fuente de verdad del switch).
    const empresaRefIdDashboard = await resolverEmpresaRefId(req);
    const monedaBaseDashboard = await monedaBasePorEmpresa(empresaRefIdDashboard);
    const exhibicionDashboard = await monedaExhibicionPorEmpresa(empresaRefIdDashboard);
    const convertirDashboard = (monto) => convertirMoneda(monto, monedaBaseDashboard, exhibicionDashboard, empresaRefIdDashboard);

    // Ejecutar todas las consultas independientes en paralelo
    const [
      pagosDelMes,
      facturasVencidas,
      productosStockBajo,
      facturasRecientes,
      totalesPorEstadoRaw,
      ingresosHistoricoRaw,
    ] = await Promise.all([
      // 1. Ingresos del mes - agregación en BD
      prisma.$queryRaw`
        SELECT
          SUM(CASE
            WHEN p."monedaPago" = 'VES' THEN
              CASE WHEN f."moneda" = 'VES' AND f."tasaCambio" > 0
                THEN p."monto" / f."tasaCambio"
                ELSE p."monto" / ${tasaSistema}
              END
            ELSE p."monto"
          END) AS total_usd
        FROM pagos p
        INNER JOIN facturas f ON f."id" = p."facturaId"
        WHERE p."fechaPago" >= ${tsFrag(inicioMes)}
          AND p."estado" = ${ESTADOS_PAGO.ACTIVO}
          AND (f."usuarioId" = ${empresaId} OR f."usuarioId" IN (
            SELECT id FROM usuarios WHERE "empresaId" = ${empresaId}
          ))
      `,

      // 2. Facturas vencidas
      prisma.factura.count({
        where: {
          estado: { in: ['PENDING', 'PARTIALLY_PAID'] },
          fechaVencimiento: { lt: hoy.toISOString() },
          ...facturaTenantFilter,
        },
      }),

      // 3. Productos con stock bajo (stockActual <= stockMinimo)
      prisma.$queryRaw`
        SELECT COUNT(*) AS count
        FROM productos
        WHERE "empresaId" = ${empresaId}
          AND "activo" = true
          AND "stockActual" <= "stockMinimo"
      `,

      // 4. Facturas recientes
      prisma.factura.findMany({
        where: facturaTenantFilter,
        take: 5,
        orderBy: { fechaEmision: 'desc' },
        include: { cliente: true, _count: { select: { items: true } } },
      }),

      // 5. Totales por estado - agregación en BD
      prisma.$queryRaw`
        SELECT
          f."estado",
          COUNT(*) AS count,
          SUM(CASE
            WHEN f."moneda" = 'VES' AND f."tasaCambio" > 0
            THEN f."total" / f."tasaCambio"
            ELSE f."total"
          END) AS total_usd
        FROM facturas f
        WHERE (f."usuarioId" = ${empresaId} OR f."usuarioId" IN (
          SELECT id FROM usuarios WHERE "empresaId" = ${empresaId}
        ))
        GROUP BY f."estado"
      `,

      // 6. Ingresos últimos 6 meses - agregación en BD
      prisma.$queryRaw`
        SELECT
          ${periodTrunc('p."fechaPago"', configPeriodo.unidad)} AS mes,
          SUM(CASE
            WHEN p."monedaPago" = 'VES' THEN
              CASE WHEN f."moneda" = 'VES' AND f."tasaCambio" > 0
                THEN p."monto" / f."tasaCambio"
                ELSE p."monto" / ${tasaSistema}
              END
            ELSE p."monto"
          END) AS total_usd
        FROM pagos p
        INNER JOIN facturas f ON f."id" = p."facturaId"
        WHERE p."fechaPago" >= ${tsFrag(inicioSerie)}
          AND p."estado" = ${ESTADOS_PAGO.ACTIVO}
          AND (f."usuarioId" = ${empresaId} OR f."usuarioId" IN (
            SELECT id FROM usuarios WHERE "empresaId" = ${empresaId}
          ))
        GROUP BY ${periodTrunc('p."fechaPago"', configPeriodo.unidad)}
        ORDER BY mes ASC
      `,
    ]);

    // Procesar resultados
    const ingresosDelMesBase = new (require('decimal.js').Decimal)(pagosDelMes[0]?.total_usd || 0);
    const ingresosDelMes = await convertirDashboard(ingresosDelMesBase);

    const productosStockBajoCount = Number(productosStockBajo[0]?.count || 0);

    const totalesPorEstado = (await Promise.all(totalesPorEstadoRaw.map(async (row) => ({
      estado: row.estado,
      _sum: { total: (await convertirDashboard(row.total_usd || 0)).toFixed(2) },
      _count: { id: Number(row.count) },
    }))));

    // La agrupación devuelve una fecha (Date en PostgreSQL, texto ISO en
    // SQLite) y aquí se etiqueta según el período elegido.
    const ingresosHistorico = (await Promise.all(ingresosHistoricoRaw.map(async (row) => ({
      mes: etiquetaPeriodoDashboard(row.mes, configPeriodo.formato),
      total: (await convertirDashboard(row.total_usd || 0)).toFixed(2),
    }))));

    res.json({
      ingresosDelMes: ingresosDelMes.toFixed(2),
      facturasVencidas,
      productosStockBajo: productosStockBajoCount,
      facturasRecientes,
      totalesPorEstado,
      ingresosHistorico,
    });
  } catch (err) {
    next(err);
  }
});


// ─── Error handler ────────────────────────────────────────────────────────────
app.use(errorHandler);

// ─── Serve Frontend (Electron / Production mode) ─────────────────────────────
const frontendDist = path.join(__dirname, '..', '..', 'frontend', 'dist');
if (require('fs').existsSync(frontendDist)) {
  app.use(express.static(frontendDist));
  // SPA catch-all: serve index.html for any non-API route
  app.get(/^(?!\/api).*/, (_req, res) => {
    res.sendFile(path.join(frontendDist, 'index.html'));
  });
  console.log(`   Static frontend: ${frontendDist}`);
}

// ─── Start ────────────────────────────────────────────────────────────────────
app.listen(PORT, '0.0.0.0', async () => {
  console.log(`\n🚀 Servidor corriendo en http://localhost:${PORT} (0.0.0.0)`);
  console.log(`   API base: http://localhost:${PORT}/api\n`);

  // Verificación de conectividad a la base de datos con diagnóstico
  try {
    await prisma.$queryRaw`SELECT 1`;
    const provider = (process.env.DATABASE_URL || '').startsWith('file:') || process.env.DB_PROVIDER === 'sqlite'
      ? 'SQLite'
      : 'PostgreSQL';
    console.log(`✅ Base de datos conectada correctamente [${provider}]`);
  } catch (err) {
    console.error(`⚠️  ALERTA BD: No se pudo conectar a la base de datos: ${err.message}`);
    console.error(`   Para desarrollo local con SQLite, puedes usar DB_PROVIDER=sqlite en backend/.env`);
  }

  // Mantiene al día `Empresa.tasaDolar` (modo AUTOMATICO) sin depender de que
  // alguien use la app. Ver services/tasaDolar.js.
  iniciarActualizacionDiaria();
  // Borra físicamente las empresas/usuarios cuya ventana de archivado venció.
  // Ver services/archivado.js.
  iniciarPurgaArchivados();
});

module.exports = { app, prisma };
