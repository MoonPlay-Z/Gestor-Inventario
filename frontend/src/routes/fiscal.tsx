import { createFileRoute } from "@tanstack/react-router";
import { ModulePage } from "@/features/gestor/modules";
import { gestorHead } from "@/features/gestor/head";
export const Route = createFileRoute("/fiscal")({
  head: () => gestorHead("Fiscal", "Fiscal de tu empresa en GestorPOS."),
  component: Page,
});
function Page() {
  return <ModulePage module="fiscal" />;
}
