import { createFileRoute } from "@tanstack/react-router";
import { SettingsPage } from "@/features/gestor/modules";
import { gestorHead } from "@/features/gestor/head";
export const Route = createFileRoute("/config")({
  head: () => gestorHead("Configuración", "Información y preferencias de tu empresa."),
  component: Page,
});
function Page() {
  return <SettingsPage />;
}
