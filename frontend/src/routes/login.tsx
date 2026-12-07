import { createFileRoute } from "@tanstack/react-router";
import { AuthPage } from "@/features/gestor/modules";
import { gestorHead } from "@/features/gestor/head";
export const Route = createFileRoute("/login")({
  head: () => gestorHead("Iniciar sesión", "Acceso al espacio de trabajo de WindyTech POS."),
  component: Page,
});
function Page() {
  return <AuthPage />;
}
