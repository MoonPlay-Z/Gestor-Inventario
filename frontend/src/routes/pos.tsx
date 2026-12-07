import { createFileRoute } from "@tanstack/react-router";
import { POS } from "@/features/gestor/ui";
import { gestorHead } from "@/features/gestor/head";
export const Route = createFileRoute("/pos")({
  head: () => gestorHead("Punto de venta", "Preparación de ventas y consulta de productos."),
  component: Page,
});
function Page() {
  return <POS />;
}
