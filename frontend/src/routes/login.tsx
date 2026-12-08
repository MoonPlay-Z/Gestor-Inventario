import { createFileRoute } from "@tanstack/react-router";
import { AuthPage } from "@/features/gestor/modules";
import { gestorHead } from "@/features/gestor/head";
export const Route = createFileRoute("/login")({
  head: () =>
    gestorHead("Iniciar sesión en tu negocio", "Accede al espacio de gestión de ventas, inventario y facturación de WindyTech POS.", {
      canonical: "https://windytech.store/login",
      ogUrl: "https://windytech.store/login",
    }),
  component: Page,
});
function Page() {
  return <AuthPage />;
}
