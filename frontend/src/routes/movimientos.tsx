import { createFileRoute } from "@tanstack/react-router";
import { MovementsPage } from "@/features/gestor/screens";
import { gestorHead } from "@/features/gestor/head";
export const Route = createFileRoute("/movimientos")({
  head: () =>
    gestorHead("Movimientos de inventario", "Entradas, salidas y ajustes de stock en GestorPOS."),
  component: Page,
});
function Page() {
  return <MovementsPage />;
}