import { createFileRoute } from "@tanstack/react-router";
import { SalesPage } from "@/features/gestor/ui";
import { gestorHead } from "@/features/gestor/head";
export const Route = createFileRoute("/ventas")({
  head: () => gestorHead("Ventas y facturas", "Consulta de facturas y sus pagos."),
  component: Page,
});
function Page() {
  return <SalesPage />;
}
