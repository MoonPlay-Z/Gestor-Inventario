import { createFileRoute } from "@tanstack/react-router";
import { UsersPage } from "@/features/gestor/modules";
import { gestorHead } from "@/features/gestor/head";
export const Route = createFileRoute("/usuarios")({
  head: () => gestorHead("Usuarios y roles", "Acceso de los usuarios de tu empresa."),
  component: Page,
});
function Page() {
  return <UsersPage />;
}
