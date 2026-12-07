import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AppFrame } from "@/features/gestor/ui";
import { InicioPage } from "@/features/gestor/inicio";
import { ModulePage } from "@/features/gestor/modules";
import { AuthProvider } from "@/lib/auth";
import { clearSession, setSession } from "@/lib/auth-store";
import { API } from "@/lib/api";

function renderWithShell(initialEntry: string) {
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

  const inicioRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/inicio",
    component: () => <InicioPage />,
  });

  const dashboardRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/",
    component: () => <div>Resumen general stub</div>,
  });

  const inventarioRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/inventario",
    component: () => <div>Inventario stub</div>,
  });

  const posRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/pos",
    component: () => <div>POS stub</div>,
  });

  const pagosSaasRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/pagos-saas",
    component: () => <ModulePage module="pagos-saas" />,
  });

  const router = createRouter({
    routeTree: rootRoute.addChildren([
      inicioRoute,
      dashboardRoute,
      inventarioRoute,
      posRoute,
      pagosSaasRoute,
    ]),
    history: createMemoryHistory({ initialEntries: [initialEntry] }),
  });

  return render(<RouterProvider router={router} />);
}

describe("WindyTech POS Inicio & unified shell", () => {
  beforeEach(() => {
    clearSession();
    vi.spyOn(API, "getCxcResumen").mockResolvedValue({
      cantidadPendientes: 15,
      totalPendienteUSD: "420.00",
    } as never);

    // Token con expiración futura para evitar refresh automático en el test.
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const fakePayload = btoa(JSON.stringify({ exp }));
    setSession({
      token: `header.${fakePayload}.sig`,
      refreshToken: null,
      user: {
        id: "u1",
        username: "jyinversiones",
        nombre: "J&Y Inversiones",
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
  });

  it("renders the WindyTech POS shell, Inicio canvas, CxC badge and quick cards", async () => {
    renderWithShell("/inicio");

    expect(
      await screen.findByRole("heading", { name: "Bienvenido a J&Y Inversiones" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Selecciona un módulo para comenzar tu jornada en WindyTech POS."),
    ).toBeInTheDocument();

    const main = screen.getByRole("main");
    expect(main).toHaveClass("wt-canvas");
    expect(within(main).getByRole("link", { name: "Resumen general" })).toHaveAttribute("href", "/");
    expect(within(main).getByRole("link", { name: /Nueva venta/i })).toHaveAttribute(
      "href",
      "/pos",
    );
    expect(within(main).getByRole("img", { name: "WindyTech POS" })).toHaveAttribute(
      "src",
      "/branding/logo2.png",
    );

    expect(within(main).getByText("Registrar venta rápida")).toBeInTheDocument();
    expect(within(main).getByText("Historial de cobros")).toBeInTheDocument();
    expect(within(main).getByText("Apertura y arqueo")).toBeInTheDocument();
    expect(within(main).getByText("Consultar existencias")).toBeInTheDocument();

    expect(screen.getByText("WindyTech POS")).toBeInTheDocument();
    expect(screen.getByText("v1.0")).toBeInTheDocument();
    expect(screen.getByText("JI")).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText("15")).toBeInTheDocument();
    });

    const search = screen.getByPlaceholderText("Buscar en WindyTech POS");
    fireEvent.change(search, { target: { value: "inven" } });
    expect(screen.getByRole("listbox", { name: "Módulos encontrados" })).toHaveTextContent(
      "Inventario",
    );
  });

  it("renders other modules inside the same unified WindyTech POS shell", async () => {
    renderWithShell("/");

    expect(await screen.findByText("Resumen general stub")).toBeInTheDocument();
    const main = screen.getByRole("main");
    expect(main).toHaveClass("content");
    expect(screen.getByText("© 2026 WindyTech POS. Todos los derechos reservados.")).toBeInTheDocument();

    const nav = screen.getByRole("navigation", { name: "Menú principal" });
    expect(within(nav).getByRole("link", { name: "Resumen general" })).toHaveClass("active");
  });

  it("hides system receiver phone input and sends payment report to backend and WhatsApp", async () => {
    const reportarSpy = vi.spyOn(API, "reportarPago").mockResolvedValue({
      message: "Pago reportado exitosamente.",
      solicitudId: "sol-123",
      whatsappUrl: "https://wa.me/584127723148?text=Solicitud%3A%20sol-123",
    });
    const openSpy = vi.spyOn(window, "open").mockImplementation(() => null);

    renderWithShell("/pagos-saas");

    fireEvent.click(await screen.findByRole("button", { name: /Reportar pago/i }));

    expect(screen.queryByLabelText(/Teléfono receptor/i)).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Referencia"), { target: { value: "REF-987654" } });
    fireEvent.change(screen.getByLabelText("Monto hecho"), { target: { value: "25.5" } });
    fireEvent.change(screen.getByLabelText("Teléfono emisor"), {
      target: { value: "04141234567" },
    });
    fireEvent.change(screen.getByLabelText("Nombre de empresa"), {
      target: { value: "J&Y Inversiones" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Enviar solicitud" }));

    await waitFor(() => {
      expect(reportarSpy).toHaveBeenCalledWith({
        metodoPago: "PAGO_MOVIL",
        referencia: "REF-987654",
        montoHecho: 25.5,
        plan: "monthly",
        whatsapp: "+584127723148",
        telefonoEmisor: "04141234567",
        nombreEmpresa: "J&Y Inversiones",
      });
    });

    expect(openSpy).toHaveBeenCalledWith(
      "https://wa.me/584127723148?text=Solicitud%3A%20sol-123",
      "_blank",
      "noopener,noreferrer",
    );
    expect(await screen.findByRole("link", { name: "Enviar por WhatsApp" })).toHaveAttribute(
      "href",
      "https://wa.me/584127723148?text=Solicitud%3A%20sol-123",
    );

    openSpy.mockRestore();
  });
});
