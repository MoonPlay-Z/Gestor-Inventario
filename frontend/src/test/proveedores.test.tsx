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

import { SuppliersPage } from "@/features/gestor/screens";
import { AppFrame, Inventory } from "@/features/gestor/ui";
import {
  API,
  type ComparacionPreciosResponse,
  type Producto,
  type ProductoProveedorOferta,
  type Proveedor,
} from "@/lib/api";
import { AuthProvider } from "@/lib/auth";
import { clearSession, setSession } from "@/lib/auth-store";

function renderApp(initialPath: "/proveedores" | "/inventario") {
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

  const proveedoresRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/proveedores",
    component: () => <SuppliersPage />,
  });

  const inventarioRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/inventario",
    component: () => <Inventory />,
  });

  const router = createRouter({
    routeTree: rootRoute.addChildren([proveedoresRoute, inventarioRoute]),
    history: createMemoryHistory({ initialEntries: [initialPath] }),
  });

  return render(<RouterProvider router={router} />);
}

const proveedor1: Proveedor = {
  id: "prov-1",
  nombre: "Distribuidora Los Andes",
  rif: "J-11111111-1",
  telefono: "04141112233",
  email: "andes@example.com",
  contacto: "Carlos",
  activo: true,
  _count: { productos: 1 },
};

const proveedor2: Proveedor = {
  id: "prov-2",
  nombre: "Mayorista Central",
  rif: "J-22222222-2",
  telefono: "04124445566",
  email: "central@example.com",
  contacto: "Ana",
  activo: true,
  _count: { productos: 1 },
};

const productoExistente: Producto = {
  id: "prod-1",
  sku: "HAR-001",
  nombre: "Harina P.A.N. 1 kg",
  categoria: "Alimentos",
  unidadMedida: "UNIDAD",
  precioVenta: "1.50",
  costoCompra: "1.15",
  stockActual: "24",
  stockMinimo: "5",
  esVentaPorPeso: false,
  activo: true,
};

const oferta1: ProductoProveedorOferta = {
  id: "pp-1",
  productoId: "prod-1",
  proveedorId: "prov-1",
  costoUnitario: "11.00",
  moneda: "USD",
  unidadCompra: "BULTO",
  factorConversion: "10",
  costoPorUnidadOriginal: "1.10",
  skuProveedor: "AND-HAR",
  tiempoEntregaDias: 2,
  esPrincipal: false,
  notas: null,
  costoUnitarioUSD: "1.10",
  costoUnitarioUSDPreciso: "1.1000",
  margenEstimadoUSD: "0.40",
  margenEstimadoPct: "26.67",
  esMejorPrecio: true,
  diferenciaVsMejorUSD: "0.00",
  producto: {
    id: "prod-1",
    sku: "HAR-001",
    nombre: "Harina P.A.N. 1 kg",
    categoria: "Alimentos",
    unidadMedida: "UNIDAD",
    precioVenta: "1.50",
    costoCompra: "1.15",
    stockActual: "24",
    esVentaPorPeso: false,
  },
  proveedor: {
    id: "prov-1",
    nombre: "Distribuidora Los Andes",
    rif: "J-11111111-1",
    telefono: "04141112233",
    activo: true,
  },
};

const oferta2: ProductoProveedorOferta = {
  id: "pp-2",
  productoId: "prod-1",
  proveedorId: "prov-2",
  costoUnitario: "125.00",
  moneda: "VES",
  unidadCompra: "UNIDAD",
  factorConversion: "1",
  costoPorUnidadOriginal: "125.00",
  skuProveedor: "CEN-HAR",
  tiempoEntregaDias: 1,
  esPrincipal: true,
  notas: null,
  costoUnitarioUSD: "1.25",
  costoUnitarioUSDPreciso: "1.2500",
  margenEstimadoUSD: "0.25",
  margenEstimadoPct: "16.67",
  esMejorPrecio: false,
  diferenciaVsMejorUSD: "0.15",
  ...(oferta1.producto ? { producto: oferta1.producto } : {}),
  proveedor: {
    id: "prov-2",
    nombre: "Mayorista Central",
    rif: "J-22222222-2",
    telefono: "04124445566",
    activo: true,
  },
};

const comparacionMock: ComparacionPreciosResponse = {
  tasaCambio: 100,
  resumen: {
    totalProductosComparados: 1,
    productosConMultiples: 1,
    ahorroPotencialTotalUSD: "0.15",
  },
  data: [
    {
      producto: {
        id: "prod-1",
        sku: "HAR-001",
        nombre: "Harina P.A.N. 1 kg",
        categoria: "Alimentos",
        unidadMedida: "UNIDAD",
        esVentaPorPeso: false,
        precioVenta: "1.50",
        costoCompra: "1.25",
        stockActual: "24",
      },
      cantidadProveedores: 2,
      mejorPrecioUSD: "1.10",
      peorPrecioUSD: "1.25",
      ahorroUSD: "0.15",
      ahorroPct: "12.0",
      ofertas: [oferta1, oferta2],
    },
  ],
};

describe("Proveedores: productos por proveedor, enlace con inventario y comparador de precios", () => {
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
    vi.spyOn(API, "getProveedores").mockResolvedValue({
      data: [proveedor1, proveedor2],
      total: 2,
      page: 1,
      limit: 50,
      totalPages: 1,
    });
    vi.spyOn(API, "getProductos").mockResolvedValue({
      data: [productoExistente],
      total: 1,
      page: 1,
      limit: 25,
      totalPages: 1,
    });
    vi.spyOn(API, "getProductoMetricas").mockResolvedValue({
      valorTotalVenta: "36.00",
      valorTotalCosto: "27.60",
      gananciaPotencial: "8.40",
      tasaCambio: 100,
      totalProductos: 1,
      productosConStock: 1,
      productosSinStock: 0,
      productosStockBajo: 0,
      productosPorReponer: 0,
      productosStockNegativo: 0,
      productosInactivosConStock: 0,
      valorInactivos: "0.00",
    });
    vi.spyOn(API, "getCategorias").mockResolvedValue(["Alimentos"]);
  });

  it("permite listar proveedores, enlazar producto existente o crear nuevo en inventario y comparar precios", async () => {
    const ofertasProv1 = [oferta1];
    vi.spyOn(API, "getProveedorProductos").mockImplementation(async () => ({
      proveedor: proveedor1,
      tasaCambio: 100,
      data: [...ofertasProv1],
    }));

    const guardarSpy = vi
      .spyOn(API, "guardarProveedorProducto")
      .mockImplementation(async (_provId, body) => {
        const nuevoProd = body["nuevoProducto"] as
          | { nombre?: string; precioVenta?: string | number; stockActual?: string | number }
          | undefined;
        const prodId = String(body["productoId"] ?? "prod-2");
        const created: ProductoProveedorOferta = {
          ...oferta1,
          id: `pp-nuevo-${ofertasProv1.length + 1}`,
          productoId: prodId,
          costoUnitario: String(body["costoUnitario"] ?? "0"),
          moneda: String(body["moneda"] ?? "USD"),
          unidadCompra: String(body["unidadCompra"] ?? "UNIDAD"),
          factorConversion: String(body["factorConversion"] ?? "1"),
          producto: {
            ...oferta1.producto!,
            id: prodId,
            nombre: nuevoProd?.nombre ?? oferta1.producto!.nombre,
            sku: "ACE-001",
            precioVenta: String(nuevoProd?.precioVenta ?? "2.40"),
            stockActual: String(nuevoProd?.stockActual ?? "12"),
          },
        };
        ofertasProv1.push(created);
        return created;
      });

    vi.spyOn(API, "compararPreciosProveedores").mockResolvedValue(comparacionMock);
    const aplicarSpy = vi
      .spyOn(API, "aplicarCostoProveedor")
      .mockResolvedValue({ ...oferta1, esPrincipal: true });

    renderApp("/proveedores");

    await waitFor(() => {
      expect(screen.getByText("Distribuidora Los Andes")).toBeInTheDocument();
      expect(screen.getByText("Mayorista Central")).toBeInTheDocument();
    });

    const rowProv1 = screen.getByText("Distribuidora Los Andes").closest("tr")!;
    expect(within(rowProv1).getByText("1 producto")).toBeInTheDocument();

    fireEvent.click(within(rowProv1).getByRole("button", { name: /Productos/i }));

    await waitFor(() => {
      expect(screen.getByText("Productos de Distribuidora Los Andes")).toBeInTheDocument();
    });

    // 1. Enlazar producto existente en Inventario
    fireEvent.click(screen.getByRole("button", { name: /Enlazar producto/i }));
    await waitFor(() => {
      expect(screen.getByRole("option", { name: /Harina P\.A\.N\. 1 kg/i })).toBeInTheDocument();
    });
    fireEvent.change(screen.getByLabelText("Producto de Inventario"), {
      target: { value: "prod-1" },
    });
    fireEvent.change(screen.getByLabelText("Costo de compra *"), {
      target: { value: "10.5" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Guardar enlace/i }));

    await waitFor(() => {
      expect(guardarSpy).toHaveBeenCalledWith(
        "prov-1",
        expect.objectContaining({
          productoId: "prod-1",
          costoUnitario: 10.5,
        }),
      );
    });

    // 2. Crear nuevo producto en Inventario y enlazarlo al proveedor
    fireEvent.click(await screen.findByRole("button", { name: /Enlazar producto/i }));
    fireEvent.click(screen.getByRole("button", { name: /Crear nuevo en Inventario/i }));
    fireEvent.change(screen.getByLabelText("Nombre del producto *"), {
      target: { value: "Aceite Mazeite 1L" },
    });
    fireEvent.change(screen.getByLabelText("Precio venta USD *"), {
      target: { value: "2.4" },
    });
    fireEvent.change(screen.getByLabelText("Stock inicial"), {
      target: { value: "12" },
    });
    fireEvent.change(screen.getByLabelText("Costo de compra *"), {
      target: { value: "1.95" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Guardar enlace/i }));

    await waitFor(() => {
      expect(guardarSpy).toHaveBeenCalledWith(
        "prov-1",
        expect.objectContaining({
          costoUnitario: 1.95,
          nuevoProducto: expect.objectContaining({
            nombre: "Aceite Mazeite 1L",
            precioVenta: 2.4,
            stockActual: 12,
          }),
        }),
      );
    });

    // Cerrar diálogo antes de pasar al comparador
    const cerrarBtn = screen.getByRole("button", { name: /Cerrar/i });
    fireEvent.click(cerrarBtn);

    // 3. Cambiar a Comparador de precios y usar mejor costo
    fireEvent.click(await screen.findByRole("button", { name: /Comparador de precios/i }));

    await waitFor(() => {
      expect(screen.getByText("Mejor precio")).toBeInTheDocument();
      expect(screen.getByText(/Mayorista Central/i)).toBeInTheDocument();
    });

    const rowMejor = screen.getByText("Distribuidora Los Andes").closest("tr")!;
    fireEvent.click(within(rowMejor).getByRole("button", { name: /Usar costo/i }));

    await waitFor(() => {
      expect(aplicarSpy).toHaveBeenCalledWith("prov-1", "prod-1");
    });
  });

  it("muestra proveedores comparados en Inventario y permite vincular uno desde el detalle del producto", async () => {
    const itemComparado = comparacionMock.data[0]!;
    vi.spyOn(API, "getProductoProveedores").mockResolvedValue({
      tasaCambio: 100,
      ...itemComparado,
    });
    const guardarSpy = vi.spyOn(API, "guardarProveedorProducto").mockResolvedValue(oferta1);

    renderApp("/inventario");

    await waitFor(() => {
      expect(screen.getByText("Harina P.A.N. 1 kg")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Ver Harina P\.A\.N\. 1 kg/i }));

    await waitFor(() => {
      expect(screen.getByText("Proveedores y comparación de precios")).toBeInTheDocument();
      expect(screen.getByText("Mejor precio")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Agregar proveedor/i }));
    await waitFor(() => {
      expect(screen.getByRole("option", { name: "Distribuidora Los Andes" })).toBeInTheDocument();
    });
    fireEvent.change(screen.getByLabelText("Proveedor"), {
      target: { value: "prov-1" },
    });
    fireEvent.change(screen.getByLabelText("Costo de compra"), {
      target: { value: "9.8" },
    });
    fireEvent.change(screen.getByLabelText("Unidades por compra"), {
      target: { value: "10" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Guardar proveedor/i }));

    await waitFor(() => {
      expect(guardarSpy).toHaveBeenCalledWith(
        "prov-1",
        expect.objectContaining({
          productoId: "prod-1",
          costoUnitario: 9.8,
          factorConversion: 10,
        }),
      );
    });
  });
});
