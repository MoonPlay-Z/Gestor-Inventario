import { createFileRoute } from "@tanstack/react-router";
import { HelpPage } from "@/features/gestor/modules";
import { gestorHead } from "@/features/gestor/head";
export const Route = createFileRoute("/ayuda")({
  head: () => gestorHead("Centro de ayuda", "Ayuda sobre tu espacio de trabajo GestorPOS."),
  component: Page,
});
function Page() {
  return <HelpPage />;
}
