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

import { CashPage } from "@/features/gestor/caja";
import { AppFrame } from "@/features/gestor/ui";
import { API, ApiError, type CajaStatus } from "@/lib/api";
import { AuthProvider } from "@/lib/auth";
import { clearSession, setSession } from "@/lib/auth-store";

function renderCaja() {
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

  const cajaRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/caja",
    component: () => <CashPage />,
  });

  const router = createRouter({
    routeTree: rootRoute.addChildren([cajaRoute]),
    history: createMemoryHistory({ initialEntries: ["/caja"] }),
  });

  return render(<RouterProvider router={router} />);
}

describe("Caja: detección de estado OPEN y manejo de error 400 al abrir", () => {
  beforeEach(() => {
    clearSession();
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const fakePayload = btoa(JSON.stringify({ exp }));
    setSession({
      token: `header.${fakePayload}.sig`,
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
        monedaExhibicion: "USD",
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
    });
    vi.spyOn(API, "getCajaHistorial").mockResolvedValue({
      data: [],
      total: 0,
      page: 1,
      limit: 10,
      totalPages: 1,
    });
    vi.spyOn(API, "getTasa").mockResolvedValue({
      tasa: 930,
      modo: "AUTO",
      fuente: "bcv",
      actualizadaEn: null,
      empresaId: "e1",
      monedaBase: "USD",
      monedaExhibicion: "USD",
    });
    vi.spyOn(API, "getCajaPreview").mockResolvedValue({
      caja: {} as never,
      montoInicialUSD: "0.00",
      montoInicialVES: "0.00",
      fondoInicialVES: 0,
      desglose: { efectivo: "0.00", pagoMovil: "0.00", punto: "0.00", transferencia: "0.00" },
      desgloseVES: {
        efectivo: "0.00",
        pagoMovil: "0.00",
        punto: "0.00",
        transferencia: "0.00",
      },
      porMetodo: [],
      ingresosEfectivoUSD: "0.00",
      ingresosBancoUSD: "0.00",
      totalIngresosUSD: "0.00",
      montoEsperadoCajaUSD: "0.00",
      totalTransacciones: 0,
      tasaCambio: 930,
      efectivoRecibido: { USD: "0.00", VES: "0.00" },
      verificados: { totalConReferencia: 0 },
    });
  });

  it("reconoce una caja abierta aunque el backend devuelva estado='OPEN' sin status", async () => {
    vi.spyOn(API, "getCajaStatus").mockResolvedValue({
      id: "caja-1",
      estado: "OPEN",
      fechaApertura: "2026-12-01T12:00:00.000Z",
      montoInicial: "25.00",
      montoInicialVES: "0.00",
      ingresosEfectivo: "10.00",
      ingresosBanco: "5.00",
      ingresosEfectivoVES: "0.00",
      ingresosBancoVES: "0.00",
    } as unknown as CajaStatus);

    renderCaja();

    await waitFor(() => {
      expect(screen.getAllByText("Abierta").length).toBeGreaterThan(0);
    });
    expect(screen.getByRole("button", { name: /Abrir caja/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Cerrar caja/i })).toBeEnabled();
  });

  it("permite abrir caja y sincroniza si el backend responde CAJA_YA_ABIERTA (400)", async () => {
    const statusSpy = vi
      .spyOn(API, "getCajaStatus")
      .mockResolvedValueOnce({ status: "CLOSED" } as CajaStatus)
      .mockResolvedValueOnce({
        id: "caja-1",
        status: "OPEN",
        estado: "OPEN",
        fechaApertura: "2026-12-01T12:00:00.000Z",
        montoInicial: "0.00",
        montoInicialVES: "0.00",
        ingresosEfectivo: "0.00",
        ingresosBanco: "0.00",
        ingresosEfectivoVES: "0.00",
        ingresosBancoVES: "0.00",
      } as CajaStatus);

    vi.spyOn(API, "abrirCaja").mockRejectedValueOnce(
      new ApiError("Ya tienes una caja abierta. Debes cerrarla antes de abrir una nueva.", 400, undefined, "CAJA_YA_ABIERTA"),
    );

    renderCaja();

    await waitFor(() => {
      expect(screen.getByText("No hay un turno abierto")).toBeInTheDocument();
    });

    fireEvent.click(screen.getAllByRole("button", { name: /Abrir caja/i })[0]!);
    await waitFor(() => {
      expect(screen.getByLabelText("Monto inicial USD")).toBeInTheDocument();
    });

    const buttons = screen.getAllByRole("button", { name: /Abrir caja/i });
    fireEvent.click(buttons[buttons.length - 1]!);

    await waitFor(() => {
      expect(
        screen.getByText("Ya tienes una caja abierta. Debes cerrarla antes de abrir una nueva."),
      ).toBeInTheDocument();
      expect(statusSpy).toHaveBeenCalledTimes(2);
    });
  });

  it("cierra el turno enviando el desglose por método de pago al backend", async () => {
    vi.spyOn(API, "getCajaStatus").mockResolvedValue({
      id: "caja-1",
      status: "OPEN",
      estado: "OPEN",
      fechaApertura: "2026-12-01T12:00:00.000Z",
      montoInicial: "0.00",
      montoInicialVES: "0.00",
      ingresosEfectivo: "10.00",
      ingresosBanco: "80.32",
      ingresosEfectivoVES: "10.00",
      ingresosBancoVES: "72241.64",
    } as CajaStatus);

    vi.spyOn(API, "getCajaPreview").mockResolvedValue({
      caja: {} as never,
      montoInicialUSD: "0.00",
      montoInicialVES: "0.00",
      fondoInicialVES: 0,
      desglose: {
        efectivo: "10.00",
        pagoMovil: "0.00",
        punto: "80.32",
        transferencia: "0.00",
      },
      desgloseVES: {
        efectivo: "10.00",
        pagoMovil: "0.00",
        punto: "72241.64",
        transferencia: "0.00",
      },
      porMetodo: [
        {
          metodo: "TARJETA_DEBITO",
          metodoNormalizado: "TARJETA_DEBITO",
          label: "Tarjeta de Débito",
          moneda: "VES",
          totalUSD: "80.32",
          totalVES: "72241.64",
          totalOriginal: "72241.64",
          cantidad: 2,
          conReferencia: 2,
          requiereReferencia: true,
          esFinanciamiento: false,
          esEfectivo: false,
        },
        {
          metodo: "EFECTIVO_VES",
          metodoNormalizado: "EFECTIVO_VES",
          label: "Efectivo Bs.",
          moneda: "VES",
          totalUSD: "0.01",
          totalVES: "10.00",
          totalOriginal: "10.00",
          cantidad: 1,
          conReferencia: 0,
          requiereReferencia: false,
          esFinanciamiento: false,
          esEfectivo: true,
        },
      ],
      ingresosEfectivoUSD: "10.00",
      ingresosBancoUSD: "80.32",
      totalIngresosUSD: "90.32",
      montoEsperadoCajaUSD: "10.00",
      totalTransacciones: 3,
      tasaCambio: 930,
      efectivoRecibido: { USD: "10.00", VES: "10.00" },
      verificados: { totalConReferencia: 2 },
    });

    const cerrarSpy = vi
      .spyOn(API, "cerrarCaja")
      .mockResolvedValue({ status: "CLOSED", id: "caja-1" } as CajaStatus);

    renderCaja();

    await waitFor(() => {
      expect(screen.getAllByText("Abierta")[0]!).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Cerrar turno y cuadrar/i }));

    await waitFor(() => {
      expect(screen.getByText(/Detalle por Método de Pago/i)).toBeInTheDocument();
    });

    // El detalle por método se muestra con su etiqueta y número de cobros.
    expect(screen.getByText("Tarjeta de Débito")).toBeInTheDocument();
    expect(screen.getByText("TARJETA_DEBITO")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: /Confirmar Cierre de Turno/i }),
    );

    await waitFor(() => {
      expect(cerrarSpy).toHaveBeenCalledTimes(1);
    });

    const payload = cerrarSpy.mock.calls[0]![0];
    expect(payload.arqueoDetalle?.["metodosPago"]).toHaveLength(2);
    expect(payload.arqueoDetalle?.["metodosPago"][0]).toMatchObject({
      metodo: "TARJETA_DEBITO",
      totalUSD: "80.32",
      conReferencia: 2,
      requiereReferencia: true,
    });
    expect(payload.arqueoDetalle?.["arqueo"]?.usd).toHaveProperty("contado");
    expect(payload.arqueoDetalle?.["arqueo"]?.ves).toHaveProperty("contado");
  });
});
