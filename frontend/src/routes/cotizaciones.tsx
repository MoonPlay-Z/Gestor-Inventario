import { createFileRoute } from "@tanstack/react-router";
import { ModulePage } from "@/features/gestor/modules";
import { gestorHead } from "@/features/gestor/head";
export const Route = createFileRoute("/cotizaciones")({
  head: () => gestorHead("Cotizaciones", "Cotizaciones de tu empresa en GestorPOS."),
  component: Page,
});
function Page() {
  return <ModulePage module="cotizaciones" />;
}
