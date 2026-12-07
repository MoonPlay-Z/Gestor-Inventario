import { createFileRoute } from "@tanstack/react-router";
import { ModulePage } from "@/features/gestor/modules";
import { gestorHead } from "@/features/gestor/head";
export const Route = createFileRoute("/respaldos")({
  head: () => gestorHead("Respaldos", "Respaldos de tu empresa en GestorPOS."),
  component: Page,
});
function Page() {
  return <ModulePage module="respaldos" />;
}
