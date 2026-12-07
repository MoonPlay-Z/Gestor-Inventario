import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AppFrame, POS } from "@/features/gestor/ui";
import { API, ApiError } from "@/lib/api";
import { AuthProvider } from "@/lib/auth";
import { clearSession, setSession } from "@/lib/auth-store";

function renderPos() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const rootRoute = createRootRoute({
    component: () => (
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <AppFrame>
            <Outlet />
          </AppFrame>
        </AuthProvider>
      </QueryClientProvider>
    ),
  });
  const posRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/pos",
    component: () => <POS />,
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([posRoute]),
    history: createMemoryHistory({ initialEntries: ["/pos"] }),
  });
  return render(<RouterProvider router={router} />);
}

const producto = {
  id: "prod-1",
  nombre: "Harina P.A.N.",
  sku: "HAR-001",
  precioVenta: "1.50",
  precioUsd: "1.50",
  costoCompra: "1.00",
  stockActual: "20",
  stockMinimo: "5",
  tasaImpuesto: 0,
  esVentaPorPeso: false,
};

describe("POS: una venta, un cobro (sin doble factura ni sobreventa)", () => {
  beforeEach(() => {
    localStorage.clear();
    clearSession();
    const exp = Math.floor(Date.now() / 1000) + 3600;
    setSession({
      token: `header.${btoa(JSON.stringify({ exp }))}.sig`,
      refreshToken: null,
      user: {
        id: "u1",
        username: "caja1",
        nombre: "Caja Principal",
        rol: "EMPRESA",
        empresaId: null,
        subscriptionStatus: "active",
      },
      empresa: { id: "e1", nombre: "Empresa", rif: "J-1", monedaExhibicion: "USD" },
    });

    vi.restoreAllMocks();
    vi.spyOn(API, "getCxcResumen").mockResolvedValue({
      cantidadPendientes: 0,
      totalPendienteUSD: "0.00",
    } as never);
    vi.spyOn(API, "getCajaStatus").mockResolvedValue({ status: "OPEN" } as never);
    vi.spyOn(API, "getCategorias").mockResolvedValue(["Alimentos"]);
    vi.spyOn(API, "getClientes").mockResolvedValue({
      data: [{ id: "cli-1", razonSocial: "María González", rifCedula: "V-1" }],
      total: 1,
      page: 1,
      limit: 100,
    } as never);
    vi.spyOn(API, "getTasa").mockResolvedValue({ tasa: 100, modo: "AUTO" } as never);
    vi.spyOn(API, "getProductos").mockResolvedValue({
      data: [producto],
      total: 1,
      page: 1,
      limit: 100,
    } as never);
    vi.spyOn(API, "consultarIntentoVenta").mockRejectedValue(
      new ApiError("El intento todavía no fue emitido", 404, {}, "INTENTO_NO_EMITIDO"),
    );
  });

  async function agregarProducto() {
    fireEvent.click(await screen.findByRole("button", { name: "Agregar Harina P.A.N." }));
  }

  it("un doble clic en Cobrar genera UN solo POST", async () => {
    const emitir = vi
      .spyOn(API, "emitirFactura")
      .mockResolvedValue({ id: "fac-1", numeroFactura: 104 } as never);

    renderPos();
    await agregarProducto();
    const boton = screen.getByRole("button", { name: /Cobrar/ });
    fireEvent.click(boton);
    fireEvent.click(boton); // segundo clic inmediato: el mutex lo descarta

    await waitFor(() => expect(emitir).toHaveBeenCalledTimes(1));
    expect(await screen.findByText(/Factura #104 emitida/)).toBeInTheDocument();
  });

  it("ante un timeout CONSULTA y reenvía con la MISMA requestId (nunca una clave nueva)", async () => {
    const emitir = vi
      .spyOn(API, "emitirFactura")
      .mockRejectedValueOnce(new ApiError("El servidor tardó demasiado", 0, {}, "TIMEOUT"))
      .mockResolvedValue({ id: "fac-2", numeroFactura: 105 } as never);
    const consultar = vi.spyOn(API, "consultarIntentoVenta");

    renderPos();
    await agregarProducto();
    fireEvent.click(screen.getByRole("button", { name: /Cobrar/ }));

    await waitFor(() => expect(consultar).toHaveBeenCalled());
    expect(emitir).toHaveBeenCalledTimes(1);
    const primeraClave = String(emitir.mock.calls[0]![0]["requestId"]);
    expect(consultar).toHaveBeenCalledWith(primeraClave);

    fireEvent.click(await screen.findByRole("button", { name: "Reenviar con la misma clave" }));
    await waitFor(() => expect(emitir).toHaveBeenCalledTimes(2));
    expect(String(emitir.mock.calls[1]![0]["requestId"])).toBe(primeraClave);
  });

  it("ante 409 STOCK_INSUFICIENTE NO reintenta y refresca el inventario", async () => {
    const emitir = vi
      .spyOn(API, "emitirFactura")
      .mockRejectedValue(
        new ApiError(
          'Stock insuficiente para "Harina P.A.N.": otra venta consumió el stock',
          409,
          {},
          "STOCK_INSUFICIENTE",
        ),
      );
    const productos = vi.spyOn(API, "getProductos");

    renderPos();
    await agregarProducto();
    fireEvent.click(screen.getByRole("button", { name: /Cobrar/ }));

    expect(await screen.findByText(/Stock insuficiente/)).toBeInTheDocument();
    expect(emitir).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(productos.mock.calls.length).toBeGreaterThan(1));
  });
});
