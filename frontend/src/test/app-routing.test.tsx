import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });

  it.each([
    "/inicio",
    "/pos",
    "/ventas",
    "/inventario",
    "/clientes",
    "/cxc",
    "/cxc/demo-001",
    "/caja",
    "/cotizaciones",
    "/reportes",
    "/ganancias",
    "/tasa",
    "/config",
    "/usuarios",
    "/fiscal",
    "/respaldos",
    "/bitacora",
    "/admin",
    "/activaciones",
    "/pagos-anulados",
    "/pagos-saas",
    "/login",
    "/registro",
    "/descargar",
    "/visor",
  ])("matches the GestorPOS screen %s", (path) => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    const matches = router.matchRoutes(path);
    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
    expect(matches.at(-1)?.pathname).toBe(path);
  });
});
