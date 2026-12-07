import { createFileRoute } from "@tanstack/react-router";
import { AuthPage } from "@/features/gestor/modules";
import { gestorHead } from "@/features/gestor/head";
export const Route = createFileRoute("/suscripcion-expirada")({
  head: () =>
    gestorHead("Estado de suscripción", "Consulta del estado de la suscripción de tu empresa."),
  component: Page,
});
function Page() {
  return <AuthPage expired />;
}
