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

import { AppFrame } from "@/features/gestor/ui";
import { ModulePage } from "@/features/gestor/modules";
import { API, type ValidacionRespaldo } from "@/lib/api";
import { AuthProvider } from "@/lib/auth";
import { clearSession, setSession } from "@/lib/auth-store";
import { listarRespaldosLocales } from "@/lib/local/respaldos";
import { formatearTamano, nombreRespaldo, parsearRespaldo } from "@/lib/respaldo";

function renderRespaldos() {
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
  const route = createRoute({
    getParentRoute: () => rootRoute,
    path: "/respaldos",
    component: () => <ModulePage module="respaldos" />,
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([route]),
    history: createMemoryHistory({ initialEntries: ["/respaldos"] }),
  });
  return render(<RouterProvider router={router} />);
}

const respaldo = {
  version: "2.0.0",
  generadoEn: "2026-12-03T10:00:00.000Z",
  empresaId: "e1",
  checksum: "a".repeat(64),
  resumen: { clientes: 2, productos: 3, facturas: 4, itemsFactura: 5, pagos: 6, correlativos: 0, total: 20 },
  data: {
    clientes: [],
    productos: [],
    facturas: [],
    itemsFactura: [],
    pagos: [],
    correlativos: [],
  },
};

const validacionOk: ValidacionRespaldo = {
  valido: true,
  errores: [],
  advertencias: ["Restaurar REEMPLAZA los datos de la empresa indicada."],
  resumen: respaldo.resumen,
  version: "3.0.0",
  generadoEn: respaldo.generadoEn,
  checksumValido: true,
  firmaValida: true,
  tenantCoincide: true,
  alcance: "EMPRESA",
  tenantRespaldo: { empresaRefId: "e1", usuarioPadreId: "u1", nombre: "Empresa", alcance: "EMPRESA" },
  nombreEmpresaRespaldo: "Empresa",
  empresaSesion: { nombre: "Empresa", empresaRefId: "e1", esSuperAdmin: false },
};

describe("Módulo de respaldos", () => {
  beforeEach(() => {
    localStorage.clear();
    clearSession();
    const exp = Math.floor(Date.now() / 1000) + 3600;
    setSession({
      token: `header.${btoa(JSON.stringify({ exp }))}.sig`,
      refreshToken: null,
      user: {
        id: "u1",
        username: "empresa1",
        nombre: "Admin",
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
    // jsdom no implementa object URLs ni la navegación del anchor.
    Object.defineProperty(URL, "createObjectURL", { value: () => "blob:mock", writable: true });
    Object.defineProperty(URL, "revokeObjectURL", { value: () => {}, writable: true });
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  });

  it("crea un respaldo, lo descarga y lo guarda en el historial local", async () => {
    const descargar = vi
      .spyOn(API, "downloadBackup")
      .mockResolvedValue(new Blob([JSON.stringify(respaldo)], { type: "application/json" }));

    renderRespaldos();
    fireEvent.click(await screen.findByRole("button", { name: "Crear respaldo" }));

    await waitFor(() => expect(descargar).toHaveBeenCalledTimes(1));
    expect(await screen.findByText(/Respaldo creado y guardado/)).toBeInTheDocument();
    const historial = await listarRespaldosLocales();
    expect(historial).toHaveLength(1);
    expect(historial[0]?.resumen["total"]).toBe(20);
    expect(historial[0]?.nombre).toMatch(/^Empresa-\d{4}-\d{2}-\d{2}-\d{4}\.json$/);
  });

  it("valida en seco y exige escribir RESTAURAR antes de importar", async () => {
    const validar = vi.spyOn(API, "validarBackup").mockResolvedValue(validacionOk);
    const importar = vi.spyOn(API, "importarBackup").mockResolvedValue({
      message: "Respaldo restaurado en Empresa.",
      resumen: respaldo.resumen,
      conteos: respaldo.resumen,
      version: "3.0.0",
      tenant: { nombre: "Empresa", empresaRefId: "e1" },
    });

    renderRespaldos();
    const file = new File([JSON.stringify(respaldo)], "respaldo.json", { type: "application/json" });
    fireEvent.change(await screen.findByLabelText("Archivo de respaldo (.json)"), {
      target: { files: [file] },
    });

    expect(await screen.findByText("Checksum y firma válidos")).toBeInTheDocument();
    expect(validar).toHaveBeenCalledWith(expect.objectContaining({ version: "2.0.0" }));
    const boton = screen.getByRole("button", { name: /Restaurar respaldo/ });
    expect(boton).toBeDisabled();

    // Doble confirmación: acción + nombre exacto de la empresa de la sesión.
    fireEvent.change(document.getElementById("resp-confirmar")!, { target: { value: "RESTAURAR" } });
    expect(boton).toBeDisabled();
    fireEvent.change(document.getElementById("resp-confirmar-nombre")!, { target: { value: "Empresa" } });
    expect(boton).toBeEnabled();
    fireEvent.click(boton);

    await waitFor(() => {
      expect(importar).toHaveBeenCalledWith(
        expect.objectContaining({
          confirmacion: { accion: "RESTAURAR", nombre: "Empresa" },
        }),
      );
    });
  });

  it("un archivo con checksum inválido muestra el error y NO ofrece restaurar", async () => {
    vi.spyOn(API, "validarBackup").mockResolvedValue({
      ...validacionOk,
      valido: false,
      checksumValido: false,
      errores: ["El checksum no coincide: el archivo está corrupto o fue modificado."],
    });

    renderRespaldos();
    const file = new File([JSON.stringify(respaldo)], "roto.json", { type: "application/json" });
    fireEvent.change(await screen.findByLabelText("Archivo de respaldo (.json)"), {
      target: { files: [file] },
    });

    expect((await screen.findAllByText(/El checksum no coincide/)).length).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: /Restaurar respaldo/ })).toBeNull();
  });
});

describe("Helpers de respaldo", () => {
  it("parsea un JSON válido y rechaza uno sin datos", () => {
    expect(parsearRespaldo(JSON.stringify(respaldo)).version).toBe("2.0.0");
    expect(() => parsearRespaldo("{no json")).toThrow(/JSON válido/);
    expect(() => parsearRespaldo(JSON.stringify({ version: "2.0.0" }))).toThrow(/sección de datos/);
  });

  it("formatea tamaños legibles", () => {
    expect(formatearTamano(512)).toBe("512 B");
    expect(formatearTamano(2048)).toBe("2.0 KB");
    expect(formatearTamano(3 * 1024 * 1024)).toBe("3.0 MB");
  });

  it("nombra el respaldo con empresa, fecha y hora corta (sin segundos)", () => {
    // 13:07 UTC = 09:07 en Venezuela (UTC-4)
    const fecha = new Date("2026-12-03T13:07:58Z");
    expect(nombreRespaldo(fecha, "WindyTech POS")).toBe("WindyTech-POS-2026-12-03-0907.json");
    expect(nombreRespaldo(fecha, "Mi Negocio, C.A.")).toBe("Mi-Negocio-C-A-2026-12-03-0907.json");
    expect(nombreRespaldo(fecha, "")).toMatch(/^empresa-2026-12-03-0907\.json$/);
  });
});
