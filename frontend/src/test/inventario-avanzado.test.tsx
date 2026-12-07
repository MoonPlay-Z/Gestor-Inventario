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

import { AppFrame, Inventory } from "@/features/gestor/ui";
import { API, type Producto } from "@/lib/api";
import { AuthProvider } from "@/lib/auth";
import { clearSession, setSession } from "@/lib/auth-store";

function renderInventario() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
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
  const route = createRoute({
    getParentRoute: () => rootRoute,
    path: "/inventario",
    component: () => <Inventory />,
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([route]),
    history: createMemoryHistory({ initialEntries: ["/inventario"] }),
  });
  return render(<RouterProvider router={router} />);
}

const producto: Producto = {
  id: "prod-1",
  sku: "HAR-001",
  nombre: "Harina P.A.N. 1 kg",
  categoria: "Alimentos",
  unidadMedida: "UNIDAD",
  precioVenta: "1.50",
  precioUsd: "1.50",
  precioVes: "150.00",
  costoCompra: "1.15",
  stockActual: "24",
  stockMinimo: "5",
  tasaCambio: 100,
  esVentaPorPeso: false,
  activo: true,
};

describe("Inventario ampliado: catálogo dual, valoración, reposición, conteo, movimientos y salud", () => {
  beforeEach(() => {
    clearSession();
    const exp = Math.floor(Date.now() / 1000) + 3600;
    setSession({
      token: `header.${btoa(JSON.stringify({ exp }))}.sig`,
      refreshToken: null,
      user: {
        id: "u1",
        username: "empresa1",
        nombre: "Admin Empresa",
        rol: "EMPRESA",
        empresaId: null,
        subscriptionStatus: "active",
      },
      empresa: {
        id: "e1",
        nombre: "J&Y Inversiones",
        rif: "J-12345678-9",
        monedaExhibicion: "VES",
        tasaDolar: 100,
      },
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
    } as never);
    vi.spyOn(API, "getTasa").mockResolvedValue({ tasa: 100, modo: "AUTO" } as never);
    vi.spyOn(API, "getCategorias").mockResolvedValue(["Alimentos"]);
    vi.spyOn(API, "getProveedores").mockResolvedValue({
      data: [],
      total: 0,
      page: 1,
      limit: 100,
      totalPages: 1,
    } as never);
    vi.spyOn(API, "getProductos").mockImplementation(async (params) => {
      const p = params ?? {};
      if (p["stockBajo"] === "true") {
        return {
          data: [{ ...producto, stockActual: "2", stockBajoMinimo: true }],
          total: 1,
          page: 1,
          limit: 100,
          totalPages: 1,
        } as never;
      }
      return {
        data: [producto],
        total: 1,
        page: 1,
        limit: Number(p["limit"] ?? 25),
        totalPages: 1,
      } as never;
    });
    vi.spyOn(API, "getProductoMetricas").mockResolvedValue({
      valorTotalVenta: "36.00",
      valorTotalCosto: "27.60",
      gananciaPotencial: "8.40",
      tasaCambio: 100,
      totalProductos: 1,
      productosConStock: 1,
      productosSinStock: 0,
      productosStockBajo: 1,
      productosPorReponer: 1,
      productosStockNegativo: 0,
      productosInactivosConStock: 0,
      valorInactivos: "0.00",
    });
    vi.spyOn(API, "getProductoAlertas").mockResolvedValue({ conIva: [], costoMayorAVenta: [] });
    vi.spyOn(API, "getProductoIntegridad").mockResolvedValue({
      resumen: {
        totalProductos: 1,
        productosActivos: 1,
        productosInactivos: 0,
        totalAlertas: 2,
        porSeveridad: { critica: 1, alta: 1, media: 0, baja: 0 },
        estadoGeneral: "critico",
      },
      validaciones: [
        {
          codigo: "STOCK_NEGATIVO",
          titulo: "Stock negativo",
          descripcion: "Productos con cantidad en inventario menor a cero",
          severidad: "critica",
          cantidad: 1,
          datos: [{ nombre: "Harina P.A.N. 1 kg" }],
        },
      ],
      timestamp: new Date().toISOString(),
    });
    vi.spyOn(API, "getMovimientos").mockResolvedValue({
      data: [
        {
          id: "mov-1",
          tipo: "ENTRADA",
          tipoAfectacion: "ENTRADA",
          categoria: "INVENTARIO",
          accion: "PRODUCTO_STOCK_MODIFICADO",
          modulo: "productos",
          entidad: "Producto",
          entidadId: "prod-1",
          usuarioId: "u1",
          usuarioNombre: "Admin Empresa",
          usuarioRol: "EMPRESA",
          descripcion: "Ajustó el stock de Harina P.A.N. 1 kg",
          monto: null,
          fecha: new Date().toISOString(),
          referencia: null,
          productoId: "prod-1",
          productoNombre: "Harina P.A.N. 1 kg",
          cantidad: 10,
          unidadMedida: "UNIDAD",
          stockAnterior: 14,
          stockNuevo: 24,
        },
      ],
      total: 1,
      page: 1,
      limit: 20,
      totalPages: 1,
    });
  });

  it("muestra el catálogo únicamente en USD (sin columna ni valores en Bs.)", async () => {
    renderInventario();
    expect(await screen.findByRole("columnheader", { name: "Precio USD" })).toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Precio Bs." })).not.toBeInTheDocument();
    expect(await screen.findByText("$1.50")).toBeInTheDocument();
    expect(screen.queryByText("Bs. 150.00")).not.toBeInTheDocument();
  });

  it("valora el inventario solo en USD aunque la exhibición global esté en VES", async () => {
    renderInventario();
    fireEvent.click(await screen.findByRole("button", { name: "Valoración" }));
    expect(await screen.findByText("Valor del inventario")).toBeInTheDocument();
    // Sin conversión: 36.00 USD se muestra como $36.00, nunca como Bs. 3,600.00
    expect((await screen.findAllByText("$36.00")).length).toBeGreaterThan(0);
    expect(screen.queryByText("Bs. 3,600.00")).not.toBeInTheDocument();
    expect(screen.getByText("Valor de venta del stock en USD")).toBeInTheDocument();
    expect((await screen.findAllByText("23.3 %")).length).toBeGreaterThan(0);
    expect(screen.getByText("Capacidad de facturación")).toBeInTheDocument();
    expect(document.querySelector(".inv-seccion")?.textContent?.includes("Bs.")).toBe(false);
  });

  it("sugiere reposición hasta 2× el mínimo y registra entradas reales", async () => {
    const ajustar = vi.spyOn(API, "ajustarStock").mockResolvedValue(producto as never);
    renderInventario();
    fireEvent.click(await screen.findByRole("button", { name: "Reposición" }));
    expect(await screen.findByText("Sugerencia de reposición")).toBeInTheDocument();
    // stock 2, mínimo 5 → objetivo 10 → sugerido 8
    expect(screen.getByText("8 uds.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Registrar" }));
    await waitFor(() => {
      expect(ajustar).toHaveBeenCalledWith("prod-1", { cantidad: "8.0000", operacion: "add" });
    });
  });

  it("cuadra el conteo físico y aplica la diferencia como ajuste de stock", async () => {
    const ajustar = vi.spyOn(API, "ajustarStock").mockResolvedValue(producto as never);
    renderInventario();
    fireEvent.click(await screen.findByRole("button", { name: "Conteo físico" }));
    const input = await screen.findByLabelText("Conteo físico de Harina P.A.N. 1 kg");
    fireEvent.change(input, { target: { value: "30" } });
    // El sistema tiene 24 uds.; contar 30 da una diferencia de +6
    expect(screen.getByText("+6.00 uds.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Aplicar 1 ajustes" }));
    await waitFor(() => {
      expect(ajustar).toHaveBeenCalledWith("prod-1", { cantidad: "30.0000", operacion: "set" });
    });
  });

  it("integra movimientos y validaciones de salud de datos", async () => {
    renderInventario();
    fireEvent.click(await screen.findByRole("button", { name: "Movimientos" }));
    expect(await screen.findByText("Trazabilidad de stock")).toBeInTheDocument();
    expect(await screen.findByText("14 → 24")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Salud de datos" }));
    expect(await screen.findByText("Stock negativo")).toBeInTheDocument();
    expect(screen.getByText("Alertas totales")).toBeInTheDocument();
    expect(screen.getByText("Crítico")).toBeInTheDocument();
  });
});
