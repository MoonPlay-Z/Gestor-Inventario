# WindyTech POS

Sistema de punto de venta y gestión de inventario para negocios en Venezuela.

<div align="center">

**Ventas · Inventario · Caja · Clientes · Reportes**

[🌐 windytech.store](https://windytech.store) · [📚 Arquitectura](docs/ARQUITECTURA-GESTORPOS.md) · [📖 Manual de usuario](docs/MANUAL_CLIENTE.pdf)

</div>

---

## Sobre el sistema

WindyTech POS reúne las operaciones diarias de un negocio en una sola
plataforma. Incluye punto de venta, facturación, control de inventario,
clientes y proveedores, cotizaciones, caja, reportes y cuentas por cobrar.

Está diseñado para operar con USD y bolívares (VES), con tasas de cambio por
empresa. También cuenta con usuarios y roles, auditoría y herramientas de
respaldo de datos.

## Tecnologías

| Componente | Tecnología |
|---|---|
| Frontend | React, TypeScript, TanStack Start, TanStack Router, Tailwind CSS y Vite |
| Backend | Node.js, Express y Prisma |
| Base de datos | PostgreSQL o SQLite |
| Cálculos monetarios | `decimal.js` |

## Requisitos

- Node.js y npm
- Una base de datos PostgreSQL o SQLite

El backend y el frontend tienen dependencias independientes; el repositorio no
usa npm workspaces.

## Desarrollo local

Clona el repositorio e instala las dependencias de cada parte:

```bash
git clone https://github.com/MoonPlay-Z/Gestor-Inventario.git
cd Gestor-Inventario
npm install
cd backend && npm install
cd ../frontend && npm install
cd ..
```

Configura `backend/.env` con la conexión a la base de datos y un secreto JWT.
Ejemplo para PostgreSQL:

```env
DATABASE_URL="postgresql://usuario:clave@localhost:5432/windytech"
JWT_SECRET="reemplaza-por-un-secreto-seguro"
PORT=3010
```

En producción, configura también `AUDIT_DATABASE_URL` para usar una base
PostgreSQL independiente para la bitácora de auditoría.

Para desarrollo con SQLite, usa una URL `file:` y activa el proveedor:

```env
DATABASE_URL="file:./prisma/dev.db"
DB_PROVIDER="sqlite"
JWT_SECRET="reemplaza-por-un-secreto-local"
PORT=3010
```

Inicializa SQLite desde `backend/`:

```bash
npm run db:sqlite:generate
npm run db:sqlite:push
npm run db:auditoria:sqlite:push
```

Inicia backend y frontend desde la raíz:

```bash
npm run dev
```

El frontend se ejecuta en `http://localhost:5173`. La configuración de ejemplo
usa el backend en `3010`; si eliges otro puerto, configura `PORT` en
`backend/.env` y `BACKEND_PORT` para que el proxy del frontend coincida.

## Despliegue en Netlify

Conecta el repositorio de GitHub y configura `main` como rama de producción.
[`netlify.toml`](netlify.toml) define el directorio base `frontend`, el comando
`npm run build`, el directorio publicado `dist/client` y Node.js `22.12.0`.
El plugin oficial de TanStack Start genera la función SSR; no añadas un fallback
SPA que redirija todas las rutas a `index.html`.

El proxy `/api/*` de `netlify.toml` apunta al backend de Render. Si cambia la URL
del backend, actualiza el destino de esa regla. Para usar `windytech.store`,
añádelo en **Site configuration → Domain management → Add a domain** y configura
los registros DNS que Netlify indique.

## Comandos

Desde la raíz del repositorio:

```bash
npm run dev       # Backend y frontend
npm run build     # Compilación de producción del frontend
```

Desde `frontend/`:

```bash
npm run dev
npm run build
npm run test
npm run lint
```

Desde `backend/`:

```bash
npm run dev
npm run start
npm run lint
npm run db:deploy
```

## Documentación

- [Convenciones y arquitectura del proyecto](AGENTS.md)
- [Arquitectura de WindyTech POS](docs/ARQUITECTURA-GESTORPOS.md)
- [Arquitectura de la aplicación móvil](docs/ARQUITECTURA-APP-MOVIL.md)
- [Manual de usuario](docs/MANUAL_CLIENTE.pdf)

## Seguridad

No guardes credenciales ni secretos en el repositorio. Usa variables de entorno
para `JWT_SECRET`, las URLs de bases de datos y cualquier integración externa.

---

<div align="center">

**WindyTech POS** · Gestión para tu negocio · [windytech.store](https://windytech.store)

</div>
