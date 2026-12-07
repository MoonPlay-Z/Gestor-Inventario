import { createFileRoute } from "@tanstack/react-router";
import { Reports } from "@/features/gestor/ui";
import { gestorHead } from "@/features/gestor/head";
export const Route = createFileRoute("/reportes")({
  head: () => gestorHead("Reportes", "Reportes de ventas, caja e inventario."),
  component: Page,
});
function Page() {
  return <Reports />;
}
