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

import { AppFrame, POS, SalesPage } from "@/features/gestor/ui";
import { AuthProvider } from "@/lib/auth";
import { clearSession, setSession } from "@/lib/auth-store";
import { API } from "@/lib/api";

function renderPos() {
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

  const posRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/pos",
    component: () => <POS />,
  });

  const ventasRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/ventas",
    component: () => <SalesPage />,
  });

  const router = createRouter({
    routeTree: rootRoute.addChildren([posRoute, ventasRoute]),
    history: createMemoryHistory({ initialEntries: ["/pos"] }),
  });

  return render(<RouterProvider router={router} />);
}

describe("POS Venta actual: tipos de pago, referencias y ventas por peso", () => {
  beforeEach(() => {
    clearSession();
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const fakePayload = btoa(JSON.stringify({ exp }));
    setSession({
      token: `header.${fakePayload}.sig`,
      refreshToken: null,
      user: {
        id: "u1",
        username: "caja1",
        nombre: "Caja Principal",
        rol: "EMPRESA",
        empresaId: null,
        subscriptionStatus: "active",
      },
      empresa: {
        id: "e1",
        nombre: "J&Y Inversiones",
        rif: "J-12345678-9",
        monedaExhibicion: "USD",
      },
    });

    vi.spyOn(API, "getCxcResumen").mockResolvedValue({
      cantidadPendientes: 0,
      totalPendienteUSD: "0.00",
    } as never);
    vi.spyOn(API, "getCajaStatus").mockResolvedValue({ status: "OPEN" } as never);
    vi.spyOn(API, "getCategorias").mockResolvedValue(["Charcutería", "Víveres"]);
    vi.spyOn(API, "getClientes").mockResolvedValue({
      data: [{ id: "cli-1", razonSocial: "María González", rifCedula: "V-18234567" }],
      total: 1,
      page: 1,
      limit: 100,
    } as never);
    vi.spyOn(API, "getTasa").mockResolvedValue({ tasa: 50, modo: "AUTO" } as never);
    vi.spyOn(API, "getProductos").mockResolvedValue({
      data: [
        {
          id: "prod-peso",
          nombre: "Queso Blanco",
          descripcion: "Fresco por kilo",
          categoria: "Charcutería",
          esVentaPorPeso: true,
          precioPorKilo: "6.00",
          precioVenta: "6.00",
          costoCompra: "4.00",
          stockActual: "12.5",
          tasaImpuesto: 0,
        },
        {
          id: "prod-uni",
          nombre: "Harina P.A.N.",
          descripcion: "1 kg",
          categoria: "Víveres",
          esVentaPorPeso: false,
          precioVenta: "1.50",
          costoCompra: "1.00",
          stockActual: "20",
          tasaImpuesto: 0,
        },
      ],
      total: 2,
      page: 1,
      limit: 100,
    } as never);
  });

  it("supports weight products (kg/g & presets), payment methods, and required reference validation", async () => {
    const emitirSpy = vi
      .spyOn(API, "emitirFactura")
      .mockResolvedValue({ id: "fac-1", numeroFactura: 104 } as never);

    renderPos();

    expect(await screen.findByText("Por peso")).toBeInTheDocument();
    expect(screen.getByText("$6.00 /kg")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Agregar Queso Blanco" }));

    // Cambiar unidad a gramos y aplicar preset de 500g (0.5 kg * $6.00 = $3.00)
    const unitSelect = screen.getByLabelText("Unidad de peso de Queso Blanco");
    fireEvent.change(unitSelect, { target: { value: "g" } });
    expect(screen.getByLabelText("Peso de Queso Blanco")).toHaveValue(1000);

    fireEvent.click(screen.getByRole("button", { name: "500g" }));
    expect(screen.getByLabelText("Peso de Queso Blanco")).toHaveValue(500);

    // Seleccionar Pago Móvil (requiere referencia y cambia moneda por defecto a VES)
    const metodoSelect = screen.getByLabelText("Tipo de pago");
    fireEvent.change(metodoSelect, { target: { value: "PAGO_MOVIL" } });

    expect(screen.getByLabelText("Moneda de cobro")).toHaveValue("VES");
    expect(screen.getByText("Equivalente Bs. (Tasa 50)")).toBeInTheDocument();
    expect(screen.getByText("Bs. 150.00")).toBeInTheDocument();

    // Intentar cobrar sin referencia muestra validación
    fireEvent.click(screen.getByRole("button", { name: "Cobrar Bs. 150.00" }));
    expect(
      await screen.findByText("La referencia es obligatoria para pagar con Pago Móvil."),
    ).toBeInTheDocument();
    expect(emitirSpy).not.toHaveBeenCalled();

    // Ingresar referencia y cobrar
    fireEvent.change(screen.getByLabelText("Referencia *"), { target: { value: "884422" } });
    fireEvent.click(screen.getByRole("button", { name: "Cobrar Bs. 150.00" }));

    await waitFor(() => {
      expect(emitirSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          clienteId: "cli-1",
          metodoPago: "PAGO_MOVIL",
          referenciaTransaccion: "884422",
          moneda: "USD",
          monedaPago: "VES",
          cuotas: 1,
          items: [{ productoId: "prod-peso", cantidad: 500, unidadPeso: "g" }],
        }),
      );
    });

    expect(await screen.findByText("Factura #104 emitida correctamente.")).toBeInTheDocument();
  });

  it("supports financing installments in Venta actual", async () => {
    const emitirSpy = vi
      .spyOn(API, "emitirFactura")
      .mockResolvedValue({ id: "fac-2", numeroFactura: 105 } as never);

    renderPos();

    fireEvent.click(await screen.findByRole("button", { name: "Agregar Harina P.A.N." }));
    fireEvent.change(screen.getByLabelText("Tipo de pago"), {
      target: { value: "FINANCIAMIENTO" },
    });

    const cuotasSelect = screen.getByLabelText("Cuotas");
    fireEvent.change(cuotasSelect, { target: { value: "3" } });

    fireEvent.click(screen.getByRole("button", { name: "Emitir venta a crédito" }));

    await waitFor(() => {
      expect(emitirSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          metodoPago: "FINANCIAMIENTO",
          cuotas: 3,
          items: [{ productoId: "prod-uni", cantidad: 1 }],
        }),
      );
    });
  });

  it("renders Ventas y facturas with all 9 requested columns", async () => {
    vi.spyOn(API, "getFacturas").mockResolvedValue({
      data: [
        {
          id: "fac-104",
          numeroFactura: 104,
          fechaEmision: "2026-12-01T15:30:00.000Z",
          fechaVencimiento: "2026-12-02T15:30:00.000Z",
          estado: "PAID",
          moneda: "USD",
          subtotal: "18.50",
          impuestoTotal: "0.00",
          total: "18.50",
          totalUSD: "18.50",
          totalVES: "925.00",
          saldoPendiente: "0.00",
          totalPagado: "18.50",
          estaVencida: false,
          cliente: { id: "cli-1", razonSocial: "María González", rifCedula: "V-18234567" },
          usuario: { id: "u1", username: "caja1", nombre: "Caja Principal" },
          items: [
            { descripcionHistorica: "Queso Blanco" },
            { descripcionHistorica: "Harina P.A.N." },
          ],
          _count: { items: 2 },
        },
      ],
      total: 1,
      page: 1,
      limit: 25,
    } as never);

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
    const ventasRoute = createRoute({
      getParentRoute: () => rootRoute,
      path: "/ventas",
      component: () => <SalesPage />,
    });
    const router = createRouter({
      routeTree: rootRoute.addChildren([ventasRoute]),
      history: createMemoryHistory({ initialEntries: ["/ventas"] }),
    });
    render(<RouterProvider router={router} />);

    for (const col of [
      "N° Factura",
      "Cliente",
      "Usuario",
      "Productos",
      "Fecha",
      "Total USD",
      "Total Bs.",
      "Estado",
      "Acciones",
    ]) {
      expect(await screen.findByRole("columnheader", { name: col })).toBeInTheDocument();
    }

    expect(screen.getByText("#104")).toBeInTheDocument();
    expect(screen.getByText("María González")).toBeInTheDocument();
    expect(screen.getByText("Caja Principal")).toBeInTheDocument();
    expect(screen.getByText("Queso Blanco (+1)")).toBeInTheDocument();
    expect(screen.getByText("$18.50")).toBeInTheDocument();
    expect(screen.getByText("Bs 925.00")).toBeInTheDocument();
    expect(screen.getByText("Pagada")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Ver" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Anular" })).toBeInTheDocument();
  });

  it("renders the SENIAT-style receipt modal with Bs./USD toggle, Fiscal and Print actions", async () => {
    vi.spyOn(API, "getFacturas").mockResolvedValue({
      data: [
        {
          id: "fac-104",
          numeroFactura: 104,
          fechaEmision: "2026-12-01T15:30:00.000Z",
          fechaVencimiento: "2026-12-02T15:30:00.000Z",
          estado: "PAID",
          moneda: "USD",
          subtotal: "2.50",
          impuestoTotal: "0.00",
          total: "2.50",
          totalUSD: "2.50",
          totalVES: "2296.93",
          saldoPendiente: "0.00",
          totalPagado: "2.50",
          estaVencida: false,
          cliente: { id: "cli-1", razonSocial: "niños", rifCedula: "125455466" },
          usuario: { id: "u1", username: "caja1", nombre: "Caja Principal" },
          items: [{ descripcionHistorica: "tomate" }],
          _count: { items: 1 },
        },
      ],
      total: 1,
      page: 1,
      limit: 25,
    } as never);

    vi.spyOn(API, "getFacturaDetalle").mockResolvedValue({
      id: "fac-104",
      numeroFactura: 104,
      fechaEmision: "2026-12-01T15:30:00.000Z",
      fechaVencimiento: "2026-12-02T15:30:00.000Z",
      estado: "PAID",
      moneda: "USD",
      tasaCambio: 918.77,
      subtotal: "2.50",
      impuestoTotal: "0.00",
      total: "2.50",
      totalUSD: "2.50",
      totalVES: "2296.93",
      totalPagado: "2.50",
      balancePendiente: "0.00",
      estaVencida: false,
      cliente: { id: "cli-1", razonSocial: "niños", rifCedula: "125455466" },
      items: [
        {
          id: "it-1",
          descripcionHistorica: "tomate",
          unidadMedida: "KILOGRAMO",
          cantidad: 0.5,
          precioUnitarioHistorico: "5.00",
          tasaImpuestoAplicada: "0",
          subtotalLinea: "2.50",
          impuestoLinea: "0.00",
          totalLinea: "2.50",
        },
      ],
      pagos: [
        {
          id: "pg-1",
          monto: "2296.93",
          monedaPago: "VES",
          metodoPago: "TARJETA_DEBITO",
          referenciaTransaccion: "6837",
          fechaPago: "2026-12-01T15:30:00.000Z",
          estado: "PAGADO",
        },
      ],
    } as never);

    const fiscalSpy = vi
      .spyOn(API, "imprimirFiscal")
      .mockResolvedValue({ message: "Comprobante enviado a impresora fiscal." });
    const printSpy = vi.spyOn(window, "print").mockImplementation(() => {});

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
    const ventasRoute = createRoute({
      getParentRoute: () => rootRoute,
      path: "/ventas",
      component: () => <SalesPage />,
    });
    const router = createRouter({
      routeTree: rootRoute.addChildren([ventasRoute]),
      history: createMemoryHistory({ initialEntries: ["/ventas"] }),
    });
    render(<RouterProvider router={router} />);

    fireEvent.click(await screen.findByRole("button", { name: "Ver" }));

    expect(await screen.findByText("Factura #00104")).toBeInTheDocument();
    expect(screen.getByText("J&Y INVERSIONES")).toBeInTheDocument();
    expect(screen.getByText("RIF: J-12345678-9")).toBeInTheDocument();
    expect(screen.getByText("NRO: 00000104")).toBeInTheDocument();
    expect(screen.getByText("NRO CONTROL: 00-00000104")).toBeInTheDocument();
    expect(screen.getByText("0.5 KIL x 4.593,85")).toBeInTheDocument();
    expect(screen.getByText("E")).toBeInTheDocument();
    expect(screen.getByText("TASA BCV: 918.77 BS/USD")).toBeInTheDocument();
    expect(screen.getByText("EQUIV. USD: $ 2.50")).toBeInTheDocument();
    expect(
      screen.getByText("TARJETA DE DÉBITO (Bs.) - Bs. 2.296,93 - Ref: 6837"),
    ).toBeInTheDocument();
    expect(screen.getByText("Requisitos Estructurales (SENIAT)")).toBeInTheDocument();
    expect(screen.getByText("GRACIAS POR SU COMPRA")).toBeInTheDocument();

    // Cambiar vista de recibo a USD
    fireEvent.click(screen.getByRole("button", { name: "USD" }));
    expect(screen.getByText("TOTAL (USD)")).toBeInTheDocument();
    expect(screen.getByText("0.5 KIL x $5.00")).toBeInTheDocument();

    // Botones Fiscal e Imprimir
    fireEvent.click(screen.getByRole("button", { name: "Fiscal" }));
    await waitFor(() => {
      expect(fiscalSpy).toHaveBeenCalledWith("fac-104");
    });
    expect(
      await screen.findByText("Comprobante enviado a impresora fiscal."),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Imprimir" }));
    expect(printSpy).toHaveBeenCalled();

    printSpy.mockRestore();
  });

  it("exhibe la venta actual en BS con conversión de tasa y permite ver la moneda contraria", async () => {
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
      empresa: {
        id: "e1",
        nombre: "J&Y Inversiones",
        rif: "J-12345678-9",
        monedaExhibicion: "VES",
        tasaDolar: 50,
      },
    });

    renderPos();

    fireEvent.click(await screen.findByRole("button", { name: "Agregar Harina P.A.N." }));

    // Moneda de exhibición BS: 1.50 USD × tasa 50 = Bs. 75.00
    expect(screen.getByText("Subtotal Bs.")).toBeInTheDocument();
    expect(screen.getByText("Total Bs.")).toBeInTheDocument();
    expect(screen.getAllByText("Bs. 75.00").length).toBeGreaterThan(0);
    expect(screen.getByText("Equivalente USD (Tasa 50)")).toBeInTheDocument();
    expect(screen.getAllByText("$1.50").length).toBeGreaterThan(0);

    // Switch: ver cuánto es en la moneda contraria a la de exhibición (USD)
    fireEvent.click(screen.getByRole("switch", { name: "Ver en USD" }));
    expect(screen.getByText("Subtotal USD")).toBeInTheDocument();
    expect(screen.getByText("Total USD")).toBeInTheDocument();
    expect(screen.getAllByText("$1.50").length).toBeGreaterThan(0);
    expect(screen.getByText("Equivalente Bs. (Tasa 50)")).toBeInTheDocument();
    expect(screen.getByText("Bs. 75.00")).toBeInTheDocument();
  });
});
