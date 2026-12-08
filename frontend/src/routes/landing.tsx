import { createFileRoute } from "@tanstack/react-router";
import { Landing } from "@/features/gestor/landing";
import { gestorHead } from "@/features/gestor/head";
export const Route = createFileRoute("/landing")({
  head: () =>
    gestorHead(
      "GestorPOS — Ventas, inventario y facturación",
      "Punto de venta, gestión de inventario y facturación para PyMEs en Venezuela.",
      {
        canonical: "https://windytech.store/landing",
        ogUrl: "https://windytech.store/landing",
      },
    ),
  component: Page,
});
function Page() {
  return <Landing />;
}
