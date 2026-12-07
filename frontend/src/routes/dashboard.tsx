import { createFileRoute } from "@tanstack/react-router";
import { Dashboard } from "@/features/gestor/ui";
import { gestorHead } from "@/features/gestor/head";
export const Route = createFileRoute("/dashboard")({
  head: () => gestorHead("Dashboard", "Indicadores de gestión de tu empresa en GestorPOS."),
  component: Page,
});
function Page() {
  return <Dashboard />;
}
