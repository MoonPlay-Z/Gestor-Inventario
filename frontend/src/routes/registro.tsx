import { createFileRoute } from "@tanstack/react-router";
import { AuthPage } from "@/features/gestor/modules";
import { gestorHead } from "@/features/gestor/head";
export const Route = createFileRoute("/registro")({
  head: () => gestorHead("Crear cuenta", "Registro de empresa en WindyTech POS."),
  component: Page,
});
function Page() {
  return <AuthPage register />;
}
