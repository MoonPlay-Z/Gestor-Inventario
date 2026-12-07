import { createFileRoute } from "@tanstack/react-router";
import { ModulePage } from "@/features/gestor/modules";
import { gestorHead } from "@/features/gestor/head";
export const Route = createFileRoute("/admin")({
  head: () => gestorHead("Empresas", "Empresas de tu empresa en GestorPOS."),
  component: Page,
});
function Page() {
  return <ModulePage module="admin" />;
}
