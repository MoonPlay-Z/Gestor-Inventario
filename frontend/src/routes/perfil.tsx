import { createFileRoute } from "@tanstack/react-router";
import { ProfilePage } from "@/features/gestor/screens";
import { gestorHead } from "@/features/gestor/head";
export const Route = createFileRoute("/perfil")({
  head: () => gestorHead("Mi perfil", "Vista de rol activo y alcance de módulos en GestorPOS."),
  component: Page,
});
function Page() {
  return <ProfilePage />;
}