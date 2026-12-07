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

import { VisorPrecios } from "@/features/gestor/visor";
import { AppFrame } from "@/features/gestor/ui";
import { API, type Producto } from "@/lib/api";
import { AuthProvider } from "@/lib/auth";
import { clearSession, setSession } from "@/lib/auth-store";

const productoNormal: Producto = {
  id: "p1",
  sku: "QA-001",
  nombre: "Aceite vegetal",
  descripcion: "Botella 1 L",
  categoria: "Alimentos",
  precioVenta: "8.00",
  precioUsd: "8.00",
  precioVes: "7456.00",
  costoCompra: "4.00",
  stockActual: 12,
  activo: true,
};

const productoPorPeso: Producto = {
  id: "p2",
  sku: "QA-002",
  nombre: "Jamón al kilo",
  categoria: "Charcutería",
  precioVenta: "12.00",
  precioUsd: "12.00",
  precioVes: "11184.00",
  esVentaPorPeso: true,
  precioPorKilo: "15.00",
  precioPorKiloUsd: "15.00",
  precioPorKiloVes: "13980.00",
  costoCompra: "9.00",
  stockActual: 4,
  activo: true,
};

function renderVisor() {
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
  const visorRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/visor",
    component: () => <VisorPrecios />,
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([visorRoute]),
    history: createMemoryHistory({ initialEntries: ["/visor"] }),
  });
  return render(<RouterProvider router={router} />);
}

describe("Visor de precios (rol VISOR)", () => {
  beforeEach(() => {
    clearSession();
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const payload = btoa(JSON.stringify({ exp }));
    setSession({
      token: `header.${payload}.sig`,
      refreshToken: null,
      user: {
        id: "u-vis",
        username: "visor",
        nombre: "Visor",
        rol: "VISOR",
        empresaId: "e1",
        subscriptionStatus: "active",
      },
      empresa: { id: "e1", nombre: "WindyTech", rif: "J-123", monedaExhibicion: "USD" },
    });
    vi.restoreAllMocks();
    vi.spyOn(API, "getCxcResumen").mockResolvedValue({
      cantidadPendientes: 0,
      totalPendienteUSD: "0.00",
      totalPendiente: "0.00",
      totalVencidoUSD: "0.00",
      totalVencido: "0.00",
      cantidadVencidas: 0,
      porEstado: [],
      agingUSD: {},
      aging: {},
    });
    vi.spyOn(API, "getTasa").mockResolvedValue({
      tasa: 932,
      modo: "AUTO",
      fuente: "bcv",
      actualizadaEn: null,
      empresaId: "e1",
      monedaBase: "USD",
      monedaExhibicion: "USD",
    });
    vi.spyOn(API, "getCategorias").mockResolvedValue(["Alimentos", "Charcutería"]);
    vi.spyOn(API, "getProductos").mockResolvedValue({
      data: [productoNormal, productoPorPeso],
      total: 2,
      page: 1,
      limit: 100,
      totalPages: 1,
    });
  });

  it("muestra el catálogo con precios USD/Bs. y precio por kilo", async () => {
    renderVisor();
    await waitFor(() =>
      expect(screen.getByLabelText("Código de barras / SKU / nombre")).toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole("button", { name: /Catálogo/ }));

    await waitFor(() => expect(screen.getByText("Aceite vegetal")).toBeInTheDocument());
    expect(screen.getAllByText("$8.00").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Bs. 7.456,00").length).toBeGreaterThan(0);
    expect(screen.getByText("Por peso")).toBeInTheDocument();
    expect(screen.getAllByText("$15.00").length).toBeGreaterThan(0);
    expect(screen.getByText(/Solo lectura/)).toBeInTheDocument();
    expect(screen.queryByText(/Nuevo producto/)).not.toBeInTheDocument();
  });

  it("muestra el producto buscado por código en pantalla con ambos precios", async () => {
    vi.spyOn(API, "lookupProducto").mockResolvedValue({
      ...productoNormal,
      precioBase: "8.00",
      precioExhibicion: "8.00",
      tasaBcv: 932,
    });

    renderVisor();
    await waitFor(() =>
      expect(screen.getByLabelText("Código de barras / SKU / nombre")).toBeInTheDocument(),
    );
    const input = screen.getByLabelText("Código de barras / SKU / nombre");
    fireEvent.change(input, { target: { value: "QA-001" } });
    fireEvent.keyDown(input, { key: "Enter", code: "Enter" });

    await waitFor(() => expect(API.lookupProducto).toHaveBeenCalledWith("QA-001"));
    await waitFor(() => {
      expect(screen.getByText(/CÓDIGO: QA-001/)).toBeInTheDocument();
    });
    expect(screen.getByRole("heading", { name: "Aceite vegetal" })).toBeInTheDocument();
    expect(screen.getByText("PRECIO USD")).toBeInTheDocument();
    expect(screen.getByText("PRECIO Bs.")).toBeInTheDocument();
    expect(screen.getAllByText("$8.00").length).toBeGreaterThan(0);
    expect(screen.getByText("Escanear otro")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Pantalla completa/ })).toBeInTheDocument();
  });

  it("usa precioPorKilo para productos por peso y ofrece mantener en pantalla", async () => {
    vi.spyOn(API, "lookupProducto").mockResolvedValue(productoPorPeso);

    renderVisor();
    await waitFor(() =>
      expect(screen.getByLabelText("Código de barras / SKU / nombre")).toBeInTheDocument(),
    );
    const input = screen.getByLabelText("Código de barras / SKU / nombre");
    fireEvent.change(input, { target: { value: "QA-002" } });
    fireEvent.keyDown(input, { key: "Enter", code: "Enter" });

    await waitFor(() => {
      expect(screen.getByText(/CÓDIGO: QA-002/)).toBeInTheDocument();
    });
    expect(screen.getAllByText("$15.00").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Bs. 13.980,00").length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: /Mantener en pantalla/ })).toBeInTheDocument();
  });

  it("muestra error claro cuando el código no existe", async () => {
    vi.spyOn(API, "lookupProducto").mockRejectedValue(
      Object.assign(new Error("No encontrado"), { status: 404 }),
    );

    renderVisor();
    await waitFor(() =>
      expect(screen.getByLabelText("Código de barras / SKU / nombre")).toBeInTheDocument(),
    );
    const input = screen.getByLabelText("Código de barras / SKU / nombre");
    fireEvent.change(input, { target: { value: "NO-EXISTE" } });
    fireEvent.keyDown(input, { key: "Enter", code: "Enter" });

    await waitFor(() => {
      expect(screen.getByText(/No se encontró ningún producto/)).toBeInTheDocument();
    });
    expect(screen.getByText(/CÓDIGO: NO-EXISTE/)).toBeInTheDocument();
  });
});
