import { createFileRoute } from "@tanstack/react-router";
import { AuthPage } from "@/features/gestor/modules";
import { gestorHead } from "@/features/gestor/head";
export const Route = createFileRoute("/registro")({
  head: () =>
    gestorHead("Crear tu cuenta de empresa", "Registra tu empresa en WindyTech POS y comienza a gestionar ventas, inventario y facturación.", {
      canonical: "https://windytech.store/registro",
      ogUrl: "https://windytech.store/registro",
    }),
  component: Page,
});
function Page() {
  return <AuthPage register />;
}
