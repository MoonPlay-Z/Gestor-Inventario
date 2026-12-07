import { createFileRoute } from "@tanstack/react-router";
import { Dashboard } from "@/features/gestor/ui";
import { gestorHead } from "@/features/gestor/head";
export const Route = createFileRoute("/")({
  head: () =>
    gestorHead("Resumen general", "Resumen de ventas, cobros e inventario de tu empresa."),
  component: Page,
});
function Page() {
  return <Dashboard />;
}
