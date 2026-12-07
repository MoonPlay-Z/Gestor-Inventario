import { createFileRoute } from "@tanstack/react-router";
import { ModulePage } from "@/features/gestor/modules";
import { gestorHead } from "@/features/gestor/head";
export const Route = createFileRoute("/pagos-anulados")({
  head: () => gestorHead("Pagos anulados", "Pagos anulados de tu empresa en GestorPOS."),
  component: Page,
});
function Page() {
  return <ModulePage module="pagos-anulados" />;
}
