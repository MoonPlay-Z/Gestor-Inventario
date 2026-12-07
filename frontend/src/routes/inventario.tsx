import { createFileRoute } from "@tanstack/react-router";
import { Inventory } from "@/features/gestor/ui";
import { gestorHead } from "@/features/gestor/head";
export const Route = createFileRoute("/inventario")({
  head: () => gestorHead("Inventario", "Productos, precios y existencias de tu negocio."),
  component: Page,
});
function Page() {
  return <Inventory />;
}
