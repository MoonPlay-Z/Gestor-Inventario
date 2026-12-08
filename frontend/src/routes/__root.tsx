import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  redirect,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, useSyncExternalStore, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { AuthProvider } from "../lib/auth";
import { getSession, isSessionExpired } from "../lib/auth-store";
import { readSessionCookie } from "../lib/session-cookie";
import { getRequiredRoles, isPublicPath } from "../lib/auth-guard";
import { AppFrame } from "../features/gestor/ui";
import { getSnapshotDinero, subscribeDinero } from "../features/gestor/money";
import { hidratarConsultas, suscribirCacheConsultas } from "../lib/local/cacheConsultas";
import { empresaActivaId } from "../lib/local/db";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "WindyTech POS — Gestión de tu negocio" },
      { name: "description", content: "Ventas, inventario y gestión para empresas de Venezuela." },
      { name: "author", content: "WindyTech POS" },
      { property: "og:title", content: "WindyTech POS" },
      { property: "og:description", content: "Tu negocio, organizado en un solo lugar." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600;700&family=Red+Hat+Mono:wght@400;500&family=Red+Hat+Text:wght@500;600;700&display=swap",
      },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=block",
      },
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", type: "image/png", href: "/branding/favicon.png" },
    ],
    scripts: [
      {
        // `content` no se renderiza: TanStack Start usa `children` para el body del script.
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "Organization",
              "@id": "https://windytech.store/#org",
              name: "WindyTech POS",
              url: "https://windytech.store",
              logo: { "@type": "ImageObject", url: "https://windytech.store/branding/favicon.png" },
              description: "Ventas, inventario y gestión para empresas de Venezuela.",
            },
            {
              "@type": "SoftwareApplication",
              name: "WindyTech POS",
              applicationCategory: "BusinessApplication",
              operatingSystem: "Web",
              description: "Ventas, inventario y gestión para empresas de Venezuela.",
              url: "https://windytech.store",
            },
          ],
        }),
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  beforeLoad: async ({ location }) => {
    const pathname = location.pathname;

    // Rutas públicas (auth, info, blog, descargas): sin sesión.
    if (isPublicPath(pathname)) {
      return;
    }

    let session = getSession();

    // En SSR el store es neutral (no hay localStorage). La cookie de sesión
    // permite que una URL protegida abierta directamente no redirija al login.
    if (!session.token) {
      session = (await readSessionCookie()) ?? session;
    }

    const hasSession = Boolean(session.token && session.user);

    // Guard de sesión: sin token → login. /suscripcion-expirada lo exige un
    // usuario autenticado aunque su suscripción esté vencida.
    if (!hasSession) {
      throw redirect({ to: '/login' });
    }

    const expired = isSessionExpired(session.user);
    if (expired && session.user?.rol !== 'SUPER_ADMIN' && pathname !== '/suscripcion-expirada') {
      throw redirect({ to: '/suscripcion-expirada' });
    }

    const requiredRoles = getRequiredRoles(pathname);
    if (requiredRoles && requiredRoles.length > 0) {
      const allowed = requiredRoles.includes(session.user!.rol);
      if (!allowed) {
        throw redirect({ to: session.user!.rol === 'SUPER_ADMIN' ? '/admin' : '/dashboard' });
      }
    }
  },
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  // El formateo de dinero vive en un módulo observable: cualquier cambio de
  // moneda/tasa re-renderiza el árbol y `usd()` recalcula. Antes el cambio se
  // escribía desde un useEffect y el primer render mostraba la moneda vieja.
  useSyncExternalStore(subscribeDinero, getSnapshotDinero, getSnapshotDinero);

  // Hidratación local (stale-while-revalidate): la app abre con la última
  // respuesta buena aunque la red esté lenta o el token haya expirado.
  useEffect(() => {
    let cancelado = false;
    let desuscribir: (() => void) | null = null;
    const empresaId = empresaActivaId();
    void hidratarConsultas(queryClient, empresaId).then(() => {
      if (!cancelado) desuscribir = suscribirCacheConsultas(queryClient, empresaId);
    });
    return () => {
      cancelado = true;
      desuscribir?.();
    };
  }, [queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      {/* AuthProvider envuelve la app para que el guard y las vistas compartan
          el estado de sesión (token/user/empresa) desde el store. */}
      <AuthProvider>
        {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
        <AppFrame>
          <Outlet />
        </AppFrame>
      </AuthProvider>
    </QueryClientProvider>
  );
}
