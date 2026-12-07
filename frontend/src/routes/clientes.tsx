import { createFileRoute } from "@tanstack/react-router";
import { ClientsPage } from "@/features/gestor/ui";
import { gestorHead } from "@/features/gestor/head";
export const Route = createFileRoute("/clientes")({
  head: () => gestorHead("Clientes", "Información de clientes de tu empresa."),
  component: Page,
});
function Page() {
  return <ClientsPage />;
}
