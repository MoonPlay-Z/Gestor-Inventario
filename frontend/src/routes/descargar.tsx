import { createFileRoute } from "@tanstack/react-router";
import { DownloadPage } from "@/features/gestor/modules";
import { gestorHead } from "@/features/gestor/head";
export const Route = createFileRoute("/descargar")({
  head: () =>
    gestorHead("Descarga la app móvil", "Descarga la aplicación móvil de WindyTech POS para gestionar ventas e inventario en campo.", {
      canonical: "https://windytech.store/descargar",
      ogUrl: "https://windytech.store/descargar",
    }),
  component: Page,
});
function Page() {
  return <DownloadPage />;
}
