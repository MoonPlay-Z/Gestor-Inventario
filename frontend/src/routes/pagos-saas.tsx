import { createFileRoute } from "@tanstack/react-router";
import { ModulePage } from "@/features/gestor/modules";
import { gestorHead } from "@/features/gestor/head";
export const Route = createFileRoute("/pagos-saas")({
  head: () =>
    gestorHead("Gestión de suscripción", "Gestiona tu suscripción de WindyTech POS y accede a las funciones empresariales.", {
      canonical: "https://windytech.store/pagos-saas",
      ogUrl: "https://windytech.store/pagos-saas",
    }),
  component: Page,
});
function Page() {
  return <ModulePage module="pagos-saas" />;
}
